-- Enable UUID helper (ignore if already enabled)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS users (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    role TEXT NOT NULL CHECK (role IN ('user', 'admin')),
    full_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT,
    password_hash TEXT NOT NULL,
    is_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS parking_lots (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    admin_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    address TEXT NOT NULL,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    has_ev BOOLEAN DEFAULT FALSE,
    total_capacity INTEGER DEFAULT 0,
    capacity_breakdown JSONB DEFAULT '{}'::jsonb,
    city TEXT,
    images TEXT[] DEFAULT '{}',
    documents JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS amenities (
    id SERIAL PRIMARY KEY,
    label TEXT UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS parking_lot_amenities (
    lot_id UUID REFERENCES parking_lots(id) ON DELETE CASCADE,
    amenity_id INTEGER REFERENCES amenities(id) ON DELETE CASCADE,
    PRIMARY KEY (lot_id, amenity_id)
);

CREATE TABLE IF NOT EXISTS slot_pricing (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    lot_id UUID REFERENCES parking_lots(id) ON DELETE CASCADE,
    vehicle_type TEXT NOT NULL,
    hourly NUMERIC(10,2),
    daily NUMERIC(10,2),
    monthly NUMERIC(10,2),
    UNIQUE (lot_id, vehicle_type)
);

CREATE TABLE IF NOT EXISTS parking_slots (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    lot_id UUID REFERENCES parking_lots(id) ON DELETE CASCADE,
    label TEXT NOT NULL,
    is_ev BOOLEAN DEFAULT FALSE,
    vehicle_type TEXT NOT NULL,
    is_available BOOLEAN DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS bookings (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    slot_id UUID REFERENCES parking_slots(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,
    amount_paid NUMERIC(10,2),
    status TEXT DEFAULT 'confirmed',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Seed common amenities
INSERT INTO amenities (label) VALUES
  ('Security guard'),
  ('CCTV'),
  ('Shadow/Canopy'),
  ('Valet'),
  ('EV Fast Charger')
ON CONFLICT (label) DO NOTHING;

