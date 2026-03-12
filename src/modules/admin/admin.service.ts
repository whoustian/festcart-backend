import { prisma } from "../../lib/prisma";
import { AppError } from "../../middleware/errorHandler";
import { DEFAULT_PAGE, DEFAULT_LIMIT } from "../../config/constants";
import type { UserRole, RideStatus } from "@prisma/client";

export async function getStats() {
  const [
    totalUsers,
    totalDrivers,
    totalRiders,
    totalRides,
    completedRides,
    activeRides,
    onlineDrivers,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { role: "DRIVER" } }),
    prisma.user.count({ where: { role: "RIDER" } }),
    prisma.ride.count(),
    prisma.ride.count({ where: { status: "COMPLETED" } }),
    prisma.ride.count({
      where: { status: { in: ["REQUESTED", "ACCEPTED", "EN_ROUTE", "ARRIVED", "IN_PROGRESS"] } },
    }),
    prisma.driverProfile.count({ where: { isOnline: true } }),
  ]);

  const revenueResult = await prisma.ride.aggregate({
    where: { status: "COMPLETED" },
    _sum: { commission: true, fare: true },
  });

  return {
    totalUsers,
    totalDrivers,
    totalRiders,
    totalRides,
    completedRides,
    activeRides,
    onlineDrivers,
    totalRevenue: revenueResult._sum.fare ?? 0,
    totalCommission: revenueResult._sum.commission ?? 0,
  };
}

export async function getAllRides(params: {
  page?: number;
  limit?: number;
  status?: RideStatus;
}) {
  const page = params.page ?? DEFAULT_PAGE;
  const limit = params.limit ?? DEFAULT_LIMIT;
  const where = params.status ? { status: params.status } : {};

  const [rides, total] = await Promise.all([
    prisma.ride.findMany({
      where,
      include: {
        rider: { select: { id: true, name: true, email: true } },
        driver: { select: { id: true, name: true, email: true } },
        payment: { select: { status: true, amount: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.ride.count({ where }),
  ]);

  return {
    data: rides,
    meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
  };
}

export async function getAllUsers(params: {
  page?: number;
  limit?: number;
  role?: UserRole;
}) {
  const page = params.page ?? DEFAULT_PAGE;
  const limit = params.limit ?? DEFAULT_LIMIT;
  const where = params.role ? { role: params.role } : {};

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        phone: true,
        emailVerified: true,
        createdAt: true,
        driverProfile: {
          select: { verified: true, isOnline: true, totalRides: true, rating: true },
        },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.user.count({ where }),
  ]);

  return {
    data: users,
    meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
  };
}

export async function createOrUpdateVenue(data: {
  name: string;
  centerLat: number;
  centerLng: number;
  radiusKm: number;
}) {
  // Deactivate all current venues
  await prisma.venue.updateMany({
    where: { isActive: true },
    data: { isActive: false },
  });

  const venue = await prisma.venue.create({
    data: {
      name: data.name.replace(/<[^>]*>/g, "").trim(),
      centerLat: data.centerLat,
      centerLng: data.centerLng,
      radiusKm: data.radiusKm,
      isActive: true,
    },
  });

  return venue;
}

export async function verifyDriver(driverId: string) {
  const profile = await prisma.driverProfile.findFirst({
    where: { userId: driverId },
  });

  if (!profile) {
    throw new AppError(404, "NOT_FOUND", "Driver profile not found");
  }

  const updated = await prisma.driverProfile.update({
    where: { id: profile.id },
    data: { verified: true },
  });

  return updated;
}
