import rateLimit from "express-rate-limit";
import { GENERAL_RATE_LIMIT, AUTH_RATE_LIMIT } from "../config/constants";

export const generalLimiter = rateLimit({
  windowMs: GENERAL_RATE_LIMIT.windowMs,
  max: GENERAL_RATE_LIMIT.max,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: { code: "RATE_LIMITED", message: "Too many requests, please try again later" },
  },
});

export const authLimiter = rateLimit({
  windowMs: AUTH_RATE_LIMIT.windowMs,
  max: AUTH_RATE_LIMIT.max,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: { code: "RATE_LIMITED", message: "Too many auth attempts, please try again later" },
  },
});
