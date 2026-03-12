import { Router, type Response, type NextFunction } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import type { AuthRequest } from "../../types";
import * as chatService from "./chat.service";

const router = Router();

const sendMessageSchema = z.object({
  text: z.string().min(1).max(1000),
});

router.get(
  "/:rideId",
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const messages = await chatService.getMessages(req.params.rideId, req.user!.userId);
      res.json({ data: messages });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  "/:rideId",
  authenticate,
  validate(sendMessageSchema),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const message = await chatService.sendMessage(
        req.params.rideId,
        req.user!.userId,
        req.body.text,
      );
      res.status(201).json(message);
    } catch (err) {
      next(err);
    }
  },
);

export default router;
