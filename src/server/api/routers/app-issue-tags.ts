import { TRPCError } from "@trpc/server";
import { asc, count, desc, eq, ilike, inArray } from "drizzle-orm";
import { z } from "zod";
import {
  checkIssueTagColor,
  checkIssueTagName,
  checkIssueTagTableFilters,
  checkPaginationPageNumber,
} from "~/lib/input-checkers";
import { db } from "~/server/db";
import { appIssuesTags } from "~/server/db/schema";
import { REPORT_APP_TAG_MAX_COUNT, UserRoles } from "~/types/types";
import { createTRPCRouter, protectedProcedure } from "../trpc";

export const issueTagRouter = createTRPCRouter({
  get: protectedProcedure
    .input(
      z.object({
        pageNumber: z.number(),
        filter: z.record(z.string(), z.unknown()).optional(),
      }),
    )
    .query(async ({ ctx, input }) => {
      if (ctx.session.user.role !== UserRoles.ADMIN) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Not allowed to do this",
        });
      }

      const pageNumCheck = checkPaginationPageNumber(input.pageNumber);
      let pageNum = 1 as number;
      if (pageNumCheck.isProper) {
        pageNum = pageNumCheck.formattedInput;
      } else {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: pageNumCheck.errorMessage,
        });
      }
      let filters = undefined as
        | undefined
        | Extract<
            ReturnType<typeof checkIssueTagTableFilters>,
            { isProper: true }
          >["formattedInput"];
      if (input.filter) {
        const filterCheck = checkIssueTagTableFilters(input.filter);
        if (filterCheck.isProper) {
          filters = filterCheck.formattedInput;
        } else {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: filterCheck.errorMessage,
          });
        }
      }

      try {
        const numberOfRows = await db
          .select({
            count: count(),
          })
          .from(appIssuesTags)
          .where(
            filters === undefined || filters["filter"] === null
              ? undefined
              : filters["filter"] === "Name" && filters["filterKeyword"]
                ? ilike(appIssuesTags.name, `%${filters["filterKeyword"]}%`)
                : filters["filter"] === "Color" && filters["filterKeyword"]
                  ? ilike(
                      appIssuesTags.colorHex,
                      `%${filters["filterKeyword"]}%`,
                    )
                  : undefined,
          );

        const pageSize = 30; //hardcoded limit for this query
        const maxPageNum = Math.ceil((numberOfRows[0]?.count ?? 0) / pageSize);

        const result = await db
          .select()
          .from(appIssuesTags)
          .orderBy(
            desc(appIssuesTags.updatedAt),
            asc(appIssuesTags.name),
            desc(appIssuesTags.colorHex),
            desc(appIssuesTags.id),
          )
          .limit(pageSize)
          .offset((Math.max(1, Math.min(pageNum, maxPageNum)) - 1) * pageSize)
          .where(
            filters === undefined || filters["filter"] === null
              ? undefined
              : filters["filter"] === "Name" && filters["filterKeyword"]
                ? ilike(appIssuesTags.name, `%${filters["filterKeyword"]}%`)
                : filters["filter"] === "Color" && filters["filterKeyword"]
                  ? ilike(
                      appIssuesTags.colorHex,
                      `%${filters["filterKeyword"]}%`,
                    )
                  : undefined,
          );

        return {
          data: result,
          total: numberOfRows[0]?.count ?? 0,
          pageSize: pageSize,
        };
      } catch {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to get app issue tags",
        });
      }
    }),
  getList: protectedProcedure.query(async ({ ctx }) => {
    if (ctx.session.user.role !== UserRoles.ADMIN) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "Only admins can get issue tags",
      });
    }

    try {
      const result = await db
        .select()
        .from(appIssuesTags)
        .orderBy(asc(appIssuesTags.name), desc(appIssuesTags.id));

      return result;
    } catch {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to get issue tags",
      });
    }
  }),
  create: protectedProcedure
    .input(
      z.object({
        name: z.string(),
        color: z.string(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (ctx.session.user.role !== UserRoles.ADMIN) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Only admins can create issue tags",
        });
      }
      //--Input checking--
      const tagNameCheck = checkIssueTagName(input.name);
      let tagName = "" as string;
      if (tagNameCheck.isProper) {
        tagName = tagNameCheck.formattedInput;
      } else {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: tagNameCheck.errorMessage,
        });
      }
      const tagColorCheck = checkIssueTagColor(input.color);
      let tagColor = "" as string;
      if (tagColorCheck.isProper) {
        tagColor = tagColorCheck.formattedInput;
      } else {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: tagColorCheck.errorMessage,
        });
      }
      //------------------

      try {
        const [tagCount] = await db
          .select({ count: count() })
          .from(appIssuesTags);
        if (!tagCount) {
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to get the number of tags",
          });
        } else if (tagCount.count + 1 > REPORT_APP_TAG_MAX_COUNT) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: `Reached the max number of tags (max: ${REPORT_APP_TAG_MAX_COUNT})`,
          });
        }

        const [duplicateNameTag] = await db
          .select()
          .from(appIssuesTags)
          .where(eq(appIssuesTags.name, tagName));
        if (duplicateNameTag) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Tag name already exists",
          });
        }

        const [duplicateColorTag] = await db
          .select()
          .from(appIssuesTags)
          .where(eq(appIssuesTags.colorHex, tagColor));
        if (duplicateColorTag) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Tag color is already in use",
          });
        }

        const [insertedTag] = await db
          .insert(appIssuesTags)
          .values({
            name: tagName,
            colorHex: tagColor,
          })
          .returning();

        return insertedTag;
      } catch (error) {
        if (error instanceof TRPCError) {
          throw error;
        }
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message:
            "Encountered an unknown error when creating an app issue tag",
          cause: error,
        });
      }
    }),
  update: protectedProcedure
    .input(
      z.object({
        name: z.string(),
        color: z.string(),
        id: z.number(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (ctx.session.user.role !== UserRoles.ADMIN) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Only admins can update issue tags",
        });
      }
      //--Input checking--
      const tagNameCheck = checkIssueTagName(input.name);
      let tagName = "" as string;
      if (tagNameCheck.isProper) {
        tagName = tagNameCheck.formattedInput;
      } else {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: tagNameCheck.errorMessage,
        });
      }
      const tagColorCheck = checkIssueTagColor(input.color);
      let tagColor = "" as string;
      if (tagColorCheck.isProper) {
        tagColor = tagColorCheck.formattedInput;
      } else {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: tagColorCheck.errorMessage,
        });
      }
      //------------------

      try {
        const [oldTag] = await db
          .select()
          .from(appIssuesTags)
          .where(eq(appIssuesTags.id, input.id));
        if (!oldTag) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Could not find tag",
          });
        } else if (oldTag.name === "Ride Review" && tagName !== "Ride Review") {
          //tried to change the tag's name
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Cannot change Ride Review tag name",
          });
        }

        const changeName = oldTag.name !== tagName;
        const changeColor = oldTag.colorHex !== tagColor;

        if (changeName) {
          //wants to change tag name
          const [duplicateNameTag] = await db
            .select()
            .from(appIssuesTags)
            .where(eq(appIssuesTags.name, tagName));
          if (duplicateNameTag) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "Tag name already exists",
            });
          }
        }

        if (changeColor) {
          //wants to change tag color
          const [duplicateColorTag] = await db
            .select()
            .from(appIssuesTags)
            .where(eq(appIssuesTags.colorHex, tagColor));
          if (duplicateColorTag) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "Tag color is already in use",
            });
          }
        }

        if (changeName || changeColor) {
          const [updatedTag] = await db
            .update(appIssuesTags)
            .set({
              ...(changeName ? { name: tagName } : {}),
              ...(changeColor ? { colorHex: tagColor } : {}),
              updatedAt: new Date(),
            })
            .where(eq(appIssuesTags.id, oldTag.id))
            .returning();
          if (!updatedTag) {
            throw new TRPCError({
              code: "INTERNAL_SERVER_ERROR",
              message: "Unable to update tag",
            });
          }

          return updatedTag;
        } else {
          return;
        }
      } catch (error) {
        if (error instanceof TRPCError) {
          throw error;
        }
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message:
            "Encountered an unknown error when updating an app issue tag",
          cause: error,
        });
      }
    }),
  delete: protectedProcedure
    .input(
      z.object({
        tagNames: z.array(z.string()),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (ctx.session.user.role !== UserRoles.ADMIN) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Only admins can delete tags",
        });
      } else if (input.tagNames.length === 0) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "No tags selected",
        });
      } else if (input.tagNames.length > REPORT_APP_TAG_MAX_COUNT) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Too many tags selected",
        });
      }

      let failedTags = [] as string[];
      for (const rawTagName of input.tagNames) {
        const tagNameCheck = checkIssueTagName(rawTagName);
        let tagName = "" as string;
        if (tagNameCheck.isProper) {
          tagName = tagNameCheck.formattedInput;
        } else {
          failedTags = [
            ...failedTags,
            `Tag ${rawTagName} failed check with error: ${tagNameCheck.errorMessage}`,
          ];
          continue;
        }

        if (tagName === "Ride Review") {
          failedTags = [...failedTags, "Cannot delete the Ride Review tag"];
          continue;
        }

        try {
          await db.transaction(async (tx) => {
            const [deletedTag] = await tx
              .delete(appIssuesTags)
              .where(eq(appIssuesTags.name, tagName))
              .returning();
            if (!deletedTag) {
              throw new TRPCError({
                code: "INTERNAL_SERVER_ERROR",
                message: "Unable to delete tag",
              });
            }
          });
        } catch (error) {
          if (error instanceof TRPCError) {
            failedTags = [
              ...failedTags,
              `Tag ${rawTagName} failed with error: ${error.message}`,
            ];
          } else {
            failedTags = [
              ...failedTags,
              `Tag ${rawTagName} caused an unknown error`,
            ];
          }
        }
      }

      if (failedTags.length === input.tagNames.length) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Delete failed on all tag names with errors: ${failedTags}`,
        });
      } else if (failedTags.length !== 0) {
        return {
          warning: `Some tags failed to delete with errors: ${failedTags}`,
        };
      } else {
        return;
      }
    }),
});
