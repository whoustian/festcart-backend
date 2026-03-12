import { Router, type Response, type NextFunction } from "express";
import { z } from "zod";
import { authenticate, authorize } from "../../middleware/auth";
import { validate, validateQuery } from "../../middleware/validate";
import type { AuthRequest } from "../../types";
import type { RideStatus, UserRole } from "@prisma/client";
import * as adminService from "./admin.service";

const router = Router();

const listQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  status: z.enum(["REQUESTED", "ACCEPTED", "EN_ROUTE", "ARRIVED", "IN_PROGRESS", "COMPLETED", "CANCELLED"]).optional(),
  role: z.enum(["RIDER", "DRIVER", "ADMIN"]).optional(),
});

const createVenueSchema = z.object({
  name: z.string().min(1).max(200),
  centerLat: z.number().min(-90).max(90),
  centerLng: z.number().min(-180).max(180),
  radiusKm: z.number().positive().max(50),
});

router.get(
  "/stats",
  authenticate,
  authorize("ADMIN"),
  async (_req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const stats = await adminService.getStats();
      res.json(stats);
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  "/rides",
  authenticate,
  authorize("ADMIN"),
  validateQuery(listQuerySchema),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await adminService.getAllRides({
        page: req.query.page ? Number(req.query.page) : undefined,
        limit: req.query.limit ? Number(req.query.limit) : undefined,
        status: req.query.status as RideStatus | undefined,
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

router.get(
  "/users",
  authenticate,
  authorize("ADMIN"),
  validateQuery(listQuerySchema),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const result = await adminService.getAllUsers({
        page: req.query.page ? Number(req.query.page) : undefined,
        limit: req.query.limit ? Number(req.query.limit) : undefined,
        role: req.query.role as UserRole | undefined,
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  "/venues",
  authenticate,
  authorize("ADMIN"),
  validate(createVenueSchema),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const venue = await adminService.createOrUpdateVenue(req.body);
      res.status(201).json(venue);
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  "/drivers/:id/verify",
  authenticate,
  authorize("ADMIN"),
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const profile = await adminService.verifyDriver(req.params.id);
      res.json(profile);
    } catch (err) {
      next(err);
    }
  },
);

export default router;
