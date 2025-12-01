import { z } from "zod";
import pool, { query } from "../config/db.js";

const lotSchema = z.object({
  lotId: z.string().uuid().optional(),
  name: z.string().min(3),
  address: z.string().min(3),
  city: z.string().min(2),
  latitude: z.number().optional().nullable(),
  longitude: z.number().optional().nullable(),
  hasEv: z.boolean().default(false),
  totalCapacity: z.number().int().min(0).default(0),
  capacityBreakdown: z.record(z.string(), z.number().int().min(0)).default({}),
  amenities: z.array(z.string()).default([]),
  images: z.array(z.string()).default([]),
  pricing: z
    .array(
      z.object({
        vehicleType: z.string(),
        hourly: z.number().nonnegative().nullable().optional(),
        daily: z.number().nonnegative().nullable().optional(),
        monthly: z.number().nonnegative().nullable().optional(),
      })
    )
    .default([]),
});

const lotSelect = `
  SELECT
    pl.*,
    pl.capacity_breakdown AS "capacityBreakdown",
    COALESCE(pl.images, '{}') AS images,
    COALESCE(json_agg(DISTINCT a.label) FILTER (WHERE a.label IS NOT NULL), '[]') AS amenities,
    COALESCE(
      json_agg(
        DISTINCT jsonb_build_object(
          'vehicleType', sp.vehicle_type,
          'hourly', sp.hourly,
          'daily', sp.daily,
          'monthly', sp.monthly
        )
      ) FILTER (WHERE sp.id IS NOT NULL),
      '[]'
    ) AS pricing
  FROM parking_lots pl
  LEFT JOIN parking_lot_amenities pla ON pla.lot_id = pl.id
  LEFT JOIN amenities a ON a.id = pla.amenity_id
  LEFT JOIN slot_pricing sp ON sp.lot_id = pl.id
  WHERE pl.admin_id = $1
`;

export const getParkingLots = async (req, res, next) => {
  try {
    const { rows } = await query(
      `
        ${lotSelect}
        GROUP BY pl.id
        ORDER BY pl.created_at DESC
      `,
      [req.user.id]
    );
    return res.json({ lots: rows });
  } catch (error) {
    return next(error);
  }
};

export const upsertParkingLot = async (req, res, next) => {
  try {
    console.log("upsertParkingLot called with body:", JSON.stringify(req.body, null, 2));
    console.log("Files:", req.files);

    // Parse JSON fields that might come as strings from FormData
    if (typeof req.body.pricing === 'string') req.body.pricing = JSON.parse(req.body.pricing);
    if (typeof req.body.amenities === 'string') req.body.amenities = JSON.parse(req.body.amenities);
    if (typeof req.body.capacityBreakdown === 'string') req.body.capacityBreakdown = JSON.parse(req.body.capacityBreakdown);
    if (req.body.hasEv === 'true') req.body.hasEv = true;
    if (req.body.hasEv === 'false') req.body.hasEv = false;
    if (req.body.latitude) req.body.latitude = Number(req.body.latitude);
    if (req.body.longitude) req.body.longitude = Number(req.body.longitude);
    if (req.body.totalCapacity) req.body.totalCapacity = Number(req.body.totalCapacity);

    const payload = lotSchema.parse(req.body);

    // Handle images
    let imagePaths = [];
    if (req.files && req.files.length > 0) {
      imagePaths = req.files.map(file => `/uploads/${file.filename}`);
    }

    // If updating, we might want to keep existing images or replace them.
    // For now, let's assume if new images are uploaded, we append them.
    // Ideally, we should have a way to delete specific images, but let's start with append.

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      let lotId = payload.lotId;

      if (lotId) {
        console.log("Updating existing lot:", lotId);
        const { rowCount } = await client.query(
          `UPDATE parking_lots
           SET name = $1, address = $2, city = $3, latitude = $4, longitude = $5, has_ev = $6, total_capacity = $7, capacity_breakdown = $8,
               images = CASE WHEN $11::text[] IS NOT NULL AND array_length($11::text[], 1) > 0 THEN array_cat(images, $11::text[]) ELSE images END
           WHERE id = $9 AND admin_id = $10`,
          [
            payload.name,
            payload.address,
            payload.city,
            payload.latitude,
            payload.longitude,
            payload.hasEv,
            payload.totalCapacity,
            payload.capacityBreakdown,
            payload.lotId,
            req.user.id,
            imagePaths
          ]
        );
        if (!rowCount) {
          const err = new Error("Parking lot not found");
          err.status = 404;
          throw err;
        }
      } else {
        console.log("Inserting new lot");
        const { rows } = await client.query(
          `INSERT INTO parking_lots
            (admin_id, name, address, city, latitude, longitude, has_ev, total_capacity, capacity_breakdown, images)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
           RETURNING id`,
          [
            req.user.id,
            payload.name,
            payload.address,
            payload.city,
            payload.latitude,
            payload.longitude,
            payload.hasEv,
            payload.totalCapacity,
            payload.capacityBreakdown,
            imagePaths
          ]
        );
        lotId = rows[0].id;
        console.log("New lot created with ID:", lotId);
      }

      if (payload.amenities.length) {
        console.log("Updating amenities");
        await client.query(
          "DELETE FROM parking_lot_amenities WHERE lot_id = $1",
          [lotId]
        );
        for (const label of payload.amenities) {
          const { rows } = await client.query(
            `INSERT INTO amenities (label)
             VALUES ($1)
             ON CONFLICT (label) DO UPDATE SET label = EXCLUDED.label
             RETURNING id`,
            [label]
          );
          await client.query(
            `INSERT INTO parking_lot_amenities (lot_id, amenity_id)
             VALUES ($1, $2)
             ON CONFLICT DO NOTHING`,
            [lotId, rows[0].id]
          );
        }
      }

      if (payload.pricing.length) {
        console.log("Updating pricing");
        for (const price of payload.pricing) {
          await client.query(
            `INSERT INTO slot_pricing (lot_id, vehicle_type, hourly, daily, monthly)
             VALUES ($1, $2, $3, $4, $5)
             ON CONFLICT (lot_id, vehicle_type)
             DO UPDATE SET hourly = EXCLUDED.hourly, daily = EXCLUDED.daily, monthly = EXCLUDED.monthly`,
            [
              lotId,
              price.vehicleType,
              price.hourly ?? null,
              price.daily ?? null,
              price.monthly ?? null,
            ]
          );
        }
      }

      await client.query("COMMIT");
      console.log("Transaction committed");

      const { rows } = await client.query(
        `
          ${lotSelect} AND pl.id = $2
          GROUP BY pl.id
        `,
        [req.user.id, lotId]
      );

      return res.status(payload.lotId ? 200 : 201).json({ lot: rows[0] });
    } catch (error) {
      console.error("Error in transaction:", error);
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error("Error in upsertParkingLot:", error);
    if (error instanceof z.ZodError) {
      return res
        .status(400)
        .json({ message: "Invalid payload", issues: error.issues });
    }
    return next(error);
  }
};

