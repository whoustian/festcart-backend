import { EARTH_RADIUS_KM } from "../config/constants";
import type { Coordinates } from "../types";

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

export function haversineDistance(a: Coordinates, b: Coordinates): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);

  const sinHalfLat = Math.sin(dLat / 2);
  const sinHalfLng = Math.sin(dLng / 2);

  const h =
    sinHalfLat * sinHalfLat +
    Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * sinHalfLng * sinHalfLng;

  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

export function isWithinGeofence(
  point: Coordinates,
  center: Coordinates,
  radiusKm: number,
): boolean {
  return haversineDistance(point, center) <= radiusKm;
}

export function estimateTimeMinutes(distanceKm: number): number {
  // Average golf cart speed ~20 km/h in festival grounds
  const avgSpeedKmH = 20;
  const minutes = (distanceKm / avgSpeedKmH) * 60;
  return Math.max(1, Math.round(minutes));
}
