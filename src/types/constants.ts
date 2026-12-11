//--REGEXES--
export const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const usernameRegex = /^[A-Za-z0-9]+$/;
export const nameRegex = /^[A-Za-z]+$/;
export const addressRegex = /^[A-Za-z@ 0-9#]+$/;
export const otpRegex = /^[0-9]{6}$/;
export const pickupTimeRegex = /^\d\d\d\d-\d\d-\d\d \d\d:\d\d:\d\d$/;
export const pickupTimeRegexDateOnly = /^\d\d\d\d-\d\d-\d\d$/;
export const colorHexRegex = /^#[0-9A-Fa-f]{6}$/;
export const viewBookingUrl = /^\/view-booking\/[\d]+$/;
//-----------

export const IANA_TIME_ZONE = "America/Pangnirtung";
export const DATE_FORMAT = "ddd, MMM D";
