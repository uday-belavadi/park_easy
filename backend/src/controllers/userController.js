import { z } from "zod";
import { query } from "../config/db.js";

const slotQuerySchema = z.object({
  vehicle: z.string().default("car"),
  duration: z.enum(["Hourly", "Daily", "Monthly"]).default("Hourly"),
  city: z.string().optional(),
  evOnly: z
    .union([z.boolean(), z.string().transform((value) => value === "true")])
    .optional()
    .default(false),
});

const createBookingSchema = z.object({
  lotId: z.string().uuid(),
  vehicleType: z.string().default("car"),
  startTime: z.string().datetime(),
  endTime: z.string().datetime(),
  amount: z.number().optional(),
});

export const listSlots = async (req, res, next) => {
  try {
    const filters = slotQuerySchema.parse(req.query);
    const { rows } = await query(
      `
      SELECT
        pl.id,
        pl.name,
        pl.address,
        pl.city,
        pl.latitude,
        pl.longitude,
        pl.has_ev AS "hasEv",
        pl.total_capacity AS "totalCapacity",
        pl.capacity_breakdown AS "capacityBreakdown",
        COALESCE(pl.images, '{}') AS images,
        COALESCE(json_agg(DISTINCT a.label) FILTER (WHERE a.label IS NOT NULL), '[]') AS amenities,
        jsonb_build_object(
          'hourly', sp.hourly,
          'daily', sp.daily,
          'monthly', sp.monthly
        ) AS pricing,
        COUNT(s.*) FILTER (WHERE s.is_available) AS "availableSlots"
      FROM parking_lots pl
      LEFT JOIN parking_lot_amenities pla ON pla.lot_id = pl.id
      LEFT JOIN amenities a ON a.id = pla.amenity_id
      LEFT JOIN slot_pricing sp ON sp.lot_id = pl.id AND sp.vehicle_type = $1
      LEFT JOIN parking_slots s ON s.lot_id = pl.id AND s.vehicle_type = $1
      WHERE ($2::boolean IS FALSE OR pl.has_ev = TRUE)
        AND ($3::text IS NULL OR pl.city = $3)
      GROUP BY pl.id, sp.hourly, sp.daily, sp.monthly
      ORDER BY (CASE WHEN pl.has_ev THEN 0 ELSE 1 END), "availableSlots" DESC
      `,
      [filters.vehicle, filters.evOnly, filters.city || null]
    );
    return res.json({ slots: rows });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res
        .status(400)
        .json({ message: "Invalid filters", issues: error.issues });
    }
    return next(error);
  }
};

export const getSlotDetails = async (req, res, next) => {
  try {
    const { id } = req.params;
    // Default to 'car' for pricing display, similar to listSlots default
    const vehicleType = "car";

    const { rows } = await query(
      `
      SELECT
        pl.id,
        pl.name,
        pl.address,
        pl.city,
        pl.latitude,
        pl.longitude,
        pl.has_ev AS "hasEv",
        pl.total_capacity AS "totalCapacity",
        pl.capacity_breakdown AS "capacityBreakdown",
        COALESCE(pl.images, '{}') AS images,
        COALESCE(json_agg(DISTINCT a.label) FILTER (WHERE a.label IS NOT NULL), '[]') AS amenities,
        jsonb_build_object(
          'hourly', sp.hourly,
          'daily', sp.daily,
          'monthly', sp.monthly
        ) AS pricing,
        COUNT(s.*) FILTER (WHERE s.is_available) AS "availableSlots"
      FROM parking_lots pl
      LEFT JOIN parking_lot_amenities pla ON pla.lot_id = pl.id
      LEFT JOIN amenities a ON a.id = pla.amenity_id
      LEFT JOIN slot_pricing sp ON sp.lot_id = pl.id AND sp.vehicle_type = $2
      LEFT JOIN parking_slots s ON s.lot_id = pl.id AND s.vehicle_type = $2
      WHERE pl.id = $1
      GROUP BY pl.id, sp.hourly, sp.daily, sp.monthly
      `,
      [id, vehicleType]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: "Parking slot not found" });
    }

    return res.json({ slot: rows[0] });
  } catch (error) {
    return next(error);
  }
};

export const createBooking = async (req, res, next) => {
  try {
    const payload = createBookingSchema.parse(req.body);

    if (new Date(payload.startTime) >= new Date(payload.endTime)) {
      return res.status(400).json({ message: "End time must be after start time" });
    }

    // Find an available slot in the lot for the given vehicle type and time range
    const availableSlot = await query(
      `
      SELECT id FROM parking_slots s
      WHERE lot_id = $1 AND vehicle_type = $2
      AND NOT EXISTS (
        SELECT 1 FROM bookings b
        WHERE b.slot_id = s.id
        AND tstzrange(b.start_time, b.end_time, '[)') && tstzrange($3, $4, '[)')
        AND b.status IN ('pending', 'confirmed')
      )
      LIMIT 1
      `,
      [
        payload.lotId,
        payload.vehicleType,
        payload.startTime,
        payload.endTime,
      ]
    );

    if (!availableSlot.rowCount) {
      return res.status(409).json({ message: "No slots available for the selected time" });
    }

    const slotId = availableSlot.rows[0].id;

    const { rows } = await query(
      `
      INSERT INTO bookings (slot_id, user_id, start_time, end_time, amount_paid, status)
      VALUES ($1, $2, $3, $4, $5, 'confirmed')
      RETURNING *
      `,
      [
        slotId,
        req.user.id,
        payload.startTime,
        payload.endTime,
        payload.amount ?? null,
      ]
    );

    return res.status(201).json({ booking: rows[0] });
  } catch (error) {
    if (error.code === '23503') {
      return res.status(401).json({ message: "User session invalid. Please log in again." });
    }
    if (error instanceof z.ZodError) {
      return res
        .status(400)
        .json({ message: "Invalid payload", issues: error.issues });
    }
    return next(error);
  }
};

