-- Migration: Add Amenities table with categorized amenities
-- Date: 2026-01-28

-- Create amenities table
CREATE TABLE IF NOT EXISTS amenities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenantid UUID REFERENCES tenants(tenantid),
    category VARCHAR(50) NOT NULL,
    name VARCHAR(100) NOT NULL,
    code VARCHAR(50) NOT NULL UNIQUE,
    description TEXT,
    icon VARCHAR(50),
    displayorder INTEGER DEFAULT 0,
    isactive BOOLEAN DEFAULT TRUE,
    createdat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updatedat TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create hostelamenities junction table
CREATE TABLE IF NOT EXISTS hostelamenities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    hostelid UUID NOT NULL REFERENCES hostels(hostelid) ON DELETE CASCADE,
    amenityid UUID NOT NULL REFERENCES amenities(id) ON DELETE CASCADE,
    isavailable BOOLEAN DEFAULT TRUE,
    notes TEXT,
    createdat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updatedat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(hostelid, amenityid)
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_amenities_category ON amenities(category);
CREATE INDEX IF NOT EXISTS idx_amenities_code ON amenities(code);
CREATE INDEX IF NOT EXISTS idx_amenities_isactive ON amenities(isactive);
CREATE INDEX IF NOT EXISTS idx_hostelamenities_hostelid ON hostelamenities(hostelid);
CREATE INDEX IF NOT EXISTS idx_hostelamenities_amenityid ON hostelamenities(amenityid);

-- Get the default tenant ID
DO $$
DECLARE
    default_tenant_id UUID;
