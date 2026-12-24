import dayjs from "dayjs";
import timezone from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { and, eq, gt, gte, lte } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "~/server/db";
import {
  bookings,
  enabledPushNotifications,
  session,
} from "~/server/db/schema";
import { sendPushNotification } from "~/server/send-notifications";
import { IANA_TIME_ZONE } from "~/types/constants";
import { BookingStatus } from "~/types/types";

//--Add UTC and timezone conversion features for dayjs--
dayjs.extend(utc);
dayjs.extend(timezone);
//------------------------------------------------------

export async function GET(request: Request) {
  if (!process.env.CRON_SECRET) {
    return new NextResponse("No CRON key set", {
      status: 500,
    });
  }

  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return new NextResponse("Unauthorized", {
      status: 401,
    });
  }

  const upcomingBookings = await db.query.bookings.findMany({
    where: (bookings) =>
      and(
        lte(
          bookings.pickupTime,
          dayjs().tz(IANA_TIME_ZONE).add(30, "minutes").toDate(),
        ), //within 30 mins
        gte(bookings.pickupTime, dayjs().tz(IANA_TIME_ZONE).toDate()), //excludes past bookings
        eq(bookings.status, BookingStatus.IN_PROGRESS),
        eq(bookings.reminders, true),
        eq(bookings.sentReminder, false),
      ),
    with: {
      user: {
        with: {
          enabledPushNotifications: true,
        },
      },
    },
  });

  for (const booking of upcomingBookings) {
    try {
      //for each booking, try to send a notification to all registered devices with notifications enabled
      if (booking.user?.enabledPushNotifications) {
        for (const notificationSubscription of booking.user
          .enabledPushNotifications) {
          if (!notificationSubscription.sessionId) {
            //no valid session ID associated with the subscription
            continue;
          }
          try {
            const [sessionStillValid] = await db
              .select({ id: session.id })
              .from(session)
              .where(
                and(
                  eq(session.id, notificationSubscription.sessionId),
                  gt(session.expiresAt, new Date()),
                ),
              );
            if (!sessionStillValid) {
              //current subscription has no valid session ID
              continue;
            }

            const timeDifference = dayjs(booking.pickupTime)
              .tz(IANA_TIME_ZONE)
              .diff(dayjs().tz(IANA_TIME_ZONE), "minute");
            let timeLeftText = "starts soon" as string;
            if (timeDifference < 0) {
              timeLeftText = `started ${timeDifference * -1} minutes ago`;
            } else if (timeDifference > 0) {
              timeLeftText = `starts in ${timeDifference} minutes`;
            } else if (timeDifference === 0) {
              timeLeftText = "starts now";
            }
            await sendPushNotification({
              endpoint: notificationSubscription.deviceEndpoint,
              p256dh: notificationSubscription.p256dh,
              auth: notificationSubscription.auth,
              payload: {
                title: "Upcoming booking",
                body: `Your trip to ${booking.destAddr} ${timeLeftText}`,
                url: `/view-booking/${booking.id}`,
              },
            });
          } catch (error: any) {
            console.error(
              `Notification sent to ${notificationSubscription.deviceEndpoint} failed with error: ${error}`,
            );
            if (error?.statusCode === 404 || error?.statusCode === 410) {
              //subscription is no longer valid
              await db
                .delete(enabledPushNotifications)
                .where(
                  eq(enabledPushNotifications.id, notificationSubscription.id),
                );
            }
            continue;
          }

          await db
            .update(bookings)
            .set({
              sentReminder: true,
              updatedAt: new Date(),
            })
            .where(eq(bookings.id, booking.id));
        }
      }
    } catch (error) {
      console.error(
        `An error occurred while sending notifications to user ${booking.created_by} for booking ${booking.id}: ${error}`,
      );
    }
  }

  return Response.json({
    //return a success to the get request
    success: true,
  });
}
