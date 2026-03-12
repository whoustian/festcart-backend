import { prisma } from "../../lib/prisma";
import { AppError } from "../../middleware/errorHandler";
import { haversineDistance, isWithinGeofence, estimateTimeMinutes } from "../../services/geofence";
import { calculateFare, calculateCommission, calculateDriverEarnings, fareToCents } from "../../services/fare";
import { getSurgeMultiplier } from "../../services/surge";
import { findNearestDriver } from "../../services/matching";
import {
  createPaymentIntent,
  capturePaymentIntent,
  cancelPaymentIntent,
  createTransfer,
} from "../../services/stripe";
import { DEFAULT_PAGE, DEFAULT_LIMIT } from "../../config/constants";
import type {
  EstimateInput,
  RequestRideInput,
  CancelInput,
  RateInput,
  TipInput,
} from "./rides.schema";
import type { RideStatus } from "@prisma/client";

async function getActiveVenue() {
  const venue = await prisma.venue.findFirst({ where: { isActive: true } });
  if (!venue) {
    throw new AppError(503, "NO_VENUE", "No active venue configured");
  }
  return venue;
}

export async function estimate(input: EstimateInput) {
  const venue = await getActiveVenue();
  const center = { lat: venue.centerLat, lng: venue.centerLng };

  const pickupInside = isWithinGeofence({ lat: input.pickupLat, lng: input.pickupLng }, center, venue.radiusKm);
  const dropoffInside = isWithinGeofence({ lat: input.dropoffLat, lng: input.dropoffLng }, center, venue.radiusKm);

  if (!pickupInside || !dropoffInside) {
    throw new AppError(400, "OUTSIDE_GEOFENCE", "Pickup and dropoff must be within the venue area");
  }

  const distance = haversineDistance(
    { lat: input.pickupLat, lng: input.pickupLng },
    { lat: input.dropoffLat, lng: input.dropoffLng },
  );

  const surgeMultiplier = await getSurgeMultiplier();
  const fare = calculateFare(distance, surgeMultiplier);
  const estimatedTime = estimateTimeMinutes(distance);

  return {
    fare,
    distance: Math.round(distance * 100) / 100,
    estimatedTime,
    surgeMultiplier,
  };
}

export async function requestRide(riderId: string, input: RequestRideInput) {
  // Check for existing active ride
  const activeRide = await prisma.ride.findFirst({
    where: {
      riderId,
      status: { in: ["REQUESTED", "ACCEPTED", "EN_ROUTE", "ARRIVED", "IN_PROGRESS"] },
    },
  });

  if (activeRide) {
    throw new AppError(409, "ACTIVE_RIDE_EXISTS", "You already have an active ride");
  }

  const venue = await getActiveVenue();
  const center = { lat: venue.centerLat, lng: venue.centerLng };

  const pickupInside = isWithinGeofence({ lat: input.pickupLat, lng: input.pickupLng }, center, venue.radiusKm);
  const dropoffInside = isWithinGeofence({ lat: input.dropoffLat, lng: input.dropoffLng }, center, venue.radiusKm);

  if (!pickupInside || !dropoffInside) {
    throw new AppError(400, "OUTSIDE_GEOFENCE", "Pickup and dropoff must be within the venue area");
  }

  const distance = haversineDistance(
    { lat: input.pickupLat, lng: input.pickupLng },
    { lat: input.dropoffLat, lng: input.dropoffLng },
  );

  const surgeMultiplier = await getSurgeMultiplier();
  const fare = calculateFare(distance, surgeMultiplier);
  const estimatedTime = estimateTimeMinutes(distance);

  // Get rider's Stripe customer ID
  const rider = await prisma.user.findUnique({
    where: { id: riderId },
    select: { stripeCustomerId: true },
  });

  if (!rider?.stripeCustomerId) {
    throw new AppError(400, "NO_PAYMENT_METHOD", "No payment method configured");
  }

  // Create Stripe PaymentIntent (authorize only)
  const paymentIntent = await createPaymentIntent({
    amount: fareToCents(fare),
    customerId: rider.stripeCustomerId,
    metadata: { riderId, type: "ride_fare" },
  });

  // Create ride
  const ride = await prisma.ride.create({
    data: {
      riderId,
      pickupLat: input.pickupLat,
      pickupLng: input.pickupLng,
      pickupName: input.pickupName.replace(/<[^>]*>/g, "").trim(),
      dropoffLat: input.dropoffLat,
      dropoffLng: input.dropoffLng,
      dropoffName: input.dropoffName.replace(/<[^>]*>/g, "").trim(),
      fare,
      surgeMultiplier,
      distance: Math.round(distance * 100) / 100,
      estimatedTime,
      payment: {
        create: {
          amount: fareToCents(fare),
          stripePaymentIntentId: paymentIntent.id,
          status: "AUTHORIZED",
        },
      },
    },
    include: { payment: true },
  });

  // Try to match a driver
  const matched = await findNearestDriver({ lat: input.pickupLat, lng: input.pickupLng });

  return {
    ride,
    paymentIntentClientSecret: paymentIntent.client_secret,
    matchedDriverId: matched?.userId ?? null,
  };
}