BEGIN
    SELECT tenantid INTO default_tenant_id FROM tenants LIMIT 1;
    
    IF default_tenant_id IS NULL THEN
        RAISE NOTICE 'No tenant found, skipping seed data';
        RETURN;
    END IF;

    -- Seed amenities data
    -- Category: Room
    INSERT INTO amenities (tenantid, category, name, code, icon, displayorder) VALUES
    (default_tenant_id, 'Room', 'Bed', 'ROOM_BED', 'bed', 1),
    (default_tenant_id, 'Room', 'Mattress', 'ROOM_MATTRESS', 'mattress', 2),
    (default_tenant_id, 'Room', 'Study Table', 'ROOM_STUDY_TABLE', 'table', 3),
    (default_tenant_id, 'Room', 'Chair', 'ROOM_CHAIR', 'chair', 4),
    (default_tenant_id, 'Room', 'Cupboard', 'ROOM_CUPBOARD', 'cabinet', 5),
    (default_tenant_id, 'Room', 'Fan', 'ROOM_FAN', 'fan', 6),
    (default_tenant_id, 'Room', 'Light', 'ROOM_LIGHT', 'lightbulb', 7),
    (default_tenant_id, 'Room', 'Power Socket', 'ROOM_POWER_SOCKET', 'plug', 8)
    ON CONFLICT (code) DO NOTHING;

    -- Category: Common
    INSERT INTO amenities (tenantid, category, name, code, icon, displayorder) VALUES
    (default_tenant_id, 'Common', 'TV Room', 'COMMON_TV_ROOM', 'tv', 1),
    (default_tenant_id, 'Common', 'Reading Room', 'COMMON_READING_ROOM', 'book-open', 2),
    (default_tenant_id, 'Common', 'Common Room', 'COMMON_COMMON_ROOM', 'users', 3),
    (default_tenant_id, 'Common', 'Newspaper', 'COMMON_NEWSPAPER', 'newspaper', 4),
    (default_tenant_id, 'Common', 'Water Cooler', 'COMMON_WATER_COOLER', 'droplet', 5),
    (default_tenant_id, 'Common', 'Washing Machine', 'COMMON_WASHING_MACHINE', 'washing-machine', 6)
    ON CONFLICT (code) DO NOTHING;

    -- Category: Sports
    INSERT INTO amenities (tenantid, category, name, code, icon, displayorder) VALUES
    (default_tenant_id, 'Sports', 'Indoor Games', 'SPORTS_INDOOR_GAMES', 'gamepad', 1),
    (default_tenant_id, 'Sports', 'Badminton Court', 'SPORTS_BADMINTON', 'activity', 2),
    (default_tenant_id, 'Sports', 'Table Tennis', 'SPORTS_TABLE_TENNIS', 'table-tennis', 3),
    (default_tenant_id, 'Sports', 'Carrom', 'SPORTS_CARROM', 'square', 4),
    (default_tenant_id, 'Sports', 'Chess', 'SPORTS_CHESS', 'crown', 5),
    (default_tenant_id, 'Sports', 'Gym', 'SPORTS_GYM', 'dumbbell', 6)
    ON CONFLICT (code) DO NOTHING;

    -- Category: Food
    INSERT INTO amenities (tenantid, category, name, code, icon, displayorder) VALUES
    (default_tenant_id, 'Food', 'Mess', 'FOOD_MESS', 'utensils', 1),
    (default_tenant_id, 'Food', 'Canteen', 'FOOD_CANTEEN', 'coffee', 2),
    (default_tenant_id, 'Food', 'Night Canteen', 'FOOD_NIGHT_CANTEEN', 'moon', 3),
    (default_tenant_id, 'Food', 'Water Purifier', 'FOOD_WATER_PURIFIER', 'droplets', 4),
    (default_tenant_id, 'Food', 'Microwave', 'FOOD_MICROWAVE', 'microwave', 5)
    ON CONFLICT (code) DO NOTHING;

    -- Category: Security
    INSERT INTO amenities (tenantid, category, name, code, icon, displayorder) VALUES
    (default_tenant_id, 'Security', 'CCTV', 'SECURITY_CCTV', 'video', 1),
    (default_tenant_id, 'Security', '24/7 Security', 'SECURITY_247', 'shield', 2),
    (default_tenant_id, 'Security', 'Biometric Entry', 'SECURITY_BIOMETRIC', 'fingerprint', 3),
    (default_tenant_id, 'Security', 'Fire Extinguisher', 'SECURITY_FIRE_EXTINGUISHER', 'flame', 4),
    (default_tenant_id, 'Security', 'Emergency Exit', 'SECURITY_EMERGENCY_EXIT', 'door-open', 5)
    ON CONFLICT (code) DO NOTHING;

    -- Category: Technology
    INSERT INTO amenities (tenantid, category, name, code, icon, displayorder) VALUES
    (default_tenant_id, 'Technology', 'WiFi', 'TECH_WIFI', 'wifi', 1),
    (default_tenant_id, 'Technology', 'LAN Connection', 'TECH_LAN', 'cable', 2),
    (default_tenant_id, 'Technology', 'Computer Lab', 'TECH_COMPUTER_LAB', 'monitor', 3),
    (default_tenant_id, 'Technology', 'Printer', 'TECH_PRINTER', 'printer', 4)
    ON CONFLICT (code) DO NOTHING;

    -- Category: Health
    INSERT INTO amenities (tenantid, category, name, code, icon, displayorder) VALUES
    (default_tenant_id, 'Health', 'First Aid', 'HEALTH_FIRST_AID', 'heart-pulse', 1),
    (default_tenant_id, 'Health', 'Sick Room', 'HEALTH_SICK_ROOM', 'bed', 2),
    (default_tenant_id, 'Health', 'Ambulance Access', 'HEALTH_AMBULANCE', 'ambulance', 3),
    (default_tenant_id, 'Health', 'Doctor on Call', 'HEALTH_DOCTOR', 'stethoscope', 4)
    ON CONFLICT (code) DO NOTHING;

    -- Category: Services
    INSERT INTO amenities (tenantid, category, name, code, icon, displayorder) VALUES
    (default_tenant_id, 'Services', 'Laundry', 'SERVICES_LAUNDRY', 'shirt', 1),
    (default_tenant_id, 'Services', 'Ironing', 'SERVICES_IRONING', 'iron', 2),
    (default_tenant_id, 'Services', 'Housekeeping', 'SERVICES_HOUSEKEEPING', 'sparkles', 3),
    (default_tenant_id, 'Services', 'Maintenance', 'SERVICES_MAINTENANCE', 'wrench', 4)
    ON CONFLICT (code) DO NOTHING;

    -- Category: Outdoor
    INSERT INTO amenities (tenantid, category, name, code, icon, displayorder) VALUES
    (default_tenant_id, 'Outdoor', 'Garden', 'OUTDOOR_GARDEN', 'flower', 1),
    (default_tenant_id, 'Outdoor', 'Parking', 'OUTDOOR_PARKING', 'car', 2),
    (default_tenant_id, 'Outdoor', 'Cycle Stand', 'OUTDOOR_CYCLE_STAND', 'bike', 3),
    (default_tenant_id, 'Outdoor', 'Lawn', 'OUTDOOR_LAWN', 'trees', 4)
    ON CONFLICT (code) DO NOTHING;

    RAISE NOTICE 'Amenities seed data inserted successfully for tenant %', default_tenant_id;
END $$;

-- Show summary
SELECT category, COUNT(*) as count FROM amenities GROUP BY category ORDER BY category;
