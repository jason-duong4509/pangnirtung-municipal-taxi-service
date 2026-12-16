"use client";

import {
  Button,
  CloseButton,
  Group,
  Loader,
  Modal,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { useState } from "react";
import { getNotificationSubscription } from "~/lib/get-subscription";
import { showNotifications } from "~/lib/mantine-notifications-system";
import { authClient } from "~/server/better-auth/client";
import { api } from "~/trpc/react";

export default function NotificationSubscription({
  modalOpenedManual,
  closeModalManual,
}:
  | {
      modalOpenedManual: boolean;
      closeModalManual: () => void;
    }
  | {
      modalOpenedManual?: never;
      closeModalManual?: never;
    }) {
  const [isLoading, setIsLoading] = useState(false);
  const [declineIsLoading, setDeclineIsLoading] = useState(false);
  const [checkedOnce, setCheckedOnce] = useState(false);
  const [modalOpened, { open: openModal, close: closeModal }] =
    useDisclosure(false);
  const { data: session } = authClient.useSession();

  const currentlyUsingPWA =
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone ===
      true;

  const subscribeMutation =
    api.notifications.subscribeToNotifications.useMutation({
      onSuccess: () => {
        showNotifications.success("Notifications enabled successfully");
        setIsLoading(false);
        onClose();
      },
      onError: (error) => {
        showNotifications.error(error.message);
        setIsLoading(false);
      },
    });

  const declineNotificationMutation =
    api.users.disableNotificationPrompt.useMutation({
      onSuccess: () => {
        showNotifications.success("Notification preferences updated");
        setDeclineIsLoading(false);
        onClose();
      },
      onError: (error) => {
        showNotifications.error(error.message);
        setDeclineIsLoading(false);
      },
    });

  const handleDisableNotifications = async () => {
    if (declineIsLoading) {
      return;
    }

    setDeclineIsLoading(true);

    declineNotificationMutation.mutate();
  };

  const handleEnableNotifications = async () => {
    if (isLoading) {
      return;
    }

    if (!currentlyUsingPWA) {
      showNotifications.error(
        "Notifications only work in an app. Please install the app and try again",
      );
      return;
    }

    try {
      const subscription = await getNotificationSubscription();

      if (subscription) {
        setIsLoading(true);
        subscribeMutation.mutate({
          endpoint: subscription.endpoint,
          keys: {
            p256dh: subscription.toJSON().keys?.p256dh ?? "",
            auth: subscription.toJSON().keys?.auth ?? "",
          },
        });
      }
    } catch (error) {
      showNotifications.error(`${error}`);
    }
  };

  if (!checkedOnce) {
    setCheckedOnce(true);
    if (
      currentlyUsingPWA &&
      session?.user.allowEnableNotificationPrompt &&
      "Notification" in window &&
      Notification.permission === "default"
    ) {
      //Notification.permission = notifications supported but user has not accepted/denied perms yet
      //automatic notification prompt (opens without clicking manually via burger)
      openModal();
    }
  }

  const onClose = () => {
    if (closeModalManual) {
      closeModalManual();
    } else {
      closeModal();
    }
  };

  return (
    <Modal
      centered
      onClose={onClose}
      opened={modalOpenedManual ?? modalOpened}
      radius={"lg"}
      size={"md"}
      withCloseButton={false}
    >
      <Stack gap={"lg"} p={"md"}>
        <header>
          <Group justify="space-between">
            <Title order={4}>Enable Notifications</Title>
            <CloseButton onClick={onClose} />
          </Group>
        </header>
        <main>
          <Stack gap={"xs"}>
            <Text>
              Enable notifications to receive reminders when your trip is about
              to start.
            </Text>
          </Stack>
        </main>
        <footer>
          <Group grow>
            <Button
              c={"black"}
              color="buttonColor"
              onClick={() => {
                if (session?.user.allowEnableNotificationPrompt) {
                  handleDisableNotifications();
                } else {
                  onClose();
                }
              }}
              p={0}
              size="compact-sm"
              type="button"
              variant="outline"
            >
              {!declineIsLoading && "No thanks"}
              {declineIsLoading && <Loader color="black" size={20} />}
            </Button>
            <Button
              c={"black"}
              color="buttonColor"
              onClick={handleEnableNotifications}
              p={0}
              size="compact-sm"
              type="button"
              variant="filled"
            >
              {!isLoading && "Enable"}
              {isLoading && <Loader color="black" size={20} />}
            </Button>
          </Group>
        </footer>
      </Stack>
    </Modal>
  );
}
