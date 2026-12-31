"use client";

import {
  Button,
  CloseButton,
  Grid,
  Group,
  Modal,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { useForm } from "@mantine/form";
import { useDisclosure } from "@mantine/hooks";
import { useState } from "react";
import { checkPickUpTime } from "~/lib/input-checkers";
import { showNotifications } from "~/lib/mantine-notifications-system";
import { api } from "~/trpc/react";
import CustomDateTimePicker from "../bookingForm/booking-form-components/custom-date-time-picker";
import AlertPopup from "../common/alert/alert";

export default function RequestAdjustmentModal({
  bookingId,
  modalOpened,
  closeModal,
  onSuccess,
}: {
  bookingId: number;
  modalOpened: boolean;
  closeModal: () => void;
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
    newPickupTime: string | null;
  }>({
    mode: "uncontrolled",

    initialValues: {
      newPickupTime: null as string | null,
    },

    //Frontend field checks
    validate: {
      newPickupTime: (value) => {
        if (value === null) {
          return "A selection must be made";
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
      newPickupTime: values.newPickupTime ?? "",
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
                  form.getValues().newPickupTime === null ? undefined : "black"
                }
                color="buttonColor"
                disabled={form.getValues().newPickupTime === null}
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
