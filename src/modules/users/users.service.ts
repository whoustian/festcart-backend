import { prisma } from "../../lib/prisma";
import { AppError } from "../../middleware/errorHandler";

export async function getProfile(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      phone: true,
      emailVerified: true,
      avatarUrl: true,
      createdAt: true,
      driverProfile: true,
    },
  });

  if (!user) {
    throw new AppError(404, "NOT_FOUND", "User not found");
  }

  return user;
}

export async function updateProfile(
  userId: string,
  data: { name?: string; phone?: string; avatarUrl?: string },
) {
  const sanitized: Record<string, string> = {};
  if (data.name !== undefined) sanitized.name = data.name.replace(/<[^>]*>/g, "").trim();
  if (data.phone !== undefined) sanitized.phone = data.phone.replace(/<[^>]*>/g, "").trim();
  if (data.avatarUrl !== undefined) sanitized.avatarUrl = data.avatarUrl;

  const user = await prisma.user.update({
    where: { id: userId },
    data: sanitized,
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      phone: true,
      avatarUrl: true,
    },
  });

  return user;
}
