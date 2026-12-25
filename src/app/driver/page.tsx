"use client";
import {
  AppShell,
  Button,
  Checkbox,
  CloseButton,
  Drawer,
  Flex,
  Group,
  Indicator,
  Input,
  Modal,
  Pagination,
  Paper,
  ScrollArea,
  Skeleton,
  Stack,
  Table,
  Text,
  Title,
  Tooltip,
} from "@mantine/core";
import { useForm } from "@mantine/form";
import { useDisclosure, useMediaQuery } from "@mantine/hooks";
import {
  CalendarIcon,
  CarIcon,
  CheckSquareIcon,
  ListChecksIcon,
  SelectionIcon,
  SelectionSlashIcon,
  XSquareIcon,
} from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { type JSX, useEffect, useRef, useState } from "react";
import { dbTimeToPrettyString, formatString } from "~/lib/helpers";
import { showNotifications } from "~/lib/mantine-notifications-system";
import type { RouterOutputs } from "~/server/api/root";
import { authClient } from "~/server/better-auth/client";
import { api } from "~/trpc/react";
import {
  BookingStatus,
  type BookingValueTypes,
  UserRoles,
} from "~/types/types";
import AlertPopup from "../_components/common/alert/alert";
import CustomAppShell from "../_components/common/appShell/app-shell";
import AsideButton from "../_components/common/appShell/aside-button";
import NavbarHeader from "../_components/common/appShell/navbar-header";
import NavbarOption from "../_components/common/appShell/navbar-option";
import BookingContents from "../_components/common/bookingContents/booking-contents";
import BookingsDrawer from "../_components/common/bookingDrawer/booking-drawer";
import BookingFormFull from "../_components/common/bookingFormFull/booking-form-full";
import InstallPwaPrompt from "../_components/common/installPwaPrompt/install-pwa-prompt";
import LoadingScreen from "../_components/common/loadingScreen/loading-screen";
import ManageAccountModal from "../_components/common/manageAccount/manage-account-modal";
import ReportAppIssueModal from "../_components/common/reportAppIssue/report-app-issue";
import ConfirmExtraInfoModal from "../_components/driverComponents/confirm-extra-info-modal";
import DriverNotificationBar from "../_components/driverComponents/driver-notification-bar";
import RequestAdjustmentModal from "../_components/driverComponents/request-adjustment-modal";
import LogOutModal from "../_components/logout/logout";

type usersRequestingResidency =
  RouterOutputs["bookings"]["complete"]["requestedVerification"];
type usersPaidWithCash = RouterOutputs["bookings"]["complete"]["paidWithCash"];
type bookingsData = RouterOutputs["bookings"]["get"]["data"][0];

