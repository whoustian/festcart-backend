import { Router, type Request, type Response, type NextFunction } from "express";
import { authenticate, authorize } from "../../middleware/auth";
import type { AuthRequest } from "../../types";
import * as paymentsService from "./payments.service";

const router = Router();

router.post(
  "/setup-intent",
  authenticate,
  authorize("RIDER"),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await paymentsService.getSetupIntent(req.user!.userId);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  "/methods",
  authenticate,
  authorize("RIDER"),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const methods = await paymentsService.getPaymentMethods(req.user!.userId);
      res.json({ data: methods });
    } catch (err) {
      next(err);
    }
  },
);

router.delete(
  "/methods/:id",
  authenticate,
  authorize("RIDER"),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      await paymentsService.removePaymentMethod(req.user!.userId, req.params.id);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  },
);

// Webhook — NO auth middleware, raw body needed
router.post(
  "/webhook",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const signature = req.headers["stripe-signature"];
      if (!signature || typeof signature !== "string") {
        res.status(400).json({ error: { code: "MISSING_SIGNATURE", message: "Missing Stripe signature" } });
        return;
      }
      await paymentsService.handleWebhook(req.body as Buffer, signature);
      res.json({ received: true });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
