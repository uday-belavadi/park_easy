import { Router } from "express";
import {
  getAnalytics,
  getParkingLots,
  upsertParkingLot,
  getBookings,
  deleteParkingLot,
} from "../controllers/adminController.js";
import { requireAuth } from "../middleware/auth.js";

import { upload } from "../config/upload.js";

const router = Router();

router.use(requireAuth(["admin"]));

router.get("/parking-lots", getParkingLots);
router.post("/parking-lots", upload.array("images", 5), upsertParkingLot);
router.get("/analytics/overview", getAnalytics);
router.get("/bookings", getBookings);
router.delete("/parking-lots/:id", deleteParkingLot);

export default router;
