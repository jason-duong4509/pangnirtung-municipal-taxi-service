"use client";

import { useDisclosure } from "@mantine/hooks";
import { useEffect, useState } from "react";
import { showNotifications } from "~/lib/mantine-notifications-system";
import { authClient } from "~/server/better-auth/client";
import { api } from "~/trpc/react";
import { UserRoles } from "~/types/types";
import BookingsDrawer from "../common/bookingDrawer/booking-drawer";

export default function BookingQuickView({ bookingId }: { bookingId: string }) {
  const bookingIdNum = Number(bookingId);
  const [opened, { open, close }] = useDisclosure(true);
  const { data: session } = authClient.useSession();
  const [dismissedBooking, setDismissedBooking] = useState(false);

  const getBookingQuery = api.bookings.getOne.useQuery(
    { bookingId: bookingIdNum },
    { enabled: !dismissedBooking },
  );

  useEffect(() => {
    if (!getBookingQuery.isLoading && getBookingQuery.error) {
      showNotifications.error(
        getBookingQuery.error.message ??
          "An error occurred while fetching booking data",
      );
    }
  }, [getBookingQuery.error, getBookingQuery.isLoading]);

  if (!getBookingQuery.data || session?.user.role !== UserRoles.MEMBER) {
    return;
  }

  return (
    <BookingsDrawer
      closeDrawer={() => {
        close();
        setDismissedBooking(true);
      }}
      drawerContents={getBookingQuery.data}
      drawerOpened={opened}
    />
  );
}
