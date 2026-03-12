import { BASE_FARE, PER_KM_RATE, MIN_FARE, MAX_FARE, COMMISSION_RATE } from "../config/constants";

export function calculateFare(distKm: number, surgeMultiplier: number): number {
  const raw = (BASE_FARE + distKm * PER_KM_RATE) * surgeMultiplier;
  return Math.round(Math.min(Math.max(raw, MIN_FARE), MAX_FARE) * 100) / 100;
}

export function calculateCommission(fare: number): number {
  return Math.round(fare * COMMISSION_RATE * 100) / 100;
}

export function calculateDriverEarnings(fare: number): number {
  return Math.round(fare * (1 - COMMISSION_RATE) * 100) / 100;
}

export function fareToCents(fare: number): number {
  return Math.round(fare * 100);
}
