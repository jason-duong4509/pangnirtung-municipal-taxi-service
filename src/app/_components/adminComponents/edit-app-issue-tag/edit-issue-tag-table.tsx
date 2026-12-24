"use client";

import {
  Checkbox,
  ColorInput,
  ColorSwatch,
  Flex,
  Group,
  Pagination,
  Paper,
  Select,
  Table,
  Text,
  TextInput,
  Tooltip,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import {
  type Dispatch,
  type JSX,
  type SetStateAction,
  useEffect,
  useState,
} from "react";
import { showNotifications } from "~/lib/mantine-notifications-system";
import type { RouterOutputs } from "~/server/api/root";
import { api } from "~/trpc/react";
import TripLoading from "../../common/trips/trip-loading";
import AppIssueTagModal from "../app-issue-tag-modal/app-issue-tag-modal";

type issueTagData = RouterOutputs["issueTag"]["get"]["data"][0];
enum TableColumnNames {
  NAME = "Name",
  COLOR = "Color",
}

export default function EditIssueTagTable({
  isSelecting,
  selectedRows,
  setSelectedRows,
}: {
  isSelecting: boolean;
  selectedRows: string[];
  setSelectedRows: Dispatch<SetStateAction<string[]>>;
}) {
  const [modalContents, setModalContents] = useState<issueTagData | undefined>(
    undefined,
  );
  const [modalOpened, { open: openModal, close: closeModal }] =
    useDisclosure(false);
  const [columnFilter, setColumnFilter] = useState<string | null>(null);
  const [filterKeyword, setFilterKeyword] = useState<string>("");
  const [page, setPage] = useState(1);
  const [numberOfRows, setNumberOfRows] = useState(0);
  const [pageSize, setPageSize] = useState(0);

  const getIssueTagsQuery = api.issueTag.get.useQuery({
    pageNumber: page < 1 ? 1 : page,
    filter: { filter: columnFilter, filterKeyword: filterKeyword },
  });

  let maxPageNum = page;
  if (getIssueTagsQuery.data) {
    const serverMaxPageNum = Math.ceil(
      getIssueTagsQuery.data.total / getIssueTagsQuery.data.pageSize,
    );
    maxPageNum = Math.min(page, serverMaxPageNum);
  }

  if (
    getIssueTagsQuery.data?.total !== undefined &&
    getIssueTagsQuery.data.total !== numberOfRows
  ) {
    setNumberOfRows(getIssueTagsQuery.data.total);
  }
  if (
    getIssueTagsQuery.data?.pageSize !== undefined &&
    getIssueTagsQuery.data.pageSize !== pageSize
  ) {
    setPageSize(getIssueTagsQuery.data.pageSize);
  }

  useEffect(() => {
    page;
    if (page > 0) {
      getIssueTagsQuery.refetch();
    } else {
      setPage(1);
    }
  }, [getIssueTagsQuery.refetch, page]);

  useEffect(() => {
    columnFilter;
    filterKeyword;
    setPage(0);
  }, [columnFilter, filterKeyword]);

  let issueTagRows = [] as JSX.Element[];

  useEffect(() => {
    if (!getIssueTagsQuery.isLoading && getIssueTagsQuery.error) {
      showNotifications.error(
        getIssueTagsQuery.error.message ??
          "An error occurred while fetching issue tag data",
      );
    }
  }, [getIssueTagsQuery.error, getIssueTagsQuery.isLoading]);

  if (!getIssueTagsQuery.isLoading && getIssueTagsQuery.data) {
    for (const tagRow of getIssueTagsQuery.data.data) {
      const row = (
        <Table.Tr
          bg={selectedRows.includes(tagRow.name) ? "buttonColor" : undefined}
          key={tagRow.name}
          onClick={() => {
            if (isSelecting) {
              if (selectedRows.includes(tagRow.name)) {
                setSelectedRows(
                  selectedRows.filter((position) => position !== tagRow.name),
                );
              } else if (!selectedRows.includes(tagRow.name)) {
                setSelectedRows([...selectedRows, tagRow.name]);
              }
              return;
            }
            setModalContents(tagRow);
            openModal();
          }}
          style={{ cursor: "pointer" }}
        >
          {isSelecting && (
            <Table.Td>
              <Checkbox
                aria-label="Select row"
                checked={selectedRows.includes(tagRow.name)}
                color="black"
                onChange={(event) =>
                  setSelectedRows(
                    event.currentTarget.checked
                      ? [...selectedRows, tagRow.name]
                      : selectedRows.filter(
                          (position) => position !== tagRow.name,
                        ),
                  )
                }
              />
            </Table.Td>
          )}
          <Table.Td>
            <Tooltip label={tagRow.name} transitionProps={{ duration: 0 }}>
              <Text lineClamp={3} size={"sm"}>
                {tagRow.name}
              </Text>
            </Tooltip>
          </Table.Td>
          <Table.Td>
            <Tooltip label={tagRow.colorHex} transitionProps={{ duration: 0 }}>
              <ColorSwatch color={tagRow.colorHex} />
            </Tooltip>
          </Table.Td>
        </Table.Tr>
      );

      issueTagRows = [...issueTagRows, row];
    }
  }

  return (
    <Paper bg={"primaryColor"} h={"80%"} p={"sm"} radius="lg" w={"90%"}>
      <AppIssueTagModal
        closeModal={closeModal}
        modalOpened={modalOpened}
        tagColor={modalContents?.colorHex ?? ""}
        tagId={modalContents?.id ?? 0}
        tagName={modalContents?.name ?? ""}
      />
      <Flex direction={"column"} h={"100%"}>
        <section>
          <Group grow>
            <Select
              aria-label="Column Filter"
              data={[TableColumnNames.NAME, TableColumnNames.COLOR]}
              onChange={(value) => {
                setColumnFilter(value);
                setFilterKeyword("");
              }}
              placeholder="Select Column Filters"
              value={columnFilter}
            />
            {columnFilter === TableColumnNames.NAME && (
              <TextInput
                aria-label="Keyword filter"
                onChange={(event) =>
                  setFilterKeyword(event.currentTarget.value)
                }
                placeholder="Filter Keyword"
                value={filterKeyword}
              />
            )}
            {columnFilter === TableColumnNames.COLOR && (
              <ColorInput
                aria-label="Tag color"
                onChangeEnd={(value) => setFilterKeyword(value)}
                placeholder="Filter Color"
                value={filterKeyword}
              />
            )}
          </Group>
        </section>
        <Table.ScrollContainer minWidth={0} style={{ flex: 1, minHeight: 0 }}>
          <Table highlightOnHover stickyHeader>
            <Table.Thead>
              <Table.Tr>
                {isSelecting && <Table.Th></Table.Th>}
                <Table.Th>Name</Table.Th>
                <Table.Th>Color</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>{issueTagRows}</Table.Tbody>
          </Table>
          {getIssueTagsQuery.isLoading && <TripLoading />}
        </Table.ScrollContainer>
        <Group justify="flex-end">
          <Text size="sm">{`Showing ${numberOfRows === 0 ? 0 : pageSize * (maxPageNum - 1) + 1} – ${Math.min(numberOfRows, pageSize * maxPageNum)} of ${numberOfRows}`}</Text>
          <Pagination
            onChange={setPage}
            total={pageSize > 0 ? Math.ceil(numberOfRows / pageSize) : 1}
            value={maxPageNum}
            withPages={false}
          />
        </Group>
      </Flex>
    </Paper>
  );
}
