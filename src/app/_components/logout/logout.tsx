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
import { useQueryClient } from "@tanstack/react-query";
import type { ErrorContext } from "better-auth/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { showNotifications } from "~/lib/mantine-notifications-system";
import { authClient } from "~/server/better-auth/client";

export default function LogOutModal({
  opened,
  onClose,
}: {
  opened: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [isMutating, setIsMutating] = useState(false);
  const { refetch } = authClient.useSession();

  const logOut = async () => {
    setIsMutating(true);
    const result = await authClient.signOut({
      fetchOptions: {
        onSuccess: () => {
          showNotifications.success("Log out successful");
          onClose();
          setIsMutating(false);
          router.replace("/");
          router.refresh();
          refetch();
        },
        onError: (ctx: ErrorContext) => {
          showNotifications.error(ctx.error.message);
          setIsMutating(false);
        },
      },
    });
    if (result.data?.success) {
      //logged out successfully
      queryClient.clear();
    }
  };

  return (
    <Modal
      centered
      onClose={onClose}
      opened={opened}
      radius={"lg"}
      size={"sm"}
      withCloseButton={false}
    >
      <Stack gap={"lg"} p={"md"}>
        <Group justify="space-between">
          <Title order={4}>Log Out</Title>
          <CloseButton aria-label="Close log out" onClick={onClose} />
        </Group>
        <Text>Are you sure?</Text>
        <Group grow>
          <Button
            c={"black"}
            color="buttonColor"
            onClick={() => onClose()}
            p={0}
            size="compact-sm"
            type="button"
            variant="outline"
          >
            Cancel
          </Button>
          <Button
            c={"black"}
            color="buttonColor"
            onClick={() => logOut()}
            p={0}
            size="compact-sm"
            type="button"
            variant="filled"
          >
            {isMutating && <Loader color="black" size={20} />}
            {!isMutating && "Log out"}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
