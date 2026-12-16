"use client";
import {
  Box,
  Burger,
  Button,
  Collapse,
  Stack,
  useMantineTheme,
} from "@mantine/core";
import { useDisclosure, useMediaQuery } from "@mantine/hooks";
import { useEffect, useRef } from "react";
import { authClient } from "~/server/better-auth/client";
import ManageAccountModal from "../common/manageAccount/manage-account-modal";
import ReportAppIssueModal from "../common/reportAppIssue/report-app-issue";
import NotificationSubscription from "../notificationSubscription/notification-subscription";

export default function MenuButton({
  openLoginModal,
  burgerOpened,
  openBurger,
  closeBurger,
}: {
  openLoginModal: () => void;
  burgerOpened: boolean;
  openBurger: () => void;
  closeBurger: () => void;
}) {
  const [reportAppOpened, { open: openReportApp, close: closeReportApp }] =
    useDisclosure();
  const mantineTheme = useMantineTheme();
  const isMobile = useMediaQuery(
    `(max-width: ${mantineTheme.breakpoints.smMd})`,
  );
  const [
    manageAccountModalOpened,
    { open: openManageAccountModal, close: closeManageAccountModal },
  ] = useDisclosure(false);
  const [
    notificationModalOpened,
    { open: openNotificationModal, close: closeNotificationModal },
  ] = useDisclosure(false);
  const { data: session } = authClient.useSession();
  const manageAccRef = useRef<HTMLButtonElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const reportAppRef = useRef<HTMLButtonElement>(null);
  const enableAppNotiRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const clickedManageAcc = manageAccRef.current?.contains(
        event.target as Node,
      );
      const clickedMenuButton = menuButtonRef.current?.contains(
        event.target as Node,
      );
      const clickedReportApp = reportAppRef.current?.contains(
        event.target as Node,
      );
      const clickedEnableApp = enableAppNotiRef.current?.contains(
        event.target as Node,
      );

      if (
        !clickedManageAcc &&
        !clickedMenuButton &&
        !clickedReportApp &&
        !clickedEnableApp
      ) {
        closeBurger();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [closeBurger]);

  return (
    <Box pos={"relative"}>
      <aside>
        <ReportAppIssueModal
          closeModal={closeReportApp}
          modalOpened={reportAppOpened}
        />
        <ManageAccountModal
          closeModal={closeManageAccountModal}
          modalOpened={manageAccountModalOpened}
        />
        <NotificationSubscription
          closeModalManual={closeNotificationModal}
          modalOpenedManual={notificationModalOpened}
        />
      </aside>
      <Burger
        aria-label="Toggle menu options"
        onClick={() => {
          if (burgerOpened) {
            closeBurger();
          } else if (!burgerOpened) {
            openBurger();
          }
        }}
        opened={burgerOpened}
        ref={menuButtonRef}
      />

      <main>
        <Collapse
          bottom={isMobile ? "180%" : undefined}
          in={burgerOpened}
          pos={"absolute"}
          right={"0%"}
          top={!isMobile ? "150%" : undefined}
        >
          <Stack>
            <Button
              c={"black"}
              color="customWhite"
              onClick={() => {
                if (session) {
                  openManageAccountModal();
                } else {
                  openLoginModal();
                }
                closeBurger();
              }}
              radius="lg"
              ref={manageAccRef}
              size="xs"
            >
              Manage Account
            </Button>
            <Button
              c={"black"}
              color="customWhite"
              onClick={() => {
                if (session) {
                  openReportApp();
                } else {
                  openLoginModal();
                }
                closeBurger();
              }}
              radius="lg"
              ref={reportAppRef}
              size="xs"
            >
              Report App Issue
            </Button>
            <Button
              c={"black"}
              color="customWhite"
              onClick={() => {
                if (session) {
                  openNotificationModal();
                } else {
                  openLoginModal();
                }
                closeBurger();
              }}
              radius="lg"
              ref={enableAppNotiRef}
              size="xs"
            >
              Enable App Notifications
            </Button>
          </Stack>
        </Collapse>
      </main>
    </Box>
  );
}
