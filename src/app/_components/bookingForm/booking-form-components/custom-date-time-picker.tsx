"use client";

import {
  ActionIcon,
  Badge,
  Button,
  CloseButton,
  Group,
  Input,
  Modal,
  Popover,
  ScrollArea,
  SegmentedControl,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { DatePicker } from "@mantine/dates";
import type { UseFormReturnType } from "@mantine/form";
import { useDisclosure } from "@mantine/hooks";
import { CalendarBlankIcon, CheckFatIcon } from "@phosphor-icons/react";
import dayjs from "dayjs";
import timezone from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { useEffect, useRef, useState } from "react";
import { DATE_FORMAT, IANA_TIME_ZONE } from "~/types/constants";

//--Add UTC and timezone conversion features for dayjs--
dayjs.extend(utc);
dayjs.extend(timezone);
//------------------------------------------------------

function CustomTimePicker({
  onChange,
  initialTime,
}: {
  onChange: (time: string) => void;
  initialTime?: string;
}) {
  let initialHours = 9;
  let initialMinutes = 30;
  let initialAm = "AM";
  if (initialTime) {
    const [hrs, restOfString] = initialTime.split(":");
    if (restOfString) {
      const [mins, amOrPm] = restOfString.split(" ");
      if (amOrPm) {
        initialAm = amOrPm;
        initialHours = Number(hrs);
        initialMinutes = Number(mins);
      }
    }
  }
  const [hours, setHours] = useState(initialHours);
  const [minutes, setMinutes] = useState(initialMinutes);
  const [amOrPm, setAmOrPm] = useState<string>(initialAm);
  const [ranOnce, setRanOnce] = useState<boolean>(false);

  const hourRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const minuteRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    if (!ranOnce) {
      setRanOnce(true);
      onChange(
        `${`${hours}`.padStart(2, "0")}:${`${minutes}`.padStart(2, "0")} ${amOrPm}`,
      );
    }
  }, [ranOnce, hours, minutes, amOrPm, onChange]);

  useEffect(() => {
    hourRefs.current[hours]?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [hours]);

  useEffect(() => {
    minuteRefs.current[minutes]?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [minutes]);

  const selectTime = (h: number, m: number, aOrP: string) => {
    setHours(h);
    setMinutes(m);
    setAmOrPm(aOrP);

    onChange(
      `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")} ${aOrP}`,
    );
  };

  const renderOptions = (
    values: number[],
    selected: number,
    onSelect: (value: number) => void,
    refs: React.RefObject<(HTMLButtonElement | null)[]>,
  ) => (
    <ScrollArea h={200} type="never" w={65}>
      {values.map((value) => (
        <Button
          c={"black"}
          color={selected === value ? "buttonColor" : undefined}
          key={value}
          onClick={() => onSelect(value)}
          p="xs"
          ref={(el) => {
            refs.current[value] = el;
          }}
          variant={selected === value ? "filled" : "transparent"}
          w="100%"
        >
          {String(value).padStart(2, "0")}
        </Button>
      ))}
    </ScrollArea>
  );

  return (
    <Group>
      {renderOptions(
        Array.from({ length: 12 }, (_, i) => i + 1),
        hours,
        (h) => selectTime(h, minutes, amOrPm),
        hourRefs,
      )}

      {renderOptions(
        Array.from({ length: 60 }, (_, i) => i),
        minutes,
        (m) => selectTime(hours, m, amOrPm),
        minuteRefs,
      )}

      <SegmentedControl
        data={[
          { label: "AM", value: "AM" },
          { label: "PM", value: "PM" },
        ]}
        onChange={(aOrP) => selectTime(hours, minutes, aOrP)}
        value={amOrPm}
      />
    </Group>
  );
}

export default function CustomDateTimePicker({
  form,
  formField,
  useLabel,
  withAsterisk,
}: {
  form: UseFormReturnType<any>;
  formField: string;
  useLabel?: boolean;
  withAsterisk?: boolean;
}) {
  const [
    pickerModalOpened,
    { open: openPickerModal, close: closePickerModal },
  ] = useDisclosure(false);
  const [popoverOpened, setPopoverOpened] = useState(false);
  const [date, setDate] = useState<string | null>(
    dayjs().tz(IANA_TIME_ZONE).format("YYYY-MM-DD"),
  );
  const [time, setTime] = useState("");
  const [inputComponentValue, setInputComponentValue] = useState("");

  const pickupTimeIsNow =
    form.getValues()[formField] !== null &&
    !dayjs
      .tz(form.getValues()[formField], IANA_TIME_ZONE)
      .isAfter(dayjs().tz(IANA_TIME_ZONE));

  const formPickupTime = form.getValues()[formField];

  useEffect(() => {
    if (formPickupTime) {
      //form already has a pickup time
      const [formDate, formTime] = formPickupTime.split(" ");

      const hour = Number(formTime.slice(0, 2));
      const minutes = formTime.slice(3, 5);
      let newTime = "";

      //--Convert 24hr time format to 12hr--
      if (hour === 0) {
        //12am
        const newHour = "12";
        newTime = `${newHour}:${minutes} AM`;
      } else if (hour > 12) {
        //pm (minus 12pm)
        const newHour = `${hour - 12}`;
        newTime = `${newHour.padStart(2, "0")}:${minutes} PM`;
      } else {
        //1am to 11am and 12pm
        newTime = `${String(hour).padStart(2, "0")}:${minutes} ${hour === 12 ? "PM" : "AM"}`;
      }
      //------------------------------------

      setDate(formDate);
      setTime(newTime);
      setInputComponentValue(
        `${dayjs(formDate).format(DATE_FORMAT)} at ${newTime}`,
      );
    }
  }, [formPickupTime]);

  return (
    <>
      <Modal
        centered
        onClose={closePickerModal}
        opened={pickerModalOpened}
        radius={"lg"}
        scrollAreaComponent={ScrollArea.Autosize}
        size={"xs"}
        withCloseButton={false}
        zIndex={301}
      >
        <Stack gap={"lg"} p={"sm"}>
          <Group justify="space-between">
            <Title order={4}>Set Pick-up Time</Title>
            <CloseButton aria-label="Close modal" onClick={closePickerModal} />
          </Group>
          <Stack>
            <Stack gap={"xs"}>
              <Group>
                <Badge circle size="lg">
                  1
                </Badge>
                <Text>Select a Time</Text>
              </Group>
              <CustomTimePicker
                initialTime={time === "" ? undefined : time}
                onChange={setTime}
              />
            </Stack>
            <Stack gap={"xs"}>
              <Group>
                <Badge circle size="lg">
                  2
                </Badge>
                <Text>Select a Date</Text>
              </Group>
              <DatePicker
                maxDate={dayjs()
                  .tz(IANA_TIME_ZONE)
                  .add(1, "month")
                  .format("YYYY-MM-DD")}
                minDate={dayjs().tz(IANA_TIME_ZONE).format("YYYY-MM-DD")}
                onChange={setDate}
                value={date}
              />
            </Stack>
            <Stack gap={"xs"}>
              <Group>
                <Badge circle size="lg">
                  3
                </Badge>
                <Text>Confirm</Text>
              </Group>
              <Group justify="space-between">
                <Text>
                  {dayjs(date).format(DATE_FORMAT)} at {time}
                </Text>
                <ActionIcon
                  aria-label="Confirm pick-up time"
                  color="black"
                  onClick={() => {
                    //--Convert 12hr format to 24hr--
                    let hour = Number(time.slice(0, 2));
                    if (hour === 12 && time.includes("A")) {
                      hour = 0;
                    } else if (hour !== 12 && time.includes("P")) {
                      hour = hour + 12;
                    }

                    const minutes = time.slice(3, 5);
                    const formattedTime = `${String(hour).padStart(2, "0")}:${minutes}:00`;
                    //-------------------------------

                    form.setFieldValue(formField, `${date} ${formattedTime}`);
                    closePickerModal();
                    setInputComponentValue(
                      `${dayjs(date).format(DATE_FORMAT)} at ${time}`,
                    );
                  }}
                  variant="outline"
                >
                  <CheckFatIcon size={20} />
                </ActionIcon>
              </Group>
            </Stack>
          </Stack>
        </Stack>
      </Modal>
      <Stack gap={0}>
        {useLabel && (
          <Input.Label required={withAsterisk}>Pick-up Time</Input.Label>
        )}
        <Popover
          onChange={setPopoverOpened}
          opened={popoverOpened}
          position="bottom"
          shadow="md"
          width={200}
          withArrow
        >
          <Popover.Target>
            <Input
              error={form.errors[formField]}
              leftSection={<CalendarBlankIcon size={19} />}
              onClick={() => setPopoverOpened((o) => !o)}
              placeholder="Select Pick-up Time"
              readOnly
              rightSection={
                <CloseButton
                  aria-label="Clear input"
                  c={form.errors[formField] ? "red" : undefined}
                  onClick={() => {
                    form.setValues({ [formField]: null });
                    setInputComponentValue("");
                  }}
                  style={{
                    display: inputComponentValue !== "" ? undefined : "none",
                  }}
                />
              }
              rightSectionPointerEvents="all"
              value={pickupTimeIsNow ? "Pick-up ASAP" : inputComponentValue}
              w={"100%"}
            />
          </Popover.Target>
          <Popover.Dropdown>
            <Group grow>
              <Button
                c={"black"}
                color="buttonColor"
                onClick={() =>
                  form.setFieldValue(
                    formField,
                    dayjs().tz(IANA_TIME_ZONE).format("YYYY-MM-DD HH:mm:ss"),
                  )
                }
                p={0}
                size="compact-sm"
                type="button"
                variant="filled"
              >
                Now
              </Button>
              <Button
                c={"black"}
                color="buttonColor"
                onClick={() => {
                  openPickerModal();
                  setPopoverOpened(false);
                }}
                p={0}
                size="compact-sm"
                type="button"
                variant="filled"
              >
                Later
              </Button>
            </Group>
          </Popover.Dropdown>
          {form.errors[formField] && (
            <Input.Error>{form.errors[formField]}</Input.Error>
          )}
        </Popover>
      </Stack>
    </>
  );
}
