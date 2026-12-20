"use client";

import {
  Button,
  CloseButton,
  Flex,
  Grid,
  Group,
  Modal,
  Select,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { useForm } from "@mantine/form";
import { useDisclosure } from "@mantine/hooks";
import { RoadHorizonIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { checkBookingType, checkPickUpTime } from "~/lib/input-checkers";
import { showNotifications } from "~/lib/mantine-notifications-system";
import { api } from "~/trpc/react";
import { BookingTypes, type BookingValueTypes } from "~/types/types";
import CustomDateTimePicker from "../bookingForm/booking-form-components/custom-date-time-picker";
import AlertPopup from "../common/alert/alert";

export default function RequestAdjustmentModal({
  bookingId,
  modalOpened,
  closeModal,
  currentBookingType,
  onSuccess,
}: {
  bookingId: number;
  modalOpened: boolean;
  closeModal: () => void;
  currentBookingType: BookingValueTypes;
  onSuccess: () => void;
}) {
  const [isLoading, setIsLoading] = useState(false);
  const [alertModalOpened, { open: openAlertModal, close: closeAlertModal }] =
    useDisclosure();
  const utils = api.useUtils();

  const onModalClose = () => {
    closeModal();
    form.reset();
  };

  const requestAdjustmentMutation =
    api.bookings.requestBookingDetailAdjustment.useMutation({
      onSuccess: (data) => {
        if (data?.warning) {
          showNotifications.warning(data.warning);
        } else {
          showNotifications.success("Request successful");
        }
        setIsLoading(false);
        closeAlertModal();
        closeModal();
        onSuccess();
        void utils.bookings.get.invalidate();
        void utils.bookings.getNextTrip.invalidate();
        void utils.bookings.getPendingTripCount.invalidate();
        form.reset();
      },
      onError: (error) => {
        showNotifications.error(error.message);
        setIsLoading(false);
      },
    });

  const form = useForm<{
    newBookingType: BookingValueTypes | null;
    newPickupTime: string | null;
  }>({
    mode: "uncontrolled",

    initialValues: {
      newPickupTime: null as string | null,
      newBookingType: null as BookingValueTypes | null,
    },

    //Frontend field checks
    validate: {
      newBookingType: (value) => {
        if (value === null) {
          return null;
        }
        const result = checkBookingType(value);

        if (result.isProper) {
          return null;
        } else {
          return result.errorMessage;
        }
      },
      newPickupTime: (value) => {
        if (value === null) {
          return null;
        }
        const result = checkPickUpTime(value);

        if (result.isProper) {
          return null;
        } else {
          return result.errorMessage;
        }
      },
    },
  });

  const handleSubmit = async (values: typeof form.values) => {
    if (isLoading) {
      return;
    }
    setIsLoading(true);

    requestAdjustmentMutation.mutate({
      bookingType: values.newBookingType ?? undefined,
      pickupTime: values.newPickupTime ?? undefined,
      bookingId: bookingId,
    });
  };

  return (
    <>
      <AlertPopup
        abortButtonText={"Cancel"}
        body={<Text>Are you sure?</Text>}
        closeModal={closeAlertModal}
        confirmButtonText={"Send to User"}
        isLoading={isLoading}
        modalOpened={alertModalOpened}
        onConfirm={() => form.onSubmit(handleSubmit)()}
        titleText={"Request Adjustment"}
      />
      <Modal
        centered
        onClose={onModalClose}
        opened={modalOpened}
        radius={"lg"}
        size={"lg"}
        withCloseButton={false}
      >
        <Stack gap={"lg"} p={"md"}>
          <header>
            <Group justify="space-between">
              <Title order={4}>Request Trip Detail Adjustment</Title>
              <CloseButton onClick={onModalClose} />
            </Group>
          </header>
          <main>
            <Stack gap={"xs"}>
              <Text>
                Request the user change their booking details. The user can
                accept the changes or cancel the booking
              </Text>
              <Flex
                align="flex-start"
                direction="row"
                gap={"md"}
                justify="flex-start"
              >
                <Text flex={1}>Booking Type</Text>
                <Select
                  aria-label="Booking type selector"
                  data={BookingTypes.filter(
                    (json) => json.value !== currentBookingType,
                  )}
                  key={form.key("newBookingType")}
                  leftSection={<RoadHorizonIcon size={20} />}
                  placeholder="New booking type"
                  {...form.getInputProps("newBookingType")}
                  flex={1}
                  readOnly={isLoading}
                />
              </Flex>
              <Grid>
                <Grid.Col span={6}>
                  <Text>Pick-up Time</Text>
                </Grid.Col>
                <Grid.Col span={6}>
                  <CustomDateTimePicker
                    form={form}
                    formField={"newPickupTime"}
                  />
                </Grid.Col>
              </Grid>
            </Stack>
          </main>
          <footer>
            <Group grow>
              <Button
                c={"black"}
                color="buttonColor"
                onClick={onModalClose}
                p={0}
                size="compact-sm"
                type="button"
                variant="outline"
              >
                Back
              </Button>
              <Button
                c={
                  form.getValues().newBookingType === null &&
                  form.getValues().newPickupTime === null
                    ? undefined
                    : "black"
                }
                color="buttonColor"
                disabled={
                  form.getValues().newBookingType === null &&
                  form.getValues().newPickupTime === null
                }
                onClick={openAlertModal}
                p={0}
                size="compact-sm"
                type="button"
                variant="filled"
              >
                Submit
              </Button>
            </Group>
          </footer>
        </Stack>
      </Modal>
    </>
  );
}
