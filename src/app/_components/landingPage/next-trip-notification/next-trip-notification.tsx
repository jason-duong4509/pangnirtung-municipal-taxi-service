"use client";

import {
  CloseButton,
  Group,
  Paper,
  Stack,
  Text,
  Transition,
} from "@mantine/core";
import { useEffect, useRef, useState } from "react";
import { dbTimeToPrettyString } from "~/lib/helpers";
import { authClient } from "~/server/better-auth/client";
import { api } from "~/trpc/react";
import { UserRoles } from "~/types/types";
import BookingsDrawer from "../../common/bookingDrawer/booking-drawer";

export default function NextTripNotification({
  notificationOpened,
  closeNotification,
  openNotification,
  triggeringButton,
}: {
  notificationOpened: boolean;
  closeNotification: () => void;
  openNotification: () => void;
  triggeringButton: HTMLButtonElement | null;
}) {
  const [showBookingDrawer, setShowBookingDrawer] = useState(false);
  const paperRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const [firstFetchDone, setFirstFetchDone] = useState(false);
  const { data: session } = authClient.useSession();

  const getNextTripQuery = api.bookings.getNextTrip.useQuery(undefined, {
    enabled: session?.user.role === UserRoles.MEMBER,
  });

  useEffect(() => {
    if (!notificationOpened) return;

    const handleClickOutside = (event: MouseEvent) => {
      const clickedPaper = paperRef.current?.contains(event.target as Node);
      const clickedTriggerButton = triggeringButton?.contains(
        event.target as Node,
      );
      const clickedCloseBtn = closeBtnRef.current?.contains(
        event.target as Node,
      );

      if (clickedPaper && !clickedCloseBtn && getNextTripQuery.data) {
        //clicked anywhere in the notification that isn't the closed button
        setShowBookingDrawer(true);
      }
      if (!clickedTriggerButton) {
        //clicked anywhere but the trigger button
        closeNotification();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [
    notificationOpened,
    triggeringButton,
    closeNotification,
    getNextTripQuery.data,
  ]);

  useEffect(() => {
    if (!firstFetchDone && getNextTripQuery.data) {
      //first fetch done and got something
      setFirstFetchDone(true);
      openNotification();
    }
  }, [firstFetchDone, getNextTripQuery.data, openNotification]);

  return (
    <>
      {getNextTripQuery.data !== null && (
        <BookingsDrawer
          closeDrawer={() => setShowBookingDrawer(false)}
          drawerContents={getNextTripQuery.data}
          drawerOpened={showBookingDrawer}
        />
      )}
      <Transition
        duration={400}
        mounted={notificationOpened}
        timingFunction="ease"
        transition="slide-left"
      >
        {(styles) => (
          <Paper
            bg="white"
            h={"80px"}
            maw={"300px"}
            p="sm"
            pos={"absolute"}
            radius="md"
            ref={paperRef}
            right={"5%"}
            shadow="xs"
            style={{ ...styles, cursor: "pointer", zIndex: 199 }}
            top={"12%"}
          >
            <Group align="center" justify="space-between" wrap="nowrap">
              <Stack gap={3}>
                <Text c="dark" fw={600} size="sm">
                  {getNextTripQuery.data === undefined &&
                    session !== null &&
                    "Fetching Booking.."}
                  {getNextTripQuery.data && "Upcoming Booking"}
                  {(getNextTripQuery.data === null || session === null) &&
                    "No Upcoming Bookings"}
                </Text>

                <Text c="dimmed" size="xs">
                  {(getNextTripQuery.data === null || session === null) &&
                    "Book a trip to see it here!"}
                  {getNextTripQuery.data &&
                    `Your next trip starts at ${dbTimeToPrettyString(getNextTripQuery.data.pickupTime)}. Click to view more`}
                </Text>
              </Stack>

              <CloseButton
                aria-label="Close notification"
                iconSize={16}
                onClick={() => closeNotification()}
                ref={closeBtnRef}
                size="sm"
              />
            </Group>
          </Paper>
        )}
      </Transition>
    </>
  );
}
