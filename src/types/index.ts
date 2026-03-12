import type { Request } from "express";
import type { UserRole } from "@prisma/client";

export interface JwtPayload {
  userId: string;
  role: UserRole;
}

export interface AuthRequest extends Request {
  user?: JwtPayload;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface ApiError {
  error: {
    code: string;
    message: string;
  };
}

export interface FareEstimate {
  fare: number;
  distance: number;
  estimatedTime: number;
  surgeMultiplier: number;
}

export interface Coordinates {
  lat: number;
  lng: number;
}
