import { prisma } from "../../lib/prisma";
import { AppError } from "../../middleware/errorHandler";
import { createConnectAccount, createAccountLink } from "../../services/stripe";
import type { LocationInput, OnboardInput } from "./drivers.schema";

export async function getOnlineDrivers() {
  const drivers = await prisma.driverProfile.findMany({
    where: { isOnline: true },
    select: {
      id: true,
      userId: true,
      currentLat: true,
      currentLng: true,
      cartModel: true,
      cartCapacity: true,
      rating: true,
      user: { select: { name: true, avatarUrl: true } },
    },
  });

  return drivers;
}

export async function getDriverProfile(driverId: string) {
  const profile = await prisma.driverProfile.findFirst({
    where: { userId: driverId },
    include: {
      user: {
        select: { id: true, name: true, email: true, avatarUrl: true },
      },
    },
  });

  if (!profile) {
    throw new AppError(404, "NOT_FOUND", "Driver profile not found");
  }

  return profile;
}

export async function onboardStripeConnect(userId: string, input: OnboardInput) {
  const profile = await prisma.driverProfile.findUnique({ where: { userId } });
  if (!profile) {
    throw new AppError(404, "NOT_FOUND", "Driver profile not found");
  }

  let accountId = profile.stripeAccountId;

  if (!accountId) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new AppError(404, "NOT_FOUND", "User not found");

    const account = await createConnectAccount(user.email);
    accountId = account.id;

    await prisma.driverProfile.update({
      where: { userId },
      data: { stripeAccountId: accountId },
    });
  }

  const link = await createAccountLink(accountId, input.refreshUrl, input.returnUrl);

  return { url: link.url, accountId };
}

export async function toggleOnline(userId: string) {
  const profile = await prisma.driverProfile.findUnique({ where: { userId } });
  if (!profile) {
    throw new AppError(404, "NOT_FOUND", "Driver profile not found");
  }

  const updated = await prisma.driverProfile.update({
    where: { userId },
    data: { isOnline: !profile.isOnline },
  });

  return { isOnline: updated.isOnline };
}

export async function updateLocation(userId: string, input: LocationInput) {
  const updated = await prisma.driverProfile.update({
    where: { userId },
    data: { currentLat: input.lat, currentLng: input.lng },
  });

  return { lat: updated.currentLat, lng: updated.currentLng };
}

export async function getEarnings(userId: string) {
  const profile = await prisma.driverProfile.findUnique({ where: { userId } });
  if (!profile) {
    throw new AppError(404, "NOT_FOUND", "Driver profile not found");
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const todayRides = await prisma.ride.findMany({
    where: {
      driverId: userId,
      status: "COMPLETED",
      completedAt: { gte: today },
    },
    select: { driverEarnings: true, tipAmount: true },
  });

  const todayEarnings = todayRides.reduce((sum, r) => sum + (r.driverEarnings ?? 0), 0);
  const todayTips = todayRides.reduce((sum, r) => sum + r.tipAmount, 0);

  return {
    totalEarnings: profile.totalEarnings,
    totalRides: profile.totalRides,
    todayEarnings,
    todayTips,
    todayRideCount: todayRides.length,
    rating: profile.rating,
    payoutsEnabled: profile.payoutsEnabled,
  };
}
