"use client";
import {
  Button,
  CloseButton,
  Group,
  Loader,
  Modal,
  Stack,
  Text,
  Textarea,
  Title,
} from "@mantine/core";
import { useForm } from "@mantine/form";
import { useState } from "react";
import { checkReportAppComments } from "~/lib/input-checkers";
import { showNotifications } from "~/lib/mantine-notifications-system";
import { api } from "~/trpc/react";

export default function RideReviewModal({
  modalOpened,
  closeModal,
  bookingId,
  completedReview,
}: {
  modalOpened: boolean;
  closeModal: () => void;
  bookingId: number;
  completedReview: boolean;
}) {
  const [formSubmitting, setFormSubmitting] = useState(false);
  const utils = api.useUtils();

  //Configure form
  const form = useForm<{
    comments: string;
  }>({
    mode: "uncontrolled",

    //Initial field values of form
    initialValues: {
      comments: "",
    },

    //Frontend field checks
    validate: {
      comments: (value) => {
        const result = checkReportAppComments(value);

        if (completedReview) {
          return "A review has already been completed for this booking";
        } else if (result.isProper) {
          return null;
        } else {
          return result.errorMessage;
        }
      },
    },
  });

  //Create issue mutation
  const createReviewMutation = api.reportApp.createRideReview.useMutation({
    onSuccess: () => {
      showNotifications.success("Successfully added a review");
      void utils.bookings.get.invalidate();
      setFormSubmitting(false);
      form.reset();
      closeModal();
    },
    onError: (error) => {
      showNotifications.error(error.message);
      setFormSubmitting(false);
    },
  });

  //Handles form submit behavior
  const handleFormSubmit = async (values: typeof form.values) => {
    if (formSubmitting) {
      return;
    }
    setFormSubmitting(true);

    createReviewMutation.mutate({
      bookingId: bookingId,
      comments: values.comments,
    });
  };

  return (
    <Modal
      centered
      onClose={closeModal}
      opened={modalOpened}
      radius={"lg"}
      size={"lg"}
      withCloseButton={false}
    >
      <form onSubmit={form.onSubmit(handleFormSubmit)}>
        <Stack gap={"lg"} p={"md"}>
          <header>
            <Group justify="space-between">
              <Title order={4}>Leave a Ride Review</Title>
              <CloseButton onClick={closeModal} />
            </Group>
          </header>
          <main>
            <Stack gap={"xs"}>
              <Text>
                Have thoughts about your recent ride review? Send them our way
                below!
              </Text>
              <Textarea
                key={form.key("comments")}
                label="Comments"
                {...form.getInputProps("comments")}
                autosize
                maxRows={10}
                minRows={1}
                placeholder="Max. 1,000 characters"
                withAsterisk
              />
            </Stack>
          </main>
          <footer>
            <Group grow>
              <Button
                c={"black"}
                color="buttonColor"
                onClick={closeModal}
                p={0}
                size="compact-sm"
                type="button"
                variant="outline"
              >
                Back
              </Button>
              <Button
                c={"black"}
                color="buttonColor"
                p={0}
                size="compact-sm"
                type="submit"
                variant="filled"
              >
                {!formSubmitting && "Submit"}
                {formSubmitting && <Loader color="black" size={20} />}
              </Button>
            </Group>
          </footer>
        </Stack>
      </form>
    </Modal>
  );
}
