import { z } from "zod";

export const estimateSchema = z.object({
  pickupLat: z.number().min(-90).max(90),
  pickupLng: z.number().min(-180).max(180),
  dropoffLat: z.number().min(-90).max(90),
  dropoffLng: z.number().min(-180).max(180),
});

export const requestRideSchema = z.object({
  pickupLat: z.number().min(-90).max(90),
  pickupLng: z.number().min(-180).max(180),
  pickupName: z.string().min(1).max(200),
  dropoffLat: z.number().min(-90).max(90),
  dropoffLng: z.number().min(-180).max(180),
  dropoffName: z.string().min(1).max(200),
});

export const updateStatusSchema = z.object({
  status: z.enum(["EN_ROUTE", "ARRIVED", "IN_PROGRESS"]),
});

export const cancelSchema = z.object({
  reason: z.string().max(500).optional(),
});

export const rateSchema = z.object({
  score: z.number().int().min(1).max(5),
  comment: z.string().max(500).optional(),
});

export const tipSchema = z.object({
  amount: z.number().positive().max(100),
});

export const historyQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
});

export type EstimateInput = z.infer<typeof estimateSchema>;
export type RequestRideInput = z.infer<typeof requestRideSchema>;
export type UpdateStatusInput = z.infer<typeof updateStatusSchema>;
export type CancelInput = z.infer<typeof cancelSchema>;
export type RateInput = z.infer<typeof rateSchema>;
export type TipInput = z.infer<typeof tipSchema>;
