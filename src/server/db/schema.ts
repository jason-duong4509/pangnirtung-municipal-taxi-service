import { relations, sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import {
  BookingColumns,
  BookingStatus,
  BookingValueTypes,
  PaymentMethods,
  UserRoles,
} from "~/types/types";

//==SCHEMA ENUMS==
export const bookingStatus = pgEnum("bookingStatus", [
  BookingStatus.PENDING,
  BookingStatus.IN_PROGRESS,
  BookingStatus.CANCELLED,
  BookingStatus.COMPLETED,
]);

export const paymentMethod = pgEnum("paymentMethod", [
  PaymentMethods.CREDIT_CARD,
  PaymentMethods.RIDES,
  PaymentMethods.CASH,
]);

export const userRoles = pgEnum("userRoles", [
  UserRoles.ADMIN,
  UserRoles.DRIVER,
  UserRoles.MEMBER,
]);

export const bookingTypes = pgEnum("bookingTypes", [
  BookingValueTypes.IN_TOWN,
  BookingValueTypes.OUT_OF_TOWN,
]);

export const bookingColumns = pgEnum("bookingColumns", [
  BookingColumns.BOOKING_TYPE,
  BookingColumns.PICK_UP_TIME,
]);
//==SCHEMA ENUMS==

//==TABLE SCHEMAS==
export const bookingAdjustmentLog = pgTable("booking_adjustment_log", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  bookingId: integer("booking_id")
    .notNull()
    .references(() => bookings.id, { onDelete: "cascade" }),
  changedField: bookingColumns("changed_field").notNull(),
  created_by: text("created_by").references(() => user.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .$defaultFn(() => /* @__PURE__ */ new Date())
    .notNull(),
});

export const bookings = pgTable("bookings", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  pickupTime: timestamp("pick_up_time", { withTimezone: true })
    .$defaultFn(() => /* @__PURE__ */ new Date())
    .notNull(),
  pickupAddr: text("pick_up_address").notNull(),
  destAddr: text("destination_address").notNull(),
  name: text("name").notNull(),
  tripReason: text("reason_for_trip").notNull(),
  paymentMethod: paymentMethod("payment_method").notNull(),
  stripePaymentMethodId: text("stripe_payment_method_id"),
  stripePaymentIntentId: text("stripe_payment_intent_id"),
  paid: boolean("paid").notNull().default(false),
  rideCode: text("ride_code").references(() => rideCodes.code),
  reminders: boolean("receive_reminders").notNull().default(false),
  sentReminder: boolean("sent_reminder").notNull().default(false),
  requestVerification: boolean("request_verification").notNull().default(false),
  created_by: text("created_by")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .$defaultFn(() => /* @__PURE__ */ new Date())
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .$defaultFn(() => /* @__PURE__ */ new Date())
    .notNull(),
  status: bookingStatus("status").notNull().default(BookingStatus.PENDING),
  contactPhone: text("contact_phone_number").notNull(),
  contactEmail: text("contact_email"),
  bookingType: bookingTypes("booking_type").notNull(),
  requiresAdjustment: boolean("requires_adjustment").notNull().default(false),
  completedReview: boolean("completed_review").notNull().default(false),
});

export const enabledPushNotifications = pgTable("enabled_push_notifications", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  deviceEndpoint: text("device_endpoint").unique().notNull(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  sessionId: text("session_id").references(() => session.id, {
    onDelete: "set null",
  }),
  belongsTo: text("belongs_to")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .$defaultFn(() => /* @__PURE__ */ new Date())
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .$defaultFn(() => /* @__PURE__ */ new Date())
    .notNull(),
});

export const appIssues = pgTable(
  "app_issues",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    title: text("title")
      .$defaultFn(() => "")
      .notNull(),
    comments: text("comments").notNull(),
    created_by: text("created_by").references(() => user.id, {
      onDelete: "cascade",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .$defaultFn(() => /* @__PURE__ */ new Date())
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .$defaultFn(() => /* @__PURE__ */ new Date())
      .notNull(),
    priority: integer("priority")
      .$defaultFn(() => 1)
      .notNull(),
  },
  (table) => [
    check(
      "rating_range",
      sql`${table.priority} >= 1 AND ${table.priority} <= 5`,
    ),
  ],
);

export const appIssuesTags = pgTable("app_issues_tags", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  name: text("name").notNull().unique(),
  colorHex: text("color_hex").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .$defaultFn(() => /* @__PURE__ */ new Date())
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .$defaultFn(() => /* @__PURE__ */ new Date())
    .notNull(),
});

export const rideCreditTransactions = pgTable("ride_credit_transactions", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  userId: text("user_id").references(() => user.id, {
    onDelete: "cascade",
  }),
  numberOfRides: integer("number_of_rides").notNull(),
  stripePaymentIntentId: text("stripe_payment_intent_id").notNull(),
  claimed: boolean("claimed").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true })
    .$defaultFn(() => /* @__PURE__ */ new Date())
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .$defaultFn(() => /* @__PURE__ */ new Date())
    .notNull(),
});

export const profile = pgTable(
  "profile",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    isResident: boolean("is_resident").notNull().default(false),
    numberOfRides: integer("number_of_rides").notNull().default(0),
    belongsTo: text("belongs_to")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [
    check("number_of_possible_rides", sql`${table.numberOfRides} >= 0`),
  ],
);

export const rideCodes = pgTable(
  "ride_codes",
  {
    code: text("code").primaryKey().notNull(),
    discount: integer("discount").notNull(),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .$defaultFn(() => /* @__PURE__ */ new Date())
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .$defaultFn(() => /* @__PURE__ */ new Date())
      .notNull(),
  },
  (table) => [
    check(
      "discount_range",
      sql`${table.discount} >= 1 AND ${table.discount} <= 100`,
    ),
  ],
);