export const listBookings = async (req, res) => {
  try {
    const result = await query(
      `
      SELECT 
        b.id, 
        b.start_time, 
        b.end_time, 
        b.amount_paid, 
        b.status,
        b.created_at,
        pl.name as lot_name,
        pl.address,
        ps.vehicle_type,
        ps.is_ev
      FROM bookings b
      JOIN parking_slots ps ON b.slot_id = ps.id
      JOIN parking_lots pl ON ps.lot_id = pl.id
      WHERE b.user_id = $1
      ORDER BY b.created_at DESC
    `,
      [req.user.id]
    );

    return res.json({ bookings: result.rows });
  } catch (error) {
    console.error("List bookings error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const addFavorite = async (req, res) => {
  try {
    const { lotId } = req.body;
    if (!lotId) {
      return res.status(400).json({ message: "Lot ID is required" });
    }

    await query(
      `INSERT INTO favorites (user_id, lot_id) VALUES ($1, $2) ON CONFLICT (user_id, lot_id) DO NOTHING`,
      [req.user.id, lotId]
    );

    return res.status(201).json({ message: "Added to favorites" });
  } catch (error) {
    console.error("Add favorite error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const removeFavorite = async (req, res) => {
  try {
    const { lotId } = req.params;

    await query(
      `DELETE FROM favorites WHERE user_id = $1 AND lot_id = $2`,
      [req.user.id, lotId]
    );

    return res.json({ message: "Removed from favorites" });
  } catch (error) {
    console.error("Remove favorite error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const listFavorites = async (req, res) => {
  try {
    // We need to fetch parking lot details for the favorites
    // We'll reuse the logic for fetching slots/lots but simplified for lots
    // Since we don't have a direct 'get lot details' endpoint that returns pricing/amenities in a simple way,
    // we will join tables.

    const result = await query(
      `
      SELECT 
        pl.id, 
        pl.name, 
        pl.address, 
        pl.has_ev,
        pl.latitude,
        pl.longitude,
        (
            SELECT json_agg(label)
            FROM parking_lot_amenities pla
            JOIN amenities a ON pla.amenity_id = a.id
            WHERE pla.lot_id = pl.id
        ) as amenities,
        (
            SELECT json_object_agg(vehicle_type, hourly)
            FROM slot_pricing sp
            WHERE sp.lot_id = pl.id
        ) as pricing,
        (
            SELECT COUNT(*)
            FROM parking_slots ps
            WHERE ps.lot_id = pl.id AND ps.is_available = TRUE
        ) as available_slots
      FROM favorites f
      JOIN parking_lots pl ON f.lot_id = pl.id
      WHERE f.user_id = $1
      ORDER BY f.created_at DESC
      `,
      [req.user.id]
    );

    // Transform the result to match the frontend expectation (camelCase)
    const favorites = result.rows.map(row => ({
      id: row.id,
      name: row.name,
      address: row.address,
      hasEv: row.has_ev,
      amenities: row.amenities || [],
      pricing: row.pricing || {},
      availableSlots: parseInt(row.available_slots || 0),
      latitude: row.latitude,
      longitude: row.longitude
    }));

    return res.json({ favorites });
  } catch (error) {
    console.error("List favorites error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const listNotifications = async (req, res) => {
  try {
    const result = await query(
      `SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC`,
      [req.user.id]
    );
    return res.json({ notifications: result.rows });
  } catch (error) {
    console.error("List notifications error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const markNotificationRead = async (req, res) => {
  try {
    const { id } = req.params;
    await query(
      `UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2`,
      [id, req.user.id]
    );
    return res.json({ message: "Marked as read" });
  } catch (error) {
    console.error("Mark notification read error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const markAllNotificationsRead = async (req, res) => {
  try {
    await query(
      `UPDATE notifications SET is_read = TRUE WHERE user_id = $1`,
      [req.user.id]
    );
    return res.json({ message: "Marked all as read" });
  } catch (error) {
    console.error("Mark all notifications read error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const deleteNotification = async (req, res) => {
  try {
    const { id } = req.params;
    await query(
      `DELETE FROM notifications WHERE id = $1 AND user_id = $2`,
      [id, req.user.id]
    );
    return res.json({ message: "Notification deleted" });
  } catch (error) {
    console.error("Delete notification error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const clearAllNotifications = async (req, res) => {
  try {
    await query(
      `DELETE FROM notifications WHERE user_id = $1`,
      [req.user.id]
    );
    return res.json({ message: "All notifications cleared" });
  } catch (error) {
    console.error("Clear all notifications error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const addReview = async (req, res) => {
  try {
    const { lotId, rating, comment } = req.body;
    if (!lotId || !rating) {
      return res.status(400).json({ message: "Lot ID and rating are required" });
    }
    await query(
      `INSERT INTO reviews (user_id, lot_id, rating, comment) VALUES ($1, $2, $3, $4)`,
      [req.user.id, lotId, rating, comment]
    );
    return res.status(201).json({ message: "Review added successfully" });
  } catch (error) {
    console.error("Add review error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const getReviews = async (req, res) => {
  try {
    const { id } = req.params;
    const { rows } = await query(
      `SELECT r.*, u.full_name FROM reviews r JOIN users u ON r.user_id = u.id WHERE r.lot_id = $1 ORDER BY r.created_at DESC`,
      [id]
    );
    return res.json({ reviews: rows });
  } catch (error) {
    console.error("Get reviews error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};
