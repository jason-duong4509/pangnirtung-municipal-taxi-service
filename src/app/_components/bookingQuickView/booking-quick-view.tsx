"use client";

import { useDisclosure } from "@mantine/hooks";
import { useEffect, useState } from "react";
import { showNotifications } from "~/lib/mantine-notifications-system";
import { authClient } from "~/server/better-auth/client";
import { api } from "~/trpc/react";
import BookingsDrawer from "../common/bookingDrawer/booking-drawer";

export default function BookingQuickView({
  bookingId,
  openLoginModal,
}: {
  bookingId: string;
  openLoginModal: () => void;
}) {
  const bookingIdNum = Number(bookingId);
  const [bookingOpened, { open: openBooking, close: closeBooking }] =
    useDisclosure(true);
  const { data: session } = authClient.useSession();
  const [loginModalOpenedOnce, setLoginModalOpenedOnce] = useState(false);

  const getBookingQuery = api.bookings.getOne.useQuery(
    { bookingId: bookingIdNum },
    { enabled: bookingOpened && session !== null },
  );

  useEffect(() => {
    if (!getBookingQuery.isLoading && getBookingQuery.error) {
      showNotifications.error(
        getBookingQuery.error.message ??
          "An error occurred while fetching booking data",
      );
      closeBooking();
    }
  }, [getBookingQuery.error, getBookingQuery.isLoading, closeBooking]);

  useEffect(() => {
    if (session === null && !loginModalOpenedOnce) {
      openLoginModal();
      setLoginModalOpenedOnce(true);
    }
  }, [session, openLoginModal, loginModalOpenedOnce]);

  return (
    <>
      {session !== null && (
        <BookingsDrawer
          closeDrawer={closeBooking}
          drawerContents={getBookingQuery.data}
          drawerOpened={bookingOpened}
        />
      )}
    </>
  );
}
