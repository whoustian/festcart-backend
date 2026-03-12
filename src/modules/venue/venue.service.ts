import { prisma } from "../../lib/prisma";
import { AppError } from "../../middleware/errorHandler";

export async function getActiveVenue() {
  const venue = await prisma.venue.findFirst({
    where: { isActive: true },
    include: { pois: true },
  });

  if (!venue) {
    throw new AppError(404, "NOT_FOUND", "No active venue found");
  }

  return venue;
}

export async function getPOIs(type?: string) {
  const venue = await prisma.venue.findFirst({
    where: { isActive: true },
    select: { id: true },
  });

  if (!venue) {
    throw new AppError(404, "NOT_FOUND", "No active venue found");
  }

  const where: { venueId: string; type?: string } = { venueId: venue.id };
  if (type) {
    where.type = type;
  }

  const pois = await prisma.venuePOI.findMany({ where });
  return pois;
}
