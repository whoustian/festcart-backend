// Fare calculation
export const BASE_FARE = 3.0;
export const PER_KM_RATE = 4.0;
export const MIN_FARE = 5.0;
export const MAX_FARE = 15.0;
export const COMMISSION_RATE = 0.2;

// Surge pricing
export const SURGE_THRESHOLD = 10;
export const SURGE_MULTIPLIER = 1.5;

// Auth
export const ACCESS_TOKEN_EXPIRY = "15m";
export const REFRESH_TOKEN_EXPIRY_DAYS = 7;
export const BCRYPT_ROUNDS = 12;

// Rate limiting
export const GENERAL_RATE_LIMIT = { windowMs: 60_000, max: 100 };
export const AUTH_RATE_LIMIT = { windowMs: 60_000, max: 5 };

// Pagination defaults
export const DEFAULT_PAGE = 1;
export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 100;

// Earth radius in km (for haversine)
export const EARTH_RADIUS_KM = 6371;

// Default venue (Desert Oasis Festival Grounds)
export const DEFAULT_VENUE = {
  name: "Desert Oasis Festival Grounds",
  centerLat: 33.6803,
  centerLng: -116.2389,
  radiusKm: 2.5,
};