export async function acceptRide(rideId: string, driverId: string) {
  const ride = await prisma.ride.findUnique({ where: { id: rideId } });

  if (!ride) throw new AppError(404, "NOT_FOUND", "Ride not found");
  if (ride.status !== "REQUESTED") throw new AppError(400, "INVALID_STATUS", "Ride cannot be accepted");

  const updated = await prisma.ride.update({
    where: { id: rideId },
    data: {
      driverId,
      status: "ACCEPTED",
      acceptedAt: new Date(),
    },
    include: {
      rider: { select: { id: true, name: true, phone: true } },
      driver: { select: { id: true, name: true, phone: true, driverProfile: true } },
    },
  });

  return updated;
}

export async function updateStatus(rideId: string, driverId: string, status: RideStatus) {
  const ride = await prisma.ride.findUnique({ where: { id: rideId } });

  if (!ride) throw new AppError(404, "NOT_FOUND", "Ride not found");
  if (ride.driverId !== driverId) throw new AppError(403, "FORBIDDEN", "Not your ride");

  const validTransitions: Record<string, string[]> = {
    ACCEPTED: ["EN_ROUTE"],
    EN_ROUTE: ["ARRIVED"],
    ARRIVED: ["IN_PROGRESS"],
  };

  const allowed = validTransitions[ride.status] ?? [];
  if (!allowed.includes(status)) {
    throw new AppError(400, "INVALID_TRANSITION", `Cannot transition from ${ride.status} to ${status}`);
  }

  const updated = await prisma.ride.update({
    where: { id: rideId },
    data: { status },
  });

  return updated;
}

export async function completeRide(rideId: string, driverId: string) {
  const ride = await prisma.ride.findUnique({
    where: { id: rideId },
    include: { payment: true, driver: { select: { driverProfile: true } } },
  });

  if (!ride) throw new AppError(404, "NOT_FOUND", "Ride not found");
  if (ride.driverId !== driverId) throw new AppError(403, "FORBIDDEN", "Not your ride");
  if (ride.status !== "IN_PROGRESS") throw new AppError(400, "INVALID_STATUS", "Ride must be in progress to complete");

  const commission = calculateCommission(ride.fare);
  const driverEarnings = calculateDriverEarnings(ride.fare);

  // Capture payment
  if (ride.payment?.stripePaymentIntentId) {
    await capturePaymentIntent(ride.payment.stripePaymentIntentId);

    await prisma.payment.update({
      where: { id: ride.payment.id },
      data: {
        status: "CAPTURED",
        commissionAmount: fareToCents(commission),
        driverPayoutAmount: fareToCents(driverEarnings),
      },
    });

    // Transfer to driver's Connect account
    const driverProfile = ride.driver?.driverProfile;
    if (driverProfile?.stripeAccountId && driverProfile.payoutsEnabled) {
      const transfer = await createTransfer({
        amount: fareToCents(driverEarnings),
        destinationAccountId: driverProfile.stripeAccountId,
        metadata: { rideId },
      });

      await prisma.payment.update({
        where: { id: ride.payment.id },
        data: { stripeTransferId: transfer.id },
      });
    }
  }

  // Update ride
  const updated = await prisma.ride.update({
    where: { id: rideId },
    data: {
      status: "COMPLETED",
      completedAt: new Date(),
      commission,
      driverEarnings,
    },
    include: { payment: true },
  });

  // Update driver stats
  await prisma.driverProfile.update({
    where: { userId: driverId },
    data: {
      totalRides: { increment: 1 },
      totalEarnings: { increment: driverEarnings },
    },
  });

  return updated;
}

