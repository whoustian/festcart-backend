import { prisma } from "../lib/prisma";
import { SURGE_THRESHOLD, SURGE_MULTIPLIER } from "../config/constants";

export async function getSurgeMultiplier(): Promise<number> {
  const activeRequests = await prisma.ride.count({
    where: {
      status: "REQUESTED",
      createdAt: { gte: new Date(Date.now() - 10 * 60 * 1000) }, // last 10 min
    },
  });

  if (activeRequests >= SURGE_THRESHOLD) {
    return SURGE_MULTIPLIER;
  }

  return 1.0;
}