export const getAnalytics = async (req, res, next) => {
  try {
    const { rows } = await query(
      `
      SELECT
        (
          SELECT COUNT(*)
          FROM parking_slots s
          JOIN parking_lots pl ON pl.id = s.lot_id
          WHERE pl.admin_id = $1
        )::int AS "totalSpots",
        (
          SELECT COUNT(*)
          FROM bookings b
          JOIN parking_slots s ON s.id = b.slot_id
          JOIN parking_lots pl ON pl.id = s.lot_id
          WHERE pl.admin_id = $1
            AND b.status = 'confirmed'
            AND DATE(b.start_time) <= CURRENT_DATE
            AND DATE(b.end_time) >= CURRENT_DATE
        )::int AS "activeBookings",
        (
          SELECT COALESCE(SUM(b.amount_paid), 0)
          FROM bookings b
          JOIN parking_slots s ON s.id = b.slot_id
          JOIN parking_lots pl ON pl.id = s.lot_id
          WHERE pl.admin_id = $1
            AND b.status = 'confirmed'
            AND DATE_TRUNC('month', b.created_at) = DATE_TRUNC('month', CURRENT_DATE)
        )::numeric AS "monthlyEarnings",
        (
          SELECT COUNT(*)
          FROM bookings b
          JOIN parking_slots s ON s.id = b.slot_id
          JOIN parking_lots pl ON pl.id = s.lot_id
          WHERE pl.admin_id = $1
            AND b.status = 'pending'
        )::int AS "pendingApprovals"
      `,
      [req.user.id]
    );

    return res.json({
      overview: rows[0],
    });
  } catch (error) {
    return next(error);
  }
};

export const getBookings = async (req, res, next) => {
  try {
    const { rows } = await query(
      `
      SELECT
        b.id,
        pl.name || ' - ' || s.label AS "spotName",
        u.full_name AS "customerName",
        to_char(b.start_time, 'Mon DD, YYYY') AS "date",
        to_char(b.start_time, 'HH12:MI AM') || ' - ' || to_char(b.end_time, 'HH12:MI AM') AS "timeSlot",
        b.amount_paid AS "amount",
        b.status
      FROM bookings b
      JOIN parking_slots s ON s.id = b.slot_id
      JOIN parking_lots pl ON pl.id = s.lot_id
      JOIN users u ON u.id = b.user_id
      WHERE pl.admin_id = $1
      ORDER BY b.created_at DESC
      LIMIT 10
      `,
      [req.user.id]
    );
    return res.json({ bookings: rows });
  } catch (error) {
    return next(error);
  }
};

export const deleteParkingLot = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { rowCount } = await query(
      "DELETE FROM parking_lots WHERE id = $1 AND admin_id = $2",
      [id, req.user.id]
    );

    if (!rowCount) {
      return res.status(404).json({ message: "Parking lot not found or unauthorized" });
    }

    return res.json({ message: "Parking lot deleted successfully" });
  } catch (error) {
    return next(error);
  }
};
