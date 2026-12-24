"use client";

import { Box } from "@mantine/core";
import { useDisclosure, useMediaQuery } from "@mantine/hooks";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { authClient } from "~/server/better-auth/client";
import { api } from "~/trpc/react";
import { UserRoles } from "~/types/types";
import BookingQuickView from "../bookingQuickView/booking-quick-view";
import LoadingScreen from "../common/loadingScreen/loading-screen";
import LoginModal from "../login/login";
import NotificationSubscription from "../notificationSubscription/notification-subscription";
import DesktopLandingPage from "./desktop-view/desktop-landing-page";
import MobileLandingPage from "./mobile-view/mobile-landing-page";

export default function LandingPage({ bookingId }: { bookingId?: string }) {
  const [loginModalOpened, { open: openLoginModal, close: closeLoginModal }] =
    useDisclosure(false);
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const [showLoadingUI, setShowLoadingUI] = useState(true);
  const [isMember, setIsMember] = useState(false);
  const isMobile = useMediaQuery("(max-width: 830px)");

  const getAdjustmentRequestedBookingQuery =
    api.bookings.getAdjustmentRequestedBooking.useQuery(undefined, {
      enabled: false,
    });

  useEffect(() => {
    const result = getAdjustmentRequestedBookingQuery.data;
    if (
      !getAdjustmentRequestedBookingQuery.isFetching &&
      result !== undefined
    ) {
      if (result) {
        if (bookingId) {
          //clicked on a notification
          router.replace(`${result}?redirect=/view-booking/${bookingId}`);
        } else {
          router.replace(result);
        }
      } else {
        setShowLoadingUI(false);
      }
    }
  }, [
    getAdjustmentRequestedBookingQuery.isFetching,
    getAdjustmentRequestedBookingQuery.data,
    router.replace,
    bookingId,
  ]);

  useEffect(() => {
    if (
      !getAdjustmentRequestedBookingQuery.isFetching &&
      getAdjustmentRequestedBookingQuery.error
    ) {
      setShowLoadingUI(false);
    }
  }, [
    getAdjustmentRequestedBookingQuery.error,
    getAdjustmentRequestedBookingQuery.isFetching,
  ]);

  useEffect(() => {
    if (session?.user.role === UserRoles.ADMIN) {
      router.replace("/admin");
    } else if (session?.user.role === UserRoles.DRIVER) {
      router.replace("/driver");
    } else if (session?.user.role === UserRoles.MEMBER) {
      setIsMember(true);
    } else if (!isPending && showLoadingUI) {
      setShowLoadingUI(false);
    }
  }, [session, router, showLoadingUI, isPending]);

  useEffect(() => {
    if (isMember) {
      getAdjustmentRequestedBookingQuery.refetch();
    }
  }, [isMember, getAdjustmentRequestedBookingQuery.refetch]);

  if (showLoadingUI) {
    return <LoadingScreen />;
  }

  return (
    <>
      {bookingId && (
        <BookingQuickView
          bookingId={bookingId}
          openLoginModal={openLoginModal}
        />
      )}
      {isMember && <NotificationSubscription />}
      <LoginModal
        closeLoginModal={closeLoginModal}
        loginModalOpened={loginModalOpened}
      />
      <Box style={{ display: isMobile ? "block" : "none" }}>
        <MobileLandingPage openLoginModal={openLoginModal} />
      </Box>
      <Box style={{ display: isMobile ? "none" : "block" }}>
        <DesktopLandingPage openLoginModal={openLoginModal} />
      </Box>
    </>
  );
}
