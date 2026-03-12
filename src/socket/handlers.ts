import type { Server, Socket } from "socket.io";
import { verifyAccessToken } from "../lib/jwt";
import { prisma } from "../lib/prisma";
import type { JwtPayload } from "../types";

interface AuthenticatedSocket extends Socket {
  data: {
    user?: JwtPayload;
  };
}

export function setupSocketHandlers(io: Server): void {
  // Authentication middleware
  io.use((socket: AuthenticatedSocket, next) => {
    const token = socket.handshake.auth.token as string | undefined;
    if (!token) {
      return next(new Error("Authentication required"));
    }

    try {
      const payload = verifyAccessToken(token);
      socket.data.user = payload;
      next();
    } catch {
      next(new Error("Invalid token"));
    }
  });

  io.on("connection", (socket: AuthenticatedSocket) => {
    const user = socket.data.user;
    if (!user) return;

    console.log(`Socket connected: ${user.userId} (${user.role})`);

    // Join user's personal room
    socket.join(`user:${user.userId}`);

    // Driver location updates
    socket.on("driver:update_location", async (data: { lat: number; lng: number }) => {
      if (user.role !== "DRIVER") return;

      await prisma.driverProfile.update({
        where: { userId: user.userId },
        data: { currentLat: data.lat, currentLng: data.lng },
      });

      // Find active ride and broadcast to rider
      const activeRide = await prisma.ride.findFirst({
        where: {
          driverId: user.userId,
          status: { in: ["ACCEPTED", "EN_ROUTE", "ARRIVED", "IN_PROGRESS"] },
        },
      });

      if (activeRide) {
        io.to(`ride:${activeRide.id}`).emit("driver:location", {
          driverId: user.userId,
          lat: data.lat,
          lng: data.lng,
        });
      }

      // Broadcast to all for map display
      io.emit("drivers:positions", {
        driverId: user.userId,
        lat: data.lat,
        lng: data.lng,
      });
    });

    // Driver go online/offline
    socket.on("driver:go_online", async () => {
      if (user.role !== "DRIVER") return;
      await prisma.driverProfile.update({
        where: { userId: user.userId },
        data: { isOnline: true },
      });
    });

    socket.on("driver:go_offline", async () => {
      if (user.role !== "DRIVER") return;
      await prisma.driverProfile.update({
        where: { userId: user.userId },
        data: { isOnline: false },
      });
    });

    // Chat messages
    socket.on("chat:send", async (data: { rideId: string; text: string }) => {
      const sanitizedText = data.text.replace(/<[^>]*>/g, "").trim();
      if (!sanitizedText) return;

      const ride = await prisma.ride.findUnique({
        where: { id: data.rideId },
        select: { riderId: true, driverId: true, status: true },
      });

      if (!ride) return;
      if (ride.riderId !== user.userId && ride.driverId !== user.userId) return;
      if (ride.status === "COMPLETED" || ride.status === "CANCELLED") return;

      const message = await prisma.chatMessage.create({
        data: {
          rideId: data.rideId,
          senderId: user.userId,
          text: sanitizedText,
        },
        include: {
          sender: { select: { id: true, name: true, avatarUrl: true } },
        },
      });

      io.to(`ride:${data.rideId}`).emit("chat:message", message);
    });

    // Join ride room
    socket.on("ride:join", (rideId: string) => {
      socket.join(`ride:${rideId}`);
    });

    socket.on("ride:leave", (rideId: string) => {
      socket.leave(`ride:${rideId}`);
    });

    socket.on("disconnect", () => {
      console.log(`Socket disconnected: ${user.userId}`);
    });
  });
}

// Helper to emit ride events from services
export function emitRideEvent(
  io: Server,
  event: string,
  rideId: string,
  data: unknown,
): void {
  io.to(`ride:${rideId}`).emit(event, data);
}

export function emitToUser(
  io: Server,
  userId: string,
  event: string,
  data: unknown,
): void {
  io.to(`user:${userId}`).emit(event, data);
}
