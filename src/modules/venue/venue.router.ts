import { Router, type Request, type Response, type NextFunction } from "express";
import * as venueService from "./venue.service";

const router = Router();

router.get("/", async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const venue = await venueService.getActiveVenue();
    res.json(venue);
  } catch (err) {
    next(err);
  }
});

router.get("/pois", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const type = typeof req.query.type === "string" ? req.query.type : undefined;
    const pois = await venueService.getPOIs(type);
    res.json({ data: pois });
  } catch (err) {
    next(err);
  }
});

export default router;
