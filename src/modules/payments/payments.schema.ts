import { z } from "zod";

export const setupIntentSchema = z.object({}).optional();

export const deleteMethodSchema = z.object({
  id: z.string().min(1),
});
