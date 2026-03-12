import { Router, type Response, type NextFunction } from "express";
import { authenticate, authorize } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { locationSchema, onboardSchema } from "./drivers.schema";
import type { AuthRequest } from "../../types";
import * as driversService from "./drivers.service";

const router = Router();

router.get("/online", async (_req, res: Response, next: NextFunction) => {
  try {
    const drivers = await driversService.getOnlineDrivers();
    res.json({ data: drivers });
  } catch (err) {
    next(err);
  }
});

router.get(
  "/:id/profile",
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const profile = await driversService.getDriverProfile(req.params.id);
      res.json(profile);
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  "/onboard",
  authenticate,
  authorize("DRIVER"),
  validate(onboardSchema),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await driversService.onboardStripeConnect(req.user!.userId, req.body);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  "/toggle-online",
  authenticate,
  authorize("DRIVER"),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await driversService.toggleOnline(req.user!.userId);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  "/location",
  authenticate,
  authorize("DRIVER"),
  validate(locationSchema),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await driversService.updateLocation(req.user!.userId, req.body);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  "/earnings",
  authenticate,
  authorize("DRIVER"),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await driversService.getEarnings(req.user!.userId);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

export default router;
