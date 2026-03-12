import { z } from "zod";

export const locationSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const onboardSchema = z.object({
  refreshUrl: z.string().url(),
  returnUrl: z.string().url(),
});

export type LocationInput = z.infer<typeof locationSchema>;
export type OnboardInput = z.infer<typeof onboardSchema>;