export async function cancelRide(rideId: string, userId: string, input: CancelInput) {
  const ride = await prisma.ride.findUnique({
    where: { id: rideId },
    include: { payment: true },
  });

  if (!ride) throw new AppError(404, "NOT_FOUND", "Ride not found");
  if (ride.riderId !== userId && ride.driverId !== userId) {
    throw new AppError(403, "FORBIDDEN", "Not a participant of this ride");
  }
  if (ride.status === "COMPLETED" || ride.status === "CANCELLED") {
    throw new AppError(400, "INVALID_STATUS", "Ride is already completed or cancelled");
  }

  const isPrePickup = ["REQUESTED", "ACCEPTED", "EN_ROUTE", "ARRIVED"].includes(ride.status);

  // Handle payment cancellation/refund
  if (ride.payment?.stripePaymentIntentId) {
    if (isPrePickup) {
      // Full cancellation
      await cancelPaymentIntent(ride.payment.stripePaymentIntentId);
      await prisma.payment.update({
        where: { id: ride.payment.id },
        data: { status: "REFUNDED", refundedAmount: ride.payment.amount, refundReason: "Pre-pickup cancellation" },
      });
    } else {
      // Partial charge for in-progress cancellation
      const partialAmount = Math.round(ride.payment.amount * 0.5);
      await capturePaymentIntent(ride.payment.stripePaymentIntentId, partialAmount);
      await prisma.payment.update({
        where: { id: ride.payment.id },
        data: {
          status: "CAPTURED",
          refundedAmount: ride.payment.amount - partialAmount,
          refundReason: "In-progress cancellation - partial charge",
        },
      });
    }
  }

  const updated = await prisma.ride.update({
    where: { id: rideId },
    data: {
      status: "CANCELLED",
      cancelledBy: userId,
      cancelReason: input.reason?.replace(/<[^>]*>/g, "").trim(),
    },
  });

  return updated;
}

export async function rateRide(rideId: string, raterId: string, input: RateInput) {
  const ride = await prisma.ride.findUnique({ where: { id: rideId } });

  if (!ride) throw new AppError(404, "NOT_FOUND", "Ride not found");
  if (ride.status !== "COMPLETED") throw new AppError(400, "INVALID_STATUS", "Can only rate completed rides");
  if (ride.riderId !== raterId && ride.driverId !== raterId) {
    throw new AppError(403, "FORBIDDEN", "Not a participant of this ride");
  }

  const existing = await prisma.rating.findUnique({
    where: { rideId_raterId: { rideId, raterId } },
  });
  if (existing) throw new AppError(409, "ALREADY_RATED", "You already rated this ride");

  const rating = await prisma.rating.create({
    data: {
      rideId,
      raterId,
      score: input.score,
      comment: input.comment?.replace(/<[^>]*>/g, "").trim(),
    },
  });

  // If rider rated driver, update driver's average rating
  if (raterId === ride.riderId && ride.driverId) {
    const ratings = await prisma.rating.findMany({
      where: {
        ride: { driverId: ride.driverId },
        raterId: { not: ride.driverId },
      },
      select: { score: true },
    });
    const avg = ratings.reduce((s, r) => s + r.score, 0) / ratings.length;
    await prisma.driverProfile.update({
      where: { userId: ride.driverId },
      data: { rating: Math.round(avg * 10) / 10 },
    });
  }

  return rating;
}