export const altContactInfo = pgTable(
  "alt_contact_info",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    name: text("name").notNull(),
    phoneNumber: text("phone_number").notNull(),
    ownedBy: text("owned_by")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [
    uniqueIndex("alt_contact_owner_name_phone_uq").on(
      table.ownedBy,
      table.name,
      table.phoneNumber,
    ),
  ],
);

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified")
    .$defaultFn(() => false)
    .notNull(),
  image: text("image"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .$defaultFn(() => /* @__PURE__ */ new Date())
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .$defaultFn(() => /* @__PURE__ */ new Date())
    .notNull(),
  phoneNumber: text("phone_number").unique(),
  phoneNumberVerified: boolean("phone_number_verified"),
  role: userRoles("role").notNull().default(UserRoles.MEMBER),
  stripeCustomerId: text("stripe_customer_id").unique(),
  allowEnableNotificationPrompt: boolean("allow_enable_notification_prompt")
    .notNull()
    .default(true),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("session_userId_idx").on(table.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    issuer: text("issuer").notNull().default(""),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", {
      withTimezone: true,
    }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", {
      withTimezone: true,
    }),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    uniqueIndex("account_issuer_accountId_uidx").on(
      table.issuer,
      table.accountId,
    ),
    index("account_userId_idx").on(table.userId),
  ],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).$defaultFn(
      () => /* @__PURE__ */ new Date(),
    ),
    updatedAt: timestamp("updated_at", { withTimezone: true }).$defaultFn(
      () => /* @__PURE__ */ new Date(),
    ),
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)],
);
//==TABLE SCHEMAS==

//==TABLE RELATIONS==
export const appIssuesHasTags = pgTable("app_issues_has_tags", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  issueId: integer("issue_id")
    .notNull()
    .references(() => appIssues.id, { onDelete: "cascade" }),
  tagId: integer("tag_id")
    .notNull()
    .references(() => appIssuesTags.id, { onDelete: "cascade" }),
});

export const userUsedRideCode = pgTable("user_used_ride_code", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  rideCode: text("ride_code")
    .notNull()
    .references(() => rideCodes.code, { onDelete: "cascade" }),
});
//==TABLE RELATIONS==

//==DRIZZLE RELATIONS==
export const userRelations = relations(user, ({ many, one }) => ({
  account: many(account),
  session: many(session),
  altContactInfo: many(altContactInfo),
  UserUsedRideCode: many(userUsedRideCode),
  profile: one(profile),
  bookings: many(bookings),
  rideCreditTransactions: many(rideCreditTransactions),
  enabledPushNotifications: many(enabledPushNotifications),
}));

export const rideCreditTransactionsRelations = relations(
  rideCreditTransactions,
  ({ one }) => ({
    user: one(user, {
      fields: [rideCreditTransactions.userId],
      references: [user.id],
    }),
  }),
);

export const bookingRelations = relations(bookings, ({ one }) => ({
  rideCodes: one(rideCodes, {
    fields: [bookings.rideCode],
    references: [rideCodes.code],
  }),
  user: one(user, {
    fields: [bookings.created_by],
    references: [user.id],
  }),
}));

export const bookingAdjustmentLogRelations = relations(
  bookingAdjustmentLog,
  ({ one }) => ({
    booking: one(bookings, {
      fields: [bookingAdjustmentLog.bookingId],
      references: [bookings.id],
    }),
    user: one(user, {
      fields: [bookingAdjustmentLog.created_by],
      references: [user.id],
    }),
  }),
);

export const pushNotificationsRelations = relations(
  enabledPushNotifications,
  ({ one }) => ({
    user: one(user, {
      fields: [enabledPushNotifications.belongsTo],
      references: [user.id],
    }),
  }),
);

export const rideCodeRelations = relations(rideCodes, ({ many }) => ({
  bookings: many(bookings),
}));

export const profileRelations = relations(profile, ({ one }) => ({
  user: one(user),
}));

export const altContactInfoRelations = relations(altContactInfo, ({ one }) => ({
  user: one(user),
}));

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, { fields: [account.userId], references: [user.id] }),
}));

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, { fields: [session.userId], references: [user.id] }),
}));

export const issueRelations = relations(appIssues, ({ many }) => ({
  appIssuesHasTags: many(appIssuesHasTags),
}));

export const tagsRelations = relations(appIssuesTags, ({ many }) => ({
  appIssuesHasTags: many(appIssuesHasTags),
}));

export const issuesHaveTagsRelations = relations(
  appIssuesHasTags,
  ({ one }) => ({
    appIssues: one(appIssues, {
      fields: [appIssuesHasTags.issueId],
      references: [appIssues.id],
    }),
    appIssuesTags: one(appIssuesTags, {
      fields: [appIssuesHasTags.tagId],
      references: [appIssuesTags.id],
    }),
  }),
);

export const RideCodesRelations = relations(rideCodes, ({ many }) => ({
  UserUsedRideCode: many(userUsedRideCode),
}));

export const UserUsedRideCodesRelations = relations(
  userUsedRideCode,
  ({ one }) => ({
    user: one(user, {
      fields: [userUsedRideCode.userId],
      references: [user.id],
    }),
    rideCodes: one(rideCodes, {
      fields: [userUsedRideCode.rideCode],
      references: [rideCodes.code],
    }),
  }),
);
//==DRIZZLE RELATIONS==
