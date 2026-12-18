import { TRPCError } from "@trpc/server";
import { and, count, eq, exists, inArray } from "drizzle-orm";
import { z } from "zod";
import {
  checkPaginationPageNumber,
  checkReportAppComments,
  checkReportAppFilters,
  checkReportAppPriority,
  checkReportAppTags,
  checkReportAppTitle,
} from "~/lib/input-checkers";
import { db } from "~/server/db";
import {
  appIssues,
  appIssuesHasTags,
  appIssuesTags,
  bookings,
} from "~/server/db/schema";
import { UserRoles } from "~/types/types";
import { createTRPCRouter, protectedProcedure } from "../trpc";

export const reportAppRouter = createTRPCRouter({
  get: protectedProcedure
    .input(
      z.object({
        pageNumber: z.number(),
        filters: z.array(z.string()).optional(),
      }),
    )
    .query(async ({ ctx, input }) => {
      if (ctx.session.user.role !== UserRoles.ADMIN) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Only admins can get app issues",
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
      let filters = {} as { priorityFilters: number[]; tagFilters: string[] };
      if (input.filters && input.filters.length > 0) {
        const filterCheck = checkReportAppFilters(input.filters);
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
          .from(appIssues)
          .where(
            Object.keys(filters).length !== 0
              ? filters.priorityFilters.length === 0
                ? exists(
                    db
                      .select()
                      .from(appIssuesHasTags)
                      .where(
                        and(
                          eq(appIssuesHasTags.issueId, appIssues.id),
                          exists(
                            db
                              .select()
                              .from(appIssuesTags)
                              .where(
                                and(
                                  eq(appIssuesTags.id, appIssuesHasTags.tagId),
                                  inArray(
                                    appIssuesTags.name,
                                    filters.tagFilters,
                                  ),
                                ),
                              ),
                          ),
                        ),
                      ),
                  )
                : filters.tagFilters.length === 0
                  ? inArray(appIssues.priority, filters.priorityFilters)
                  : and(
                      inArray(appIssues.priority, filters.priorityFilters),
                      exists(
                        db
                          .select()
                          .from(appIssuesHasTags)
                          .where(
                            and(
                              eq(appIssuesHasTags.issueId, appIssues.id),
                              exists(
                                db
                                  .select()
                                  .from(appIssuesTags)
                                  .where(
                                    and(
                                      eq(
                                        appIssuesTags.id,
                                        appIssuesHasTags.tagId,
                                      ),
                                      inArray(
                                        appIssuesTags.name,
                                        filters.tagFilters,
                                      ),
                                    ),
                                  ),
                              ),
                            ),
                          ),
                      ),
                    )
              : undefined,
          );

        const pageSize = 30; //hardcoded limit for this query
        const maxPageNum = Math.ceil((numberOfRows[0]?.count ?? 0) / pageSize);

        const result = await db.query.appIssues.findMany({
          with: {
            appIssuesHasTags: {
              with: {
                appIssuesTags: true,
              },
            },
          },
          orderBy: (appIssues, { desc }) => [
            desc(appIssues.updatedAt),
            desc(appIssues.priority),
            desc(appIssues.id),
          ],
          limit: pageSize,
          offset: (Math.min(pageNum, maxPageNum) - 1) * pageSize,
          where: (appIssues) =>
            Object.keys(filters).length !== 0
              ? filters.priorityFilters.length === 0
                ? exists(
                    db
                      .select()
                      .from(appIssuesHasTags)
                      .where(
                        and(
                          eq(appIssuesHasTags.issueId, appIssues.id),
                          exists(
                            db
                              .select()
                              .from(appIssuesTags)
                              .where(
                                and(
                                  eq(appIssuesTags.id, appIssuesHasTags.tagId),
                                  inArray(
                                    appIssuesTags.name,
                                    filters.tagFilters,
                                  ),
                                ),
                              ),
                          ),
                        ),
                      ),
                  )
                : filters.tagFilters.length === 0
                  ? inArray(appIssues.priority, filters.priorityFilters)
                  : and(
                      inArray(appIssues.priority, filters.priorityFilters),
                      exists(
                        db
                          .select()
                          .from(appIssuesHasTags)
                          .where(
                            and(
                              eq(appIssuesHasTags.issueId, appIssues.id),
                              exists(
                                db
                                  .select()
                                  .from(appIssuesTags)
                                  .where(
                                    and(
                                      eq(
                                        appIssuesTags.id,
                                        appIssuesHasTags.tagId,
                                      ),
                                      inArray(
                                        appIssuesTags.name,
                                        filters.tagFilters,
                                      ),
                                    ),
                                  ),
                              ),
                            ),
                          ),
                      ),
                    )
              : undefined,
        });

        return {
          data: result,
          total: numberOfRows[0]?.count ?? 0,
          pageSize: pageSize,
        };
      } catch {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to get app issues",
        });
      }
    }),
  update: protectedProcedure
    .input(
      z.object({
        id: z.number(),
        title: z.string(),
        priority: z.number(),
        tags: z.array(z.string()),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (ctx.session.user.role !== UserRoles.ADMIN) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Only admins can change app issues",
        });
      }

      //--Input checking--
      const titleCheck = checkReportAppTitle(input.title);
      let title = "" as string;
      if (titleCheck.isProper) {
        title = titleCheck.formattedInput;
      } else {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: titleCheck.errorMessage,
        });
      }
      const priorityCheck = checkReportAppPriority(input.priority);
      let priority = 1 as number;
      if (priorityCheck.isProper) {
        priority = priorityCheck.formattedInput;
      } else {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: priorityCheck.errorMessage,
        });
      }
      const tagsCheck = checkReportAppTags(input.tags);
      let tags = [] as string[];
      if (tagsCheck.isProper) {
        tags = tagsCheck.formattedInput;
      } else {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: tagsCheck.errorMessage,
        });
      }
      //------------------

      try {
        await db.transaction(async (tx) => {
          const [updatedIssueId] = await tx
            .update(appIssues)
            .set({
              title: title,
              priority: priority,
              updatedAt: new Date(),
            })
            .where(eq(appIssues.id, input.id))
            .returning({ id: appIssues.id });

          if (!updatedIssueId) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: `Could not update issue ID ${input.id}`,
            });
          } else {
            await tx
              .delete(appIssuesHasTags)
              .where(eq(appIssuesHasTags.issueId, input.id));
            for (const tag of tags) {
              const [tagId] = await tx
                .select({ id: appIssuesTags.id })
                .from(appIssuesTags)
                .where(eq(appIssuesTags.name, tag));
              if (!tagId) {
                throw new TRPCError({
                  code: "BAD_REQUEST",
                  message: `No tag name ${tag} found`,
                });
              }

              const insertedRows = await tx
                .insert(appIssuesHasTags)
                .values({
                  issueId: input.id,
                  tagId: tagId.id,
                })
                .returning();
              if (insertedRows.length !== 1) {
                throw new TRPCError({
                  code: "INTERNAL_SERVER_ERROR",
                  message: `Unable to insert row into relation with issueID ${input.id} and tagID ${tagId.id}`,
                });
              }
            }
          }
        });
      } catch (error) {
        if (error instanceof TRPCError) {
          throw error;
        }
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to update issue",
          cause: error,
        });
      }
    }),
  delete: protectedProcedure
    .input(
      z.object({
        ids: z.array(z.number()),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (input.ids.length === 0) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "No issues selected",
        });
      } else if (ctx.session.user.role !== UserRoles.ADMIN) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Only admins can delete app issues",
        });
      }

      try {
        await db.transaction(async (tx) => {
          const deletedIssueIds = await tx
            .delete(appIssues)
            .where(inArray(appIssues.id, input.ids))
            .returning({ id: appIssues.id });

          if (deletedIssueIds.length !== input.ids.length) {
            const deletedIssuesList = deletedIssueIds.map((obj) => obj.id);
            const missingIssuesList = input.ids.filter(
              (id) => !deletedIssuesList.includes(id),
            );

            throw new TRPCError({
              code: "BAD_REQUEST",
              message: `Issue IDs not found: ${missingIssuesList}`,
            });
          }
        });
      } catch (error) {
        if (error instanceof TRPCError) {
          throw error;
        }
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to delete issues",
          cause: error,
        });
      }
    }),
  createIssue: protectedProcedure
    .input(
      z.object({
        comments: z.string(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      //--Input checking--
      const reportAppCommentsCheck = checkReportAppComments(input.comments);
      let comments = undefined as undefined | string;
      if (reportAppCommentsCheck.isProper) {
        comments = reportAppCommentsCheck.formattedInput;
      } else {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: reportAppCommentsCheck.errorMessage,
        });
      }
      //------------------

      try {
        const [insertedIssue] = await db
          .insert(appIssues)
          .values({
            comments: comments,
            created_by: ctx.session?.user.id ?? null,
          })
          .returning();

        return insertedIssue;
      } catch {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to create app issue entry",
        });
      }
    }),
  createRideReview: protectedProcedure
    .input(
      z.object({
        bookingId: z.number(),
        comments: z.string(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (ctx.session.user.role !== UserRoles.MEMBER) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Only members can create ride reviews",
        });
      }

      //--Input checking--
      const reportAppCommentsCheck = checkReportAppComments(input.comments);
      let comments = undefined as undefined | string;
      if (reportAppCommentsCheck.isProper) {
        comments = reportAppCommentsCheck.formattedInput;
      } else {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: reportAppCommentsCheck.errorMessage,
        });
      }
      //------------------

      const formattedComments = `Ride Review for Booking ID ${input.bookingId}:\n\n${comments}`;

      try {
        const [booking] = await db
          .select()
          .from(bookings)
          .where(
            and(
              eq(bookings.id, input.bookingId),
              eq(bookings.created_by, ctx.session.user.id),
            ),
          );
        if (!booking) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: `No booking found: ${input.bookingId}`,
          });
        } else if (booking.completedReview) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "This booking already has a review completed",
          });
        } else if (booking.requiresAdjustment) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message:
              "Cannot leave a review for a booking that requires an adjustment",
          });
        }

        const [rideReviewTag] = await db
          .select()
          .from(appIssuesTags)
          .where(eq(appIssuesTags.name, "Ride Review"));
        if (!rideReviewTag) {
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Cannot find ride review tag",
          });
        }

        const insertedReview = await db.transaction(async (tx) => {
          const [newReview] = await tx
            .insert(appIssues)
            .values({
              comments: formattedComments,
              created_by: ctx.session.user.id,
            })
            .returning();
          if (!newReview) {
            throw new TRPCError({
              code: "INTERNAL_SERVER_ERROR",
              message: "Cannot insert a ride review",
            });
          }

          const [updatedBooking] = await tx
            .update(bookings)
            .set({
              completedReview: true,
            })
            .where(
              and(
                eq(bookings.id, booking.id),
                eq(bookings.completedReview, false),
                eq(bookings.requiresAdjustment, false),
              ),
            )
            .returning();
          if (!updatedBooking) {
            throw new TRPCError({
              code: "INTERNAL_SERVER_ERROR",
              message: "Cannot mark booking as completed review",
            });
          }

          const [insertedRelation] = await tx
            .insert(appIssuesHasTags)
            .values({
              issueId: newReview.id,
              tagId: rideReviewTag.id,
            })
            .returning();
          if (!insertedRelation) {
            throw new TRPCError({
              code: "INTERNAL_SERVER_ERROR",
              message: "Could not add Ride Review tag to review",
            });
          }

          return newReview;
        });
        return insertedReview;
      } catch (error) {
        if (error instanceof TRPCError) {
          throw error;
        }
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to create ride review record",
          cause: error,
        });
      }
    }),
});
