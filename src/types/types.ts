export enum BookingStatus {
  PENDING = "pending",
  IN_PROGRESS = "in_progress",
  CANCELLED = "cancelled",
  COMPLETED = "completed",
}

export enum BookingColumns { //Used to represent the column changed when a booking has been adjusted by a driver or admin
  PICK_UP_TIME = "pick_up_time", //currently can only change pick-up time. May change in the future?
}

export enum AddressFieldType {
  DESTINATION = "destination",
  PICKUP = "pick_up",
}

export enum RideCodeStatus {
  ACTIVE = "active",
  EXPIRED = "expired",
}

export const BOOKING_COST = 15;
export const RIDE_CREDIT_COST = 10;
export const MAX_NUMBER_OF_RIDES_BOUGHT_PER_PURCHASE = 10;
export const REPORT_APP_TAG_MAX_COUNT = 1000; //how many tags can exist at a time

export enum PaymentMethods {
  CREDIT_CARD = "credit_card",
  RIDES = "rides",
  CASH = "cash",
}

export enum UserRoles {
  ADMIN = "admin",
  DRIVER = "driver",
  MEMBER = "member",
}

export const PriorityRatingTypesString = ["1", "2", "3", "4", "5"];
export const PriorityRatingTypesNumber = [1, 2, 3, 4, 5];
