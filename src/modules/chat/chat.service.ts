import { prisma } from "../../lib/prisma";
import { AppError } from "../../middleware/errorHandler";

export async function getMessages(rideId: string, userId: string) {
  const ride = await prisma.ride.findUnique({
    where: { id: rideId },
    select: { riderId: true, driverId: true },
  });

  if (!ride) throw new AppError(404, "NOT_FOUND", "Ride not found");
  if (ride.riderId !== userId && ride.driverId !== userId) {
    throw new AppError(403, "FORBIDDEN", "Not a participant of this ride");
  }

  const messages = await prisma.chatMessage.findMany({
    where: { rideId },
    include: {
      sender: { select: { id: true, name: true, avatarUrl: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  return messages;
}

export async function sendMessage(rideId: string, senderId: string, text: string) {
  const ride = await prisma.ride.findUnique({
    where: { id: rideId },
    select: { riderId: true, driverId: true, status: true },
  });

  if (!ride) throw new AppError(404, "NOT_FOUND", "Ride not found");
  if (ride.riderId !== senderId && ride.driverId !== senderId) {
    throw new AppError(403, "FORBIDDEN", "Not a participant of this ride");
  }
  if (ride.status === "COMPLETED" || ride.status === "CANCELLED") {
    throw new AppError(400, "RIDE_ENDED", "Cannot send messages on a completed or cancelled ride");
  }

  const sanitizedText = text.replace(/<[^>]*>/g, "").trim();
  if (!sanitizedText) {
    throw new AppError(400, "EMPTY_MESSAGE", "Message cannot be empty");
  }

  const message = await prisma.chatMessage.create({
    data: {
      rideId,
      senderId,
      text: sanitizedText,
    },
    include: {
      sender: { select: { id: true, name: true, avatarUrl: true } },
    },
  });

  return message;
}
