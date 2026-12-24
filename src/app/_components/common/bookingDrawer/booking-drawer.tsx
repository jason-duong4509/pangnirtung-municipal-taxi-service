"use client";
import {
  Button,
  Drawer,
  Flex,
  Group,
  Loader,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { useForm } from "@mantine/form";
import { useDisclosure } from "@mantine/hooks";
import { useEffect, useRef, useState } from "react";
import { dbTimeToLocalTime } from "~/lib/helpers";
import {
  checkAddress,
  checkName,
  checkPhoneNumber,
  checkPickUpTime,
  checkTripReason,
} from "~/lib/input-checkers";
import { showNotifications } from "~/lib/mantine-notifications-system";
import type { RouterOutputs } from "~/server/api/root";
import { api } from "~/trpc/react";
import { BookingStatus } from "~/types/types";
import AlertPopup from "../alert/alert";
import BookingContents from "../bookingContents/booking-contents";

type bookingsData = RouterOutputs["bookings"]["get"]["data"][0];

export default function BookingsDrawer({
  closeDrawer,
  drawerOpened,
  drawerContents,
}: {
  closeDrawer: () => void;
  drawerOpened: boolean;
  drawerContents: bookingsData | undefined;
}) {
  const [formSubmitting, setFormSubmitting] = useState(false);
  const formSubmittingRef = useRef(false);
  const [alertModalOpened, { open: openAlertModal, close: closeAlertModal }] =
    useDisclosure(false);
  const [alertBodyComponent, setAlertBodyComponent] = useState(
    <Text>Are you sure?</Text>,
  );
  const [onModalSubmit, setOnModalSubmit] = useState<() => void>(() => {});

  const updateBookingMutation = api.bookings.update.useMutation({
    onSuccess: () => {
      showNotifications.success("Booking updated");
      setFormSubmitting(false);
      closeDrawer();
      closeAlertModal();
      formSubmittingRef.current = false;
    },
    onError: (error) => {
      showNotifications.error(error.message);
      setFormSubmitting(false);
      formSubmittingRef.current = false;
    },
  });

  const cancelBookingMutation = api.bookings.cancel.useMutation({
    onSuccess: () => {
      showNotifications.success("Cancelled successfully");
      setFormSubmitting(false);
      formSubmittingRef.current = false;
      closeDrawer();
      closeAlertModal();
    },
    onError: (error) => {
      showNotifications.error(error.message);
      setFormSubmitting(false);
      formSubmittingRef.current = false;
    },
  });

  const bookingForm = useForm<{
    pickupTime: string | null;
    pickupAddr: string;
    destAddr: string;
    name: string;
    reasonForTrip: string;
    phoneNumber: string;
  }>({
    mode: "uncontrolled",

    initialValues: {
      pickupTime: null as string | null,
      pickupAddr: "",
      destAddr: "",
      name: "",
      reasonForTrip: "",
      phoneNumber: "",
    },

    //Frontend field checks
    validate: {
      pickupTime: (value) => {
        const result = checkPickUpTime(value as string | null);

        if (result.isProper) {
          return null;
        } else {
          return result.errorMessage;
        }
      },
      phoneNumber: (value) => {
        const result = checkPhoneNumber(value);

        if (result.isProper) {
          return null;
        } else {
          return result.errorMessage;
        }
      },
      pickupAddr: (value) => {
        const result = checkAddress(value);

        if (result.isProper) {
          return null;
        } else {
          return result.errorMessage;
        }
      },
      destAddr: (value) => {
        const result = checkAddress(value);

        if (result.isProper) {
          return null;
        } else {
          return result.errorMessage;
        }
      },
      name: (value) => {
        const result = checkName(value);

        if (result.isProper) {
          return null;
        } else {
          return result.errorMessage;
        }
      },
      reasonForTrip: (value) => {
        const result = checkTripReason(value);

        if (result.isProper) {
          return null;
        } else {
          return result.errorMessage;
        }
      },
    },
  });

  useEffect(() => {
    if (!drawerContents) {
      return;
    }

    //--Prefill mantine form with booking data--
    bookingForm.setInitialValues({
      pickupTime: dbTimeToLocalTime(drawerContents.pickupTime),
      pickupAddr: drawerContents.pickupAddr,
      destAddr: drawerContents.destAddr,
      name: drawerContents.name,
      reasonForTrip: drawerContents.tripReason,
      phoneNumber: drawerContents.contactPhone,
    });
    bookingForm.setValues({
      pickupTime: dbTimeToLocalTime(drawerContents.pickupTime),
      pickupAddr: drawerContents.pickupAddr,
      destAddr: drawerContents.destAddr,
      name: drawerContents.name,
      reasonForTrip: drawerContents.tripReason,
      phoneNumber: drawerContents.contactPhone,
    });
    //------------------------------------------

    bookingForm.resetDirty();
  }, [
    drawerContents,
    bookingForm.setValues,
    bookingForm.setInitialValues,
    bookingForm.resetDirty,
  ]);

  const handleFormOnSubmit = async (values: typeof bookingForm.values) => {
    if (formSubmittingRef.current || !drawerContents) {
      //If form is already submitting
      return;
    }
    setFormSubmitting(true);
    formSubmittingRef.current = true;

    updateBookingMutation.mutate({
      pickupAddr: values.pickupAddr,
      destAddr: values.destAddr,
      name: values.name,
      pickupTime: values.pickupTime as string | null,
      bookingId: drawerContents.id,
      tripReason: values.reasonForTrip,
      contactPhone: values.phoneNumber,
    });
  };

  const handleDelete = (bookingId: number) => {
    if (formSubmittingRef.current) {
      return;
    }
    setFormSubmitting(true);
    formSubmittingRef.current = true;

    cancelBookingMutation.mutate({
      bookingIds: [bookingId],
    });
  };

  return (
    <>
      <AlertPopup
        abortButtonText={"Back"}
        body={alertBodyComponent}
        closeModal={closeAlertModal}
        confirmButtonText={"Confirm"}
        isLoading={formSubmitting}
        modalOpened={alertModalOpened}
        onConfirm={() => onModalSubmit()}
        titleText={"Are you Sure?"}
      />
      <Drawer
        offset={8}
        onClose={closeDrawer}
        opened={drawerOpened}
        radius="md"
        styles={
          !drawerContents || drawerContents.status === BookingStatus.PENDING
            ? { body: { paddingBottom: 0 } }
            : undefined
        }
        title={
          !drawerContents
            ? ""
            : drawerContents.status === BookingStatus.PENDING
              ? "Edit Trip"
              : "View Trip"
        }
      >
        {!drawerContents && (
          <Flex
            align="center"
            direction={"column"}
            gap={"md"}
            h={"calc(100dvh - 80px)"}
            justify="center"
            w="100%"
          >
            <Title order={3}>Fetching Trip...</Title>
            <Loader color="black" />
          </Flex>
        )}
        {drawerContents && (
          <Stack h={"calc(100dvh - 75px)"}>
            {drawerContents.status !== BookingStatus.PENDING && (
              <BookingContents bookingData={drawerContents} readOnly={true} />
            )}
            {drawerContents.status === BookingStatus.PENDING && (
              <>
                <BookingContents
                  bookingData={drawerContents}
                  form={bookingForm}
                  readOnly={false}
                />
                <Stack bottom={"0%"} flex={1} justify="flex-end" pos={"sticky"}>
                  <Group bg={"primaryColor"} grow py={"md"}>
                    <Button
                      c={"black"}
                      color="buttonColor"
                      onClick={() => {
                        openAlertModal();
                        setAlertBodyComponent(
                          <>
                            <Text>
                              No charges will be made to trips that are
                              cancelled while pending
                            </Text>
                            <Text>This action cannot be undone!</Text>
                          </>,
                        );
                        setOnModalSubmit(
                          () => () => handleDelete(drawerContents.id),
                        );
                      }}
                      p={0}
                      size="compact-sm"
                      type="button"
                      variant="outline"
                    >
                      Cancel Trip
                    </Button>
                    <Button
                      c={bookingForm.isDirty() ? "black" : undefined}
                      color="buttonColor"
                      disabled={!bookingForm.isDirty()}
                      form="booking-form"
                      onClick={() => {
                        bookingForm.validate();
                        if (bookingForm.isValid()) {
                          openAlertModal();
                          setAlertBodyComponent(
                            <Text>
                              Trip information will be changed. Are you sure?
                            </Text>,
                          );
                          setOnModalSubmit(
                            () => () =>
                              bookingForm.onSubmit(handleFormOnSubmit)(),
                          );
                        }
                      }}
                      p={0}
                      size="compact-sm"
                      type="button"
                      variant="filled"
                    >
                      Update Trip
                    </Button>
                  </Group>
                </Stack>
              </>
            )}
          </Stack>
        )}
      </Drawer>
    </>
  );
}
