import { prisma } from "../lib/prisma";
import { haversineDistance } from "./geofence";
import type { Coordinates } from "../types";

interface MatchedDriver {
  userId: string;
  driverProfileId: string;
  distance: number;
}

export async function findNearestDriver(
  pickup: Coordinates,
): Promise<MatchedDriver | null> {
  const onlineDrivers = await prisma.driverProfile.findMany({
    where: {
      isOnline: true,
      verified: true,
      currentLat: { not: null },
      currentLng: { not: null },
    },
    include: {
      user: {
        select: {
          id: true,
          ridesAsDriver: {
            where: { status: { in: ["REQUESTED", "ACCEPTED", "EN_ROUTE", "ARRIVED", "IN_PROGRESS"] } },
          },
        },
      },
    },
  });

  // Filter out drivers currently on an active ride
  const availableDrivers = onlineDrivers.filter(
    (d) => d.user.ridesAsDriver.length === 0,
  );

  if (availableDrivers.length === 0) return null;

  // Sort by distance from pickup
  const withDistance = availableDrivers
    .map((d) => ({
      userId: d.userId,
      driverProfileId: d.id,
      distance: haversineDistance(pickup, {
        lat: d.currentLat!,
        lng: d.currentLng!,
      }),
    }))
    .sort((a, b) => a.distance - b.distance);

  return withDistance[0] ?? null;
}
