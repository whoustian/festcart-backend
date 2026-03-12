import { Router, type Response, type NextFunction } from "express";
import { authenticate, authorize } from "../../middleware/auth";
import { validate, validateQuery } from "../../middleware/validate";
import {
  estimateSchema,
  requestRideSchema,
  updateStatusSchema,
  cancelSchema,
  rateSchema,
  tipSchema,
  historyQuerySchema,
} from "./rides.schema";
import type { AuthRequest } from "../../types";
import * as ridesService from "./rides.service";

const router = Router();

router.post(
  "/estimate",
  authenticate,
  validate(estimateSchema),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await ridesService.estimate(req.body);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  "/request",
  authenticate,
  authorize("RIDER"),
  validate(requestRideSchema),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await ridesService.requestRide(req.user!.userId, req.body);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  "/:id/accept",
  authenticate,
  authorize("DRIVER"),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await ridesService.acceptRide(req.params.id, req.user!.userId);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  "/:id/status",
  authenticate,
  authorize("DRIVER"),
  validate(updateStatusSchema),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await ridesService.updateStatus(req.params.id, req.user!.userId, req.body.status);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  "/:id/complete",
  authenticate,
  authorize("DRIVER"),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await ridesService.completeRide(req.params.id, req.user!.userId);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  "/:id/cancel",
  authenticate,
  validate(cancelSchema),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await ridesService.cancelRide(req.params.id, req.user!.userId, req.body);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  "/:id/rate",
  authenticate,
  validate(rateSchema),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await ridesService.rateRide(req.params.id, req.user!.userId, req.body);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  "/:id/tip",
  authenticate,
  authorize("RIDER"),
  validate(tipSchema),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await ridesService.addTip(req.params.id, req.user!.userId, req.body);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  "/active",
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const ride = await ridesService.getActiveRide(req.user!.userId, req.user!.role);
      res.json(ride);
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  "/history",
  authenticate,
  validateQuery(historyQuerySchema),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const page = Number(req.query.page) || 1;
      const limit = Number(req.query.limit) || 20;
      const result = await ridesService.getRideHistory(req.user!.userId, req.user!.role, page, limit);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  "/:id",
  authenticate,
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const ride = await ridesService.getRideById(req.params.id, req.user!.userId);
      res.json(ride);
    } catch (err) {
      next(err);
    }
  },
);

export default router;