export default function DriverPage() {
  const [viewPendingTrips, setViewPendingTrips] = useState(false);
  const [viewAcceptedTrips, setViewAcceptedTrips] = useState(true);
  const [reportAppOpened, { open: openReportApp, close: closeReportApp }] =
    useDisclosure();
  const [
    ConfirmResidencyModalOpened,
    { open: openConfirmResidencyModal, close: closeConfirmResidencyModal },
  ] = useDisclosure();
  const [
    ConfirmCashPaymentModalOpened,
    { open: openConfirmCashPaymentModal, close: closeConfirmCashPaymentModal },
  ] = useDisclosure();
  const [expandAside, setExpandAside] = useState(false);
  const [selectedRows, setSelectedRows] = useState<number[]>([]); //Each element is a booking's ID
  const [drawerOpened, { open: openDrawer, close: closeDrawer }] =
    useDisclosure(false);
  const [alertModalOpened, { open: openAlertModal, close: closeAlertModal }] =
    useDisclosure(false);
  const [isSelecting, setIsSelecting] = useState(false);
  const [isMutating, setIsMutating] = useState(false);
  const [onModalSubmit, setOnModalSubmit] = useState<() => void>(() => {});
  const shortenHeaderText = useMediaQuery("(max-width: 980px)");
  const makeHeaderBtnsCompact = useMediaQuery("(max-width: 680px)");
  const hideLogo = useMediaQuery("(max-width: 450px)");
  const furtherShortenHeaderText = useMediaQuery("(max-width: 450px)");
  const isTablet = useMediaQuery("(max-width: 750px)");
  const isMobile = useMediaQuery("(max-width: 620px)");
  const isPhone = useMediaQuery("(max-width: 550px)");
  const [alertTitleText, setAlertTitleText] = useState("Confirm Action");
  const [alertBodyComponent, setAlertBodyComponent] = useState(
    <Text>Are you sure?</Text>,
  );
  const [confirmResidencyData, setConfirmResidencyData] =
    useState<usersRequestingResidency>([]);
  const [confirmCashPaymentData, setConfirmCashPaymentData] =
    useState<usersPaidWithCash>([]);
  const { data: session, isPending } = authClient.useSession();
  const [showLoadingUI, setShowLoadingUI] = useState(true);
  const router = useRouter();
  const [
    manageAccountModalOpened,
    { open: openManageAccountModal, close: closeManageAccountModal },
  ] = useDisclosure(false);
  const [
    logoutModalOpened,
    { open: openLogoutModal, close: closeLogoutModal },
  ] = useDisclosure(false);
  const [
    requestAdjustmentModalOpened,
    { open: openRequestAdjustmentModal, close: closeRequestAdjustmentModal },
  ] = useDisclosure(false);
  const [installPwaModalOpened, { open: openPwaModal, close: closePwaModal }] =
    useDisclosure(false);
  const isMutatingRef = useRef(false);
  const [
    addTripModalOpened,
    { open: openAddTripModal, close: closeAddTripModal },
  ] = useDisclosure(false);
  const [drawerContents, setDrawerContents] = useState<
    bookingsData | undefined
  >(undefined);
  const [page, setPage] = useState(1);
  const [numberOfRows, setNumberOfRows] = useState(0);
  const [pageSize, setPageSize] = useState(0);
  const [newPendingTripCount, setNewPendingTripCount] = useState(0);
  const utils = api.useUtils();
  const [currentlyUsingPWA, setCurrentlyUsingPWA] = useState(false);

  useEffect(() => {
    const usingPwa =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone ===
        true;
    setCurrentlyUsingPWA(usingPwa);
  }, []);

  useEffect(() => {
    if (session && session.user.role === UserRoles.DRIVER && showLoadingUI) {
      setShowLoadingUI(false);
    } else if (
      (session && session.user.role !== UserRoles.DRIVER) ||
      (!isPending && !session)
    ) {
      router.replace("/");
    }
  }, [session, showLoadingUI, router, isPending]);

  //--Holds all bookings, separated into 2 tables--
  let pendingBookings = [] as JSX.Element[];
  let acceptedBookings = [] as JSX.Element[];
  //-----------------------------------------------

  //Configure form
  const form = useForm<{
    pickupTime: Date;
    pickupAddr: string;
    destAddr: string;
    name: string;
    reasonForTrip: string;
    paymentMethod: string;
    id: number;
    createdAt: Date;
    updatedAt: Date;
    verificationRequested: boolean;
    phoneNumber: string;
    bookingType: BookingValueTypes;
  }>({
    mode: "uncontrolled",
  });

  const getBookingsQuery = api.bookings.get.useQuery({
    pageNumber: page < 1 ? 1 : page,
    bookingStatus: viewAcceptedTrips
      ? BookingStatus.IN_PROGRESS
      : BookingStatus.PENDING,
  });

  let maxPageNum = page;
  if (getBookingsQuery.data) {
    const serverMaxPageNum = Math.ceil(
      getBookingsQuery.data.total / getBookingsQuery.data.pageSize,
    );
    maxPageNum = Math.min(page, serverMaxPageNum);
  }

  if (
    getBookingsQuery.data?.total !== undefined &&
    getBookingsQuery.data.total !== numberOfRows
  ) {
    setNumberOfRows(getBookingsQuery.data.total);
  }
  if (
    getBookingsQuery.data?.pageSize !== undefined &&
    getBookingsQuery.data.pageSize !== pageSize
  ) {
    setPageSize(getBookingsQuery.data.pageSize);
  }

  useEffect(() => {
    page;
    if (page > 0) {
      getBookingsQuery.refetch();
    } else {
      setPage(1);
    }
  }, [getBookingsQuery.refetch, page]);

  useEffect(() => {
    viewAcceptedTrips;
    setPage(0);
  }, [viewAcceptedTrips]);

  const acceptBookingMutation = api.bookings.accept.useMutation({
    onSuccess: () => {
      showNotifications.success("Accepted successfully");
      setIsMutating(false);
      getBookingsQuery.refetch();
      void utils.bookings.getNextTrip.invalidate();
      void utils.bookings.getPendingTripCount.invalidate();
      closeDrawer();
      closeAlertModal();
      setIsSelecting(false);
      setSelectedRows([]);
      isMutatingRef.current = false;
    },
    onError: (error) => {
      showNotifications.error(error.message);
      setIsMutating(false);
      isMutatingRef.current = false;
    },
  });

  const completeBookingMutation = api.bookings.complete.useMutation({
    onSuccess: (data) => {
      if (data.warning) {
        showNotifications.warning(data.warning);
      } else {
        showNotifications.success("Completed successfully");
      }
      setIsMutating(false);
      getBookingsQuery.refetch();
      void utils.bookings.getNextTrip.invalidate();
      void utils.bookings.getPendingTripCount.invalidate();
      closeDrawer();
      setIsSelecting(false);
      setSelectedRows([]);
      closeAlertModal();
      isMutatingRef.current = false;
      if (data.requestedVerification.length !== 0) {
        //Someone requested verification
        setConfirmResidencyData(data.requestedVerification);
        openConfirmResidencyModal();
      }
      if (data.paidWithCash.length !== 0) {
        //Someone paid with cash
        setConfirmCashPaymentData(data.paidWithCash);
        openConfirmCashPaymentModal();
      }
    },
    onError: (error) => {
      showNotifications.error(error.message);
      setIsMutating(false);
      isMutatingRef.current = false;
    },
  });

  const cancelBookingMutation = api.bookings.cancel.useMutation({
    onSuccess: () => {
      showNotifications.success("Cancelled successfully");
      setIsMutating(false);
      getBookingsQuery.refetch();
      void utils.bookings.getNextTrip.invalidate();
      void utils.bookings.getPendingTripCount.invalidate();
      closeDrawer();
      closeAlertModal();
      setIsSelecting(false);
      setSelectedRows([]);
      isMutatingRef.current = false;
    },
    onError: (error) => {
      showNotifications.error(error.message);
      setIsMutating(false);
      isMutatingRef.current = false;
    },
  });

  const getPendingTripCountQuery = api.bookings.getPendingTripCount.useQuery(
    undefined,
    { enabled: session?.user.role === UserRoles.DRIVER },
  );

  const getNextTripQuery = api.bookings.getNextTrip.useQuery(undefined, {
    enabled: session?.user.role === UserRoles.DRIVER,
  });

  useEffect(() => {
    if (!getBookingsQuery.isLoading && getBookingsQuery.error) {
      showNotifications.error(
        getBookingsQuery.error.message ??
          "An error occurred while fetching booking data",
      );
    }
  }, [getBookingsQuery.error, getBookingsQuery.isLoading]);

  if (!getBookingsQuery.isLoading && getBookingsQuery.data) {
    //For each booking, make a jsx element for it
    for (const booking of getBookingsQuery.data.data) {
      //Put the booking in its own jsx element
      const row = (
        <Table.Tr
          bg={selectedRows.includes(booking.id) ? "buttonColor" : undefined}
          key={booking.id}
          onClick={() => {
            //Disable drawer open function if driver is selecting trips
            if (isSelecting) {
              //If row is clicked while select function is enabled, extend check-
              //box onClick behavior
              if (selectedRows.includes(booking.id)) {
                //Row has been checked
                //Uncheck the row
                setSelectedRows(
                  selectedRows.filter((position) => position !== booking.id),
                );
              } else if (!selectedRows.includes(booking.id)) {
                //Row has not been checked
                //Check the row
                setSelectedRows([...selectedRows, booking.id]);
              }
              return;
            }

            //Put the bookings data in the mantine form
            form.setValues({
              pickupTime: booking.pickupTime,
              pickupAddr: booking.pickupAddr,
              destAddr: booking.destAddr,
              name: booking.name,
              reasonForTrip: booking.tripReason,
              paymentMethod: formatString(booking.paymentMethod),
              id: booking.id,
              createdAt: booking.createdAt,
              updatedAt: booking.updatedAt,
              verificationRequested: booking.requestVerification,
              phoneNumber: booking.contactPhone,
              bookingType: booking.bookingType,
            });

            setDrawerContents(booking);
            openDrawer();
          }}
          style={{ cursor: "pointer" }}
        >
          {isSelecting && (
            <Table.Td>
              <Checkbox
                aria-label="Select row"
                checked={selectedRows.includes(booking.id)}
                color="black"
                onChange={(event) =>
                  setSelectedRows(
                    event.currentTarget.checked
                      ? [...selectedRows, booking.id]
                      : selectedRows.filter(
                          (position) => position !== booking.id,
                        ),
                  )
                }
              />
            </Table.Td>
          )}
          <Table.Td>
            <Tooltip
              label={dbTimeToPrettyString(booking.pickupTime)}
              transitionProps={{ duration: 0 }}
            >
              <Text lineClamp={3} size={"sm"}>
                {dbTimeToPrettyString(booking.pickupTime)}
              </Text>
            </Tooltip>
          </Table.Td>
          <Table.Td>
            <Tooltip label={booking.name} transitionProps={{ duration: 0 }}>
              <Text lineClamp={3} size={"sm"}>
                {booking.name}
              </Text>
            </Tooltip>
          </Table.Td>
          {!isPhone && (
            <Table.Td>
              <Tooltip
                label={booking.pickupAddr}
                transitionProps={{ duration: 0 }}
              >
                <Text lineClamp={3} size={"sm"}>
                  {booking.pickupAddr}
                </Text>
              </Tooltip>
            </Table.Td>
          )}
          <Table.Td>
            <Tooltip label={booking.destAddr} transitionProps={{ duration: 0 }}>
              <Text lineClamp={3} size={"sm"}>
                {booking.destAddr}
              </Text>
            </Tooltip>
          </Table.Td>
          {!isPhone && (
            <Table.Td>
              <Tooltip
                label={formatString(booking.paymentMethod)}
                transitionProps={{ duration: 0 }}
              >
                <Text lineClamp={3} size={"sm"}>
                  {formatString(booking.paymentMethod)}
                </Text>
              </Tooltip>
            </Table.Td>
          )}
          {!isMobile && (
            <Table.Td>
              <Tooltip
                label={booking.requestVerification ? "Yes" : "No"}
                transitionProps={{ duration: 0 }}
              >
                <Text lineClamp={3} size={"sm"}>
                  {booking.requestVerification ? "Yes" : "No"}
                </Text>
              </Tooltip>
            </Table.Td>
          )}
          {!isTablet && (
            <Table.Td>
              <Text lineClamp={3} size={"sm"}>
                {booking.tripReason}
              </Text>
            </Table.Td>
          )}
        </Table.Tr>
      );

      //Put the row in pending or accepted tables
      if (booking.status === BookingStatus.PENDING) {
        pendingBookings = [...pendingBookings, row];
      } else if (booking.status === BookingStatus.IN_PROGRESS) {
        acceptedBookings = [...acceptedBookings, row];
      }
    }
  }

  if (showLoadingUI) {
    return <LoadingScreen />;
  }

  return (
    <>
      <aside>
        <DriverNotificationBar
          onAccept={() => setNewPendingTripCount((v) => Math.max(0, v - 1))}
          onNewTrip={() => setNewPendingTripCount((v) => v + 1)}
        />
        <RequestAdjustmentModal
          bookingId={form.getValues().id}
          closeModal={() => {
            closeRequestAdjustmentModal();
            openDrawer();
          }}
          currentBookingType={form.getValues().bookingType}
          modalOpened={requestAdjustmentModalOpened}
          onSuccess={closeDrawer}
        />
        <ManageAccountModal
          closeModal={closeManageAccountModal}
          modalOpened={manageAccountModalOpened}
        />
        <LogOutModal onClose={closeLogoutModal} opened={logoutModalOpened} />
        <ConfirmExtraInfoModal
          closeModal={closeConfirmResidencyModal}
          data={confirmResidencyData}
          dataType="users_requesting_residency"
          modalOpened={ConfirmResidencyModalOpened}
        />
        <ConfirmExtraInfoModal
          closeModal={closeConfirmCashPaymentModal}
          data={confirmCashPaymentData}
          dataType="users_paid_with_cash"
          modalOpened={ConfirmCashPaymentModalOpened}
        />
        <ReportAppIssueModal
          closeModal={closeReportApp}
          modalOpened={reportAppOpened}
        />
        <InstallPwaPrompt
          closeModal={closePwaModal}
          modalOpened={installPwaModalOpened}
        />
        <AlertPopup
          abortButtonText={"Back"}
          body={alertBodyComponent}
          closeModal={closeAlertModal}
          confirmButtonText={"Confirm"}
          isLoading={isMutating}
          modalOpened={alertModalOpened}
          onConfirm={() => onModalSubmit()}
          titleText={alertTitleText}
        />
        <Modal
          centered
          onClose={closeAddTripModal}
          opened={addTripModalOpened}
          radius={"lg"}
          scrollAreaComponent={ScrollArea.Autosize}
          withCloseButton={false}
        >
          <Stack gap={"sm"}>
            <Group justify="space-between">
              <Title order={4}>Add a Trip</Title>
              <CloseButton onClick={closeAddTripModal} />
            </Group>
            <BookingFormFull onSuccess={closeAddTripModal} />
          </Stack>
        </Modal>
        <Drawer
          offset={8}
          onClose={closeDrawer}
          opened={drawerOpened}
          radius="md"
          styles={{ body: { paddingBottom: 0 } }}
          title={"View Trip"}
        >
          <Stack h={"calc(100dvh - 75px)"}>
            {drawerContents && (
              <BookingContents bookingData={drawerContents} readOnly />
            )}
            <Stack bottom={"0%"} flex={1} justify="flex-end" pos={"sticky"}>
              <Group bg={"primaryColor"} grow py={"md"}>
                {drawerContents?.status === BookingStatus.IN_PROGRESS && (
                  <Button
                    c={"black"}
                    color="buttonColor"
                    onClick={() => {
                      openAlertModal();
                      setAlertTitleText("Cancel trip");
                      setAlertBodyComponent(<Text>Are you sure?</Text>);
                      setOnModalSubmit(() => () => {
                        if (isMutatingRef.current) {
                          return;
                        }
                        isMutatingRef.current = true;
                        setIsMutating(true);
                        cancelBookingMutation.mutate({
                          bookingIds: [form.getValues().id],
                        });
                      });
                    }}
                    p={0}
                    size="compact-sm"
                    type="button"
                    variant="outline"
                  >
                    Cancel Trip
                  </Button>
                )}
                {drawerContents?.status === BookingStatus.PENDING && (
                  <Button
                    c={"black"}
                    color="buttonColor"
                    onClick={() => {
                      openRequestAdjustmentModal();
                      closeDrawer();
                    }}
                    p={0}
                    size="compact-sm"
                    type="button"
                    variant="outline"
                  >
                    Request Adjustment
                  </Button>
                )}
                <Button
                  c={"black"}
                  color="buttonColor"
                  onClick={() => {
                    openAlertModal();
                    setAlertBodyComponent(<Text>Are you sure?</Text>);
                    if (drawerContents?.status === BookingStatus.IN_PROGRESS) {
                      setAlertTitleText("Complete trip");
                      setOnModalSubmit(() => () => {
                        if (isMutatingRef.current) {
                          return;
                        }
                        isMutatingRef.current = true;
                        setIsMutating(true);
                        completeBookingMutation.mutate({
                          bookingIds: [form.getValues().id],
                        });
                      });
                    } else {
                      setAlertTitleText("Accept trip");
                      setOnModalSubmit(() => () => {
                        if (isMutatingRef.current) {
                          return;
                        }
                        isMutatingRef.current = true;
                        setIsMutating(true);
                        acceptBookingMutation.mutate({
                          bookingIds: [form.getValues().id],
                        });
                      });
                    }
                  }}
                  p={0}
                  size="compact-sm"
                  type="button"
                  variant="filled"
                >
                  {drawerContents?.status === BookingStatus.IN_PROGRESS
                    ? "Complete Trip"
                    : "Accept Trip"}
                </Button>
              </Group>
            </Stack>
          </Stack>
        </Drawer>
      </aside>
      <main>
        <CustomAppShell
          asideComponent={
            <>
              <AsideButton
                buttonIcon={
                  isSelecting ? (
                    <SelectionSlashIcon size={20} />
                  ) : (
                    <SelectionIcon size={20} />
                  )
                }
                buttonText={isSelecting ? "Deselect Trips" : "Select Trips"}
                expandButton={expandAside}
                onClick={() => {
                  setIsSelecting(!isSelecting);
                  if (isSelecting) {
                    setSelectedRows([]);
                  }
                }}
              />
              {viewAcceptedTrips && isSelecting && (
                <AsideButton
                  buttonIcon={<ListChecksIcon size={20} />}
                  buttonText={"Complete Trips"}
                  expandButton={expandAside}
                  onClick={() => {
                    if (selectedRows.length === 0) {
                      showNotifications.error("No trips selected");
                      return;
                    }
                    openAlertModal();
                    setAlertTitleText("Complete trips");
                    setAlertBodyComponent(
                      <Text>
                        All selected trips will be marked as completed. Are you
                        sure?
                      </Text>,
                    );
                    setOnModalSubmit(() => () => {
                      if (isMutatingRef.current) {
                        return;
                      }
                      isMutatingRef.current = true;
                      setIsMutating(true);
                      completeBookingMutation.mutate({
                        bookingIds: selectedRows,
                      });
                    });
                  }}
                />
              )}
              {viewPendingTrips && isSelecting && (
                <AsideButton
                  buttonIcon={<CheckSquareIcon size={20} />}
                  buttonText={"Accept Trips"}
                  expandButton={expandAside}
                  onClick={() => {
                    if (selectedRows.length === 0) {
                      showNotifications.error("No trips selected");
                      return;
                    }
                    openAlertModal();
                    setAlertTitleText("Accept trips");
                    setAlertBodyComponent(
                      <Text>
                        All selected trips will be accepted and marked as in
                        progress. Are you sure?
                      </Text>,
                    );
                    setOnModalSubmit(() => () => {
                      if (isMutatingRef.current) {
                        return;
                      }
                      isMutatingRef.current = true;
                      setIsMutating(true);
                      acceptBookingMutation.mutate({
                        bookingIds: selectedRows,
                      });
                    });
                  }}
                />
              )}
              {isSelecting && (
                <AsideButton
                  buttonIcon={<XSquareIcon size={20} />}
                  buttonText={"Cancel Trips"}
                  expandButton={expandAside}
                  onClick={() => {
                    if (selectedRows.length === 0) {
                      showNotifications.error("No trips selected");
                      return;
                    }
                    openAlertModal();
                    setAlertTitleText("Cancel trips");
                    setAlertBodyComponent(
                      <Text>
                        All selected trips will be cancelled. Are you sure?
                      </Text>,
                    );
                    setOnModalSubmit(() => () => {
                      if (isMutatingRef.current) {
                        return;
                      }
                      isMutatingRef.current = true;
                      setIsMutating(true);
                      cancelBookingMutation.mutate({
                        bookingIds: selectedRows,
                      });
                    });
                  }}
                />
              )}
            </>
          }
          expandAside={expandAside}
          headerComponents={
            <Group flex={1} justify="flex-end">
              <Button
                c={"black"}
                color="buttonColor"
                onClick={() => {
                  if (getNextTripQuery.data) {
                    const booking = getNextTripQuery.data;

                    form.setValues({
                      pickupTime: booking.pickupTime,
                      pickupAddr: booking.pickupAddr,
                      destAddr: booking.destAddr,
                      name: booking.name,
                      reasonForTrip: booking.tripReason,
                      paymentMethod: formatString(booking.paymentMethod),
                      id: booking.id,
                      createdAt: booking.createdAt,
                      updatedAt: booking.updatedAt,
                      verificationRequested: booking.requestVerification,
                      phoneNumber: booking.contactPhone,
                      bookingType: booking.bookingType,
                    });

                    setDrawerContents(booking);
                    openDrawer();
                  }
                }}
                p={0}
                px={"xs"}
                variant="outline"
              >
                {!makeHeaderBtnsCompact &&
                  `Next Trip: ${getNextTripQuery.data === null ? "None" : getNextTripQuery.data === undefined ? "Fetching..." : dbTimeToPrettyString(getNextTripQuery.data.pickupTime)}`}
                {makeHeaderBtnsCompact && (
                  <Flex align="center" direction={"column"} justify="center">
                    <Flex align="center" direction={"row"} justify="center">
                      <CalendarIcon size={20} />
                      <Input.Label style={{ fontSize: "12px" }}>
                        Next
                      </Input.Label>
                    </Flex>
                    <Input.Description style={{ fontSize: "11px" }}>
                      {getNextTripQuery.data === null
                        ? "None"
                        : getNextTripQuery.data === undefined
                          ? "Fetching..."
                          : dbTimeToPrettyString(
                              getNextTripQuery.data.pickupTime,
                            ).split("at ")[1]}
                    </Input.Description>
                  </Flex>
                )}
              </Button>
              <Indicator
                disabled={newPendingTripCount === 0}
                inline
                label={`${newPendingTripCount}`}
                size={16}
              >
                <Button
                  c={"black"}
                  color="buttonColor"
                  onClick={() => {
                    setViewAcceptedTrips(false);
                    setViewPendingTrips(true);
                    setSelectedRows([]);
                    setNewPendingTripCount(0);
                  }}
                  p={0}
                  px={"xs"}
                  variant="outline"
                >
                  {!makeHeaderBtnsCompact &&
                    (getPendingTripCountQuery.data !== undefined
                      ? `${getPendingTripCountQuery.data > 999 ? "999+" : getPendingTripCountQuery.data} Pending Trips`
                      : "Loading Trip Count...")}
                  {makeHeaderBtnsCompact && (
                    <Stack align="center" gap={0} justify="center">
                      <CarIcon size={20} />
                      <Input.Description style={{ fontSize: "11px" }}>
                        {getPendingTripCountQuery.data !== undefined
                          ? `${getPendingTripCountQuery.data > 999 ? "999+" : getPendingTripCountQuery.data}`
                          : "Loading Trip Count..."}
                      </Input.Description>
                    </Stack>
                  )}
                </Button>
              </Indicator>
            </Group>
          }
          headerText={
            furtherShortenHeaderText
              ? `${viewAcceptedTrips ? "Accepted" : "Pending"}`
              : shortenHeaderText
                ? `${viewAcceptedTrips ? "Accepted Trips" : "Pending Trips"}`
                : `Municipal Taxi Service ${viewAcceptedTrips ? "- Accepted Trips" : "- Pending Trips"}`
          }
          hideLogo={hideLogo}
          mainComponent={
            <Paper bg={"primaryColor"} h={"80%"} p={"sm"} radius="lg" w={"90%"}>
              <Stack gap={0} h={"100%"}>
                <Table.ScrollContainer
                  minWidth={0}
                  style={{ flex: 1, minHeight: 0 }}
                >
                  <Table
                    highlightOnHover
                    layout="fixed"
                    stickyHeader
                    style={{ width: "100%" }}
                  >
                    <Table.Thead>
                      <Table.Tr>
                        {isSelecting && (
                          <Table.Th
                            style={{
                              width: isPhone
                                ? "10%"
                                : isMobile
                                  ? "10%"
                                  : isTablet
                                    ? "6%"
                                    : "6%",
                            }}
                          ></Table.Th>
                        )}
                        <Table.Th
                          style={{
                            width: isPhone
                              ? "30%"
                              : isMobile
                                ? "20%"
                                : isTablet
                                  ? "17%"
                                  : "14%",
                          }}
                        >
                          Pick-up Time
                        </Table.Th>
                        <Table.Th
                          style={{
                            width: isPhone
                              ? "25%"
                              : isMobile
                                ? "18%"
                                : isTablet
                                  ? "12%"
                                  : "14%",
                          }}
                        >
                          Name
                        </Table.Th>
                        {!isPhone && (
                          <Table.Th
                            style={{
                              width: isMobile
                                ? "20%"
                                : isTablet
                                  ? "17%"
                                  : "14%",
                            }}
                          >
                            Pick-up Address
                          </Table.Th>
                        )}
                        <Table.Th
                          style={{
                            width: isPhone
                              ? "35%"
                              : isMobile
                                ? "22%"
                                : isTablet
                                  ? "19%"
                                  : "14%",
                          }}
                        >
                          Destination
                        </Table.Th>
                        {!isPhone && (
                          <Table.Th
                            style={{
                              width: isMobile
                                ? "20%"
                                : isTablet
                                  ? "15%"
                                  : "14%",
                            }}
                          >
                            Payment Method
                          </Table.Th>
                        )}
                        {!isMobile && (
                          <Table.Th style={{ width: isTablet ? "20%" : "14%" }}>
                            Requested Verification?
                          </Table.Th>
                        )}
                        {!isTablet && (
                          <Table.Th style={{ width: "16%" }}>
                            Reason for Trip
                          </Table.Th>
                        )}
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                      {viewAcceptedTrips && acceptedBookings}
                      {viewPendingTrips && pendingBookings}
                    </Table.Tbody>
                  </Table>
                  {getBookingsQuery.isLoading && (
                    <Stack pt={"md"}>
                      <Skeleton height={30} radius="xl" width={"100%"} />
                      <Skeleton height={30} radius="xl" width={"100%"} />
                      <Skeleton height={30} radius="xl" width={"100%"} />
                      <Skeleton height={30} radius="xl" width={"100%"} />
                    </Stack>
                  )}
                </Table.ScrollContainer>
                <Group justify="flex-end">
                  <Text size="sm">{`Showing ${numberOfRows === 0 ? 0 : pageSize * (maxPageNum - 1) + 1} – ${Math.min(numberOfRows, pageSize * maxPageNum)} of ${numberOfRows}`}</Text>
                  <Pagination
                    onChange={setPage}
                    total={
                      pageSize > 0 ? Math.ceil(numberOfRows / pageSize) : 1
                    }
                    value={maxPageNum}
                    withPages={false}
                  />
                </Group>
              </Stack>
            </Paper>
          }
          navbarComponent={
            <Stack>
              <AppShell.Section>
                <NavbarHeader text={"Trips"} />
                <NavbarOption
                  onClick={() => {
                    setViewAcceptedTrips(true);
                    setViewPendingTrips(false);
                    setSelectedRows([]);
                  }}
                  text={"Accepted Trips"}
                />
                <NavbarOption
                  onClick={() => {
                    setViewAcceptedTrips(false);
                    setViewPendingTrips(true);
                    setSelectedRows([]);
                    setNewPendingTripCount(0);
                  }}
                  text={"Pending Trips"}
                />
                <NavbarOption onClick={openAddTripModal} text={"Add a Trip"} />
              </AppShell.Section>
              <AppShell.Section>
                <NavbarHeader text={"Account"} />
                <NavbarOption
                  onClick={() => openManageAccountModal()}
                  text={"Manage Account"}
                />
                <NavbarOption
                  onClick={() => openLogoutModal()}
                  text={"Log Out"}
                />
              </AppShell.Section>
              <AppShell.Section>
                <NavbarHeader text={"Miscellaneous"} />
                <NavbarOption
                  onClick={openReportApp}
                  text={"Report App Issue"}
                />
                {!currentlyUsingPWA && (
                  <NavbarOption
                    onClick={() => openPwaModal()}
                    text={"Download PWA App"}
                  />
                )}
              </AppShell.Section>
            </Stack>
          }
          setExpandAside={setExpandAside}
        />
      </main>
    </>
  );
}
