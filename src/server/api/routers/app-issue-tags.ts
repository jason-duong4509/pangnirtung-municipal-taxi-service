import { TRPCError } from "@trpc/server";
import { asc, count, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { checkIssueTagColor, checkIssueTagName } from "~/lib/input-checkers";
import { db } from "~/server/db";
import { appIssuesTags } from "~/server/db/schema";
import { REPORT_APP_TAG_MAX_COUNT, UserRoles } from "~/types/types";
import { createTRPCRouter, protectedProcedure } from "../trpc";

export const issueTagRouter = createTRPCRouter({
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
});