export async function addTip(rideId: string, riderId: string, input: TipInput) {
  const ride = await prisma.ride.findUnique({
    where: { id: rideId },
    include: { payment: true, driver: { select: { driverProfile: true } } },
  });

  if (!ride) throw new AppError(404, "NOT_FOUND", "Ride not found");
  if (ride.riderId !== riderId) throw new AppError(403, "FORBIDDEN", "Not your ride");
  if (ride.status !== "COMPLETED") throw new AppError(400, "INVALID_STATUS", "Can only tip completed rides");

  const tipCents = fareToCents(input.amount);

  const rider = await prisma.user.findUnique({
    where: { id: riderId },
    select: { stripeCustomerId: true },
  });

  if (!rider?.stripeCustomerId) {
    throw new AppError(400, "NO_PAYMENT_METHOD", "No payment method configured");
  }

  // Create separate PaymentIntent for tip
  const tipPayment = await createPaymentIntent({
    amount: tipCents,
    customerId: rider.stripeCustomerId,
    metadata: { rideId, type: "tip" },
  });

  // Transfer 100% of tip to driver
  const driverProfile = ride.driver?.driverProfile;
  if (driverProfile?.stripeAccountId && driverProfile.payoutsEnabled) {
    await createTransfer({
      amount: tipCents,
      destinationAccountId: driverProfile.stripeAccountId,
      metadata: { rideId, type: "tip" },
    });
  }

  // Update ride and payment
  await prisma.ride.update({
    where: { id: rideId },
    data: { tipAmount: { increment: input.amount } },
  });

  if (ride.payment) {
    await prisma.payment.update({
      where: { id: ride.payment.id },
      data: { tipAmount: { increment: tipCents } },
    });
  }

  // Update driver total earnings
  if (ride.driverId) {
    await prisma.driverProfile.update({
      where: { userId: ride.driverId },
      data: { totalEarnings: { increment: input.amount } },
    });
  }

  return { tipAmount: input.amount, paymentIntentId: tipPayment.id };
}

export async function getActiveRide(userId: string, role: string) {
  const where =
    role === "DRIVER"
      ? { driverId: userId, status: { in: ["ACCEPTED" as const, "EN_ROUTE" as const, "ARRIVED" as const, "IN_PROGRESS" as const] } }
      : { riderId: userId, status: { in: ["REQUESTED" as const, "ACCEPTED" as const, "EN_ROUTE" as const, "ARRIVED" as const, "IN_PROGRESS" as const] } };

  const ride = await prisma.ride.findFirst({
    where,
    include: {
      rider: { select: { id: true, name: true, phone: true, avatarUrl: true } },
      driver: {
        select: {
          id: true,
          name: true,
          phone: true,
          avatarUrl: true,
          driverProfile: {
            select: { cartModel: true, cartCapacity: true, licensePlate: true, rating: true, currentLat: true, currentLng: true },
          },
        },
      },
      payment: { select: { status: true, amount: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return ride;
}

export async function getRideHistory(userId: string, role: string, page: number = DEFAULT_PAGE, limit: number = DEFAULT_LIMIT) {
  const where = role === "DRIVER" ? { driverId: userId } : { riderId: userId };

  const [rides, total] = await Promise.all([
    prisma.ride.findMany({
      where,
      include: {
        rider: { select: { id: true, name: true } },
        driver: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.ride.count({ where }),
  ]);

  return {
    data: rides,
    meta: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function getRideById(rideId: string, userId: string) {
  const ride = await prisma.ride.findUnique({
    where: { id: rideId },
    include: {
      rider: { select: { id: true, name: true, phone: true, avatarUrl: true } },
      driver: {
        select: {
          id: true,
          name: true,
          phone: true,
          avatarUrl: true,
          driverProfile: {
            select: { cartModel: true, licensePlate: true, rating: true },
          },
        },
      },
      payment: true,
      ratings: true,
    },
  });

  if (!ride) throw new AppError(404, "NOT_FOUND", "Ride not found");
  if (ride.riderId !== userId && ride.driverId !== userId) {
    throw new AppError(403, "FORBIDDEN", "Not a participant of this ride");
  }

  return ride;
}
