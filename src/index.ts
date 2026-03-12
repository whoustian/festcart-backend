import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import cors from "cors";
import helmet from "helmet";
import { env } from "./config/env";
import { generalLimiter } from "./middleware/rateLimiter";
import { errorHandler } from "./middleware/errorHandler";
import { setupSocketHandlers } from "./socket/handlers";

// Routers
import authRouter from "./modules/auth/auth.router";
import usersRouter from "./modules/users/users.router";
import driversRouter from "./modules/drivers/drivers.router";
import ridesRouter from "./modules/rides/rides.router";
import paymentsRouter from "./modules/payments/payments.router";
import chatRouter from "./modules/chat/chat.router";
import venueRouter from "./modules/venue/venue.router";
import adminRouter from "./modules/admin/admin.router";

const app = express();
const httpServer = createServer(app);

// Socket.io
const io = new Server(httpServer, {
  cors: {
    origin: env.CORS_ORIGINS.split(","),
    methods: ["GET", "POST"],
  },
});

setupSocketHandlers(io);

// Make io accessible in request handlers
app.set("io", io);

// Security middleware
app.use(helmet());
app.use(
  cors({
    origin: env.CORS_ORIGINS.split(","),
    credentials: true,
  }),
);

// Stripe webhook needs raw body — register BEFORE json parser
app.use(
  "/api/payments/webhook",
  express.raw({ type: "application/json" }),
);

// Body parsing
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

// Rate limiting
app.use(generalLimiter);

// Health check
app.get("/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Routes
app.use("/api/auth", authRouter);
app.use("/api/users", usersRouter);
app.use("/api/drivers", driversRouter);
app.use("/api/rides", ridesRouter);
app.use("/api/payments", paymentsRouter);
app.use("/api/chat", chatRouter);
app.use("/api/venue", venueRouter);
app.use("/api/admin", adminRouter);

// Error handler (must be last)
app.use(errorHandler);

// Start server
const PORT = env.PORT;
httpServer.listen(PORT, () => {
  console.log(`FestCart backend running on port ${PORT}`);
  console.log(`Environment: ${env.NODE_ENV}`);
});

export { app, httpServer, io };
