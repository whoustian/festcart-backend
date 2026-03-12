import { prisma } from "../../lib/prisma";
import { hashPassword, comparePassword } from "../../lib/hash";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "../../lib/jwt";
import { createCustomer } from "../../services/stripe";
import { REFRESH_TOKEN_EXPIRY_DAYS } from "../../config/constants";
import { AppError } from "../../middleware/errorHandler";
import type { RegisterInput, LoginInput } from "./auth.schema";

function sanitize(str: string): string {
  return str.replace(/<[^>]*>/g, "").trim();
}

export async function register(input: RegisterInput) {
  const { email, password, name, role, phone } = input;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AppError(409, "EMAIL_EXISTS", "Email already registered");
  }

  const passwordHash = await hashPassword(password);

  // Create Stripe customer for riders
  let stripeCustomerId: string | undefined;
  if (role === "RIDER") {
    stripeCustomerId = await createCustomer(email, sanitize(name));
  }

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      name: sanitize(name),
      role,
      phone: phone ?? "",
      stripeCustomerId,
      driverProfile:
        role === "DRIVER"
          ? {
              create: {
                cartModel: "Standard Golf Cart",
                cartCapacity: 4,
              },
            }
          : undefined,
    },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
    },
  });

  const accessToken = signAccessToken({ userId: user.id, role: user.role });
  const refreshToken = signRefreshToken({ userId: user.id, role: user.role });

  // Store refresh token
  await prisma.refreshToken.create({
    data: {
      token: refreshToken,
      userId: user.id,
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000),
    },
  });

  return { user, accessToken, refreshToken };
}

export async function login(input: LoginInput) {
  const { email, password } = input;

  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      passwordHash: true,
    },
  });

  if (!user) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
  }

  const valid = await comparePassword(password, user.passwordHash);
  if (!valid) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
  }

  const accessToken = signAccessToken({ userId: user.id, role: user.role });
  const refreshToken = signRefreshToken({ userId: user.id, role: user.role });

  await prisma.refreshToken.create({
    data: {
      token: refreshToken,
      userId: user.id,
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000),
    },
  });

  const { passwordHash: _, ...userWithoutPassword } = user;
  return { user: userWithoutPassword, accessToken, refreshToken };
}

export async function refresh(refreshTokenValue: string) {
  let payload;
  try {
    payload = verifyRefreshToken(refreshTokenValue);
  } catch {
    throw new AppError(401, "INVALID_TOKEN", "Invalid or expired refresh token");
  }

  const stored = await prisma.refreshToken.findUnique({
    where: { token: refreshTokenValue },
  });

  if (!stored || stored.expiresAt < new Date()) {
    throw new AppError(401, "INVALID_TOKEN", "Refresh token expired or revoked");
  }

  // Rotate: delete old, create new
  await prisma.refreshToken.delete({ where: { id: stored.id } });

  const newAccessToken = signAccessToken({ userId: payload.userId, role: payload.role });
  const newRefreshToken = signRefreshToken({ userId: payload.userId, role: payload.role });

  await prisma.refreshToken.create({
    data: {
      token: newRefreshToken,
      userId: payload.userId,
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000),
    },
  });

  return { accessToken: newAccessToken, refreshToken: newRefreshToken };
}

export async function logout(refreshTokenValue: string) {
  await prisma.refreshToken.deleteMany({ where: { token: refreshTokenValue } });
}
