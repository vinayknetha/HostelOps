-- ============================================
-- NITC Hostel Management System
-- Seed Data - PostgreSQL Syntax
-- Based on: https://nitc.ac.in/hostels/overview
-- ============================================

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- 1. TENANTS (Institution)
-- ============================================
INSERT INTO tenants (id, name, code, domain, is_active, address, city, state, country, postal_code, phone, email, logo_url, settings, created_at, created_by)
VALUES (
    uuid_generate_v4(), 
    'National Institute of Technology Calicut', 
    'NITC', 
    'nitc.ac.in', 
    true, 
    'NIT Campus P.O', 
    'Kozhikode', 
    'Kerala', 
    'India', 
    '673601', 
    '0495-2286100', 
    'info@nitc.ac.in', 
    '/images/nitc-logo.png',
    '{"approvalLevels": 2, "maxBookingDays": 30, "checkInTime": "12:00", "checkOutTime": "11:00", "currency": "INR", "timezone": "Asia/Kolkata"}'::jsonb,
    NOW(), 
    'System'
);

-- ============================================
-- 2. ROLES
-- ============================================
INSERT INTO roles (id, tenant_id, name, normalized_name, description, permissions, is_system_role, created_at)
SELECT 
    uuid_generate_v4(),
    t.id,
    r.name,
    r.normalized_name,
    r.description,
    r.permissions::jsonb,
    true,
    NOW()
FROM tenants t
CROSS JOIN (VALUES
    ('Super Admin', 'SUPERADMIN', 'Full system access', '["*"]'),
    ('Tenant Admin', 'TENANTADMIN', 'Institution-level administration', '["tenant.*", "hostel.*", "booking.*", "user.*", "report.*"]'),
    ('Hostel Admin', 'HOSTELADMIN', 'Hostel administration', '["hostel.*", "room.*", "booking.*", "guest.*"]'),
    ('Warden', 'WARDEN', 'Hostel warden with approval rights', '["booking.approve", "booking.view", "room.view", "guest.view", "approval.*"]'),
    ('Caretaker', 'CARETAKER', 'Day-to-day hostel operations', '["booking.view", "room.manage", "guest.checkin", "guest.checkout"]'),
    ('Staff', 'STAFF', 'General staff member', '["booking.create", "booking.view", "guest.view"]'),
    ('Department Head', 'DEPTHEAD', 'Department head with approval rights', '["booking.recommend", "booking.view"]'),
    ('Guest', 'GUEST', 'External guest user', '["booking.self", "profile.self"]')
) AS r(name, normalized_name, description, permissions)
WHERE t.code = 'NITC';

-- ============================================
-- 3. USERS - Based on actual NITC contacts
-- ============================================
-- Password: Admin@123 (BCrypt hash)
-- System Admin
INSERT INTO users (id, tenant_id, email, normalized_email, password_hash, first_name, last_name, phone, is_active, email_confirmed, role_id, created_at)
SELECT 
    uuid_generate_v4(),
    t.id,
    'admin@nitc.ac.in',
    'ADMIN@NITC.AC.IN',
    '$2a$11$rBNhHGPRvxkIJYJlqZHZYOJKP3QL/oP3UvqDHKAHWMKQOVBxqLrKe',
    'System',
    'Administrator',
    '0495-2286100',
    true,
    true,
    r.id,
    NOW()
FROM tenants t
JOIN roles r ON r.tenant_id = t.id AND r.normalized_name = 'SUPERADMIN'
WHERE t.code = 'NITC';

-- Chairperson - Council of Wardens (Dr. K. Haribabu)
INSERT INTO users (id, tenant_id, email, normalized_email, password_hash, first_name, last_name, phone, department, designation, is_active, email_confirmed, role_id, created_at)
SELECT 
    uuid_generate_v4(),
    t.id,
    'chairperson.cow@nitc.ac.in',
    'CHAIRPERSON.COW@NITC.AC.IN',
    '$2a$11$rBNhHGPRvxkIJYJlqZHZYOJKP3QL/oP3UvqDHKAHWMKQOVBxqLrKe',
    'Dr. K.',
    'Haribabu',
    '0495-2286957',
    'Hostel Administration',
    'Chairperson - Council of Wardens',
    true,
    true,
    r.id,
    NOW()
FROM tenants t
JOIN roles r ON r.tenant_id = t.id AND r.normalized_name = 'TENANTADMIN'
WHERE t.code = 'NITC';

-- Assistant Registrar (Hostel Administration) - Mr. Vivek K V
INSERT INTO users (id, tenant_id, email, normalized_email, password_hash, first_name, last_name, phone, department, designation, is_active, email_confirmed, role_id, created_at)
SELECT 
    uuid_generate_v4(),
    t.id,
    'arhostels@nitc.ac.in',
    'ARHOSTELS@NITC.AC.IN',
    '$2a$11$rBNhHGPRvxkIJYJlqZHZYOJKP3QL/oP3UvqDHKAHWMKQOVBxqLrKe',
    'Vivek',
    'K V',
    '0495-2286957',
    'Hostel Administration',
    'Assistant Registrar (Hostels)',
    true,
    true,
    r.id,
    NOW()
FROM tenants t
JOIN roles r ON r.tenant_id = t.id AND r.normalized_name = 'HOSTELADMIN'
WHERE t.code = 'NITC';

-- Superintendent (Hostels) - Mr. Manu Mohan E
INSERT INTO users (id, tenant_id, email, normalized_email, password_hash, first_name, last_name, phone, department, designation, is_active, email_confirmed, role_id, created_at)
SELECT 
    uuid_generate_v4(),
    t.id,
    'superintendent.hostels@nitc.ac.in',
    'SUPERINTENDENT.HOSTELS@NITC.AC.IN',
    '$2a$11$rBNhHGPRvxkIJYJlqZHZYOJKP3QL/oP3UvqDHKAHWMKQOVBxqLrKe',
    'Manu Mohan',
    'E',
    '0495-2286957',
    'Hostel Administration',
    'Superintendent (Hostels)',
    true,
    true,
    r.id,
    NOW()
FROM tenants t
JOIN roles r ON r.tenant_id = t.id AND r.normalized_name = 'HOSTELADMIN'
WHERE t.code = 'NITC';

-- A Hostel Wardens - Dr. Subhasis Mandal (Chemical Engineering)
INSERT INTO users (id, tenant_id, email, normalized_email, password_hash, first_name, last_name, phone, department, designation, is_active, email_confirmed, role_id, created_at)
SELECT 
    uuid_generate_v4(),
    t.id,
    'subhasis.mandal@nitc.ac.in',
    'SUBHASIS.MANDAL@NITC.AC.IN',
    '$2a$11$rBNhHGPRvxkIJYJlqZHZYOJKP3QL/oP3UvqDHKAHWMKQOVBxqLrKe',
    'Dr. Subhasis',
    'Mandal',
    '9564000810',
    'Chemical Engineering',
    'Warden - A Hostel',
    true,
    true,
    r.id,
    NOW()
FROM tenants t
JOIN roles r ON r.tenant_id = t.id AND r.normalized_name = 'WARDEN'
WHERE t.code = 'NITC';

-- A Hostel Warden - Dr. Shareef M (Physics)
INSERT INTO users (id, tenant_id, email, normalized_email, password_hash, first_name, last_name, phone, department, designation, is_active, email_confirmed, role_id, created_at)
SELECT 
    uuid_generate_v4(),
    t.id,
    'shareef.m@nitc.ac.in',
    'SHAREEF.M@NITC.AC.IN',
    '$2a$11$rBNhHGPRvxkIJYJlqZHZYOJKP3QL/oP3UvqDHKAHWMKQOVBxqLrKe',
    'Dr. Shareef',
    'M',
    '9633919891',
    'Physics',
    'Warden - A Hostel',
    true,
    true,
    r.id,
    NOW()
FROM tenants t
JOIN roles r ON r.tenant_id = t.id AND r.normalized_name = 'WARDEN'
WHERE t.code = 'NITC';

-- Ladies Hostel Warden - Dr. Lintu Rajan
INSERT INTO users (id, tenant_id, email, normalized_email, password_hash, first_name, last_name, phone, department, designation, is_active, email_confirmed, role_id, created_at)
SELECT 
    uuid_generate_v4(),
    t.id,
    'lintu@nitc.ac.in',
    'LINTU@NITC.AC.IN',
    '$2a$11$rBNhHGPRvxkIJYJlqZHZYOJKP3QL/oP3UvqDHKAHWMKQOVBxqLrKe',
    'Dr. Lintu',
    'Rajan',
    '9495807919',
    'Faculty',
    'Warden - Ladies Hostel',
    true,
    true,
    r.id,
    NOW()
FROM tenants t
JOIN roles r ON r.tenant_id = t.id AND r.normalized_name = 'WARDEN'
WHERE t.code = 'NITC';

-- Ladies Hostel Warden - Dr. T. Veni
INSERT INTO users (id, tenant_id, email, normalized_email, password_hash, first_name, last_name, phone, department, designation, is_active, email_confirmed, role_id, created_at)
SELECT 
    uuid_generate_v4(),
    t.id,
    'veni.t@nitc.ac.in',
    'VENI.T@NITC.AC.IN',
    '$2a$11$rBNhHGPRvxkIJYJlqZHZYOJKP3QL/oP3UvqDHKAHWMKQOVBxqLrKe',
    'Dr. T.',
    'Veni',
    '9894613178',
    'Faculty',
    'Warden - Ladies Hostel',
    true,
    true,
    r.id,
    NOW()
FROM tenants t
JOIN roles r ON r.tenant_id = t.id AND r.normalized_name = 'WARDEN'
WHERE t.code = 'NITC';

-- MBH 1 Warden - Dr. R. Vijayakumar (Mathematics)
INSERT INTO users (id, tenant_id, email, normalized_email, password_hash, first_name, last_name, phone, department, designation, is_active, email_confirmed, role_id, created_at)
SELECT 
    uuid_generate_v4(),
    t.id,
    'vijayakumar.r@nitc.ac.in',
    'VIJAYAKUMAR.R@NITC.AC.IN',
    '$2a$11$rBNhHGPRvxkIJYJlqZHZYOJKP3QL/oP3UvqDHKAHWMKQOVBxqLrKe',
    'Dr. R.',
    'Vijayakumar',
    '9597321989',
    'Mathematics',
    'Warden - MBH 1',
    true,
    true,
    r.id,
    NOW()
FROM tenants t
JOIN roles r ON r.tenant_id = t.id AND r.normalized_name = 'WARDEN'
WHERE t.code = 'NITC';

-- Guest House Officer
INSERT INTO users (id, tenant_id, email, normalized_email, password_hash, first_name, last_name, phone, department, designation, is_active, email_confirmed, role_id, created_at)
SELECT 
    uuid_generate_v4(),
    t.id,
    'guesthouse@nitc.ac.in',
    'GUESTHOUSE@NITC.AC.IN',
    '$2a$11$rBNhHGPRvxkIJYJlqZHZYOJKP3QL/oP3UvqDHKAHWMKQOVBxqLrKe',
    'Guest House',
    'Officer',
    '0495-2286177',
    'Central Facilities',
    'Officer-In-Charge (Guest House)',
    true,
    true,
    r.id,
    NOW()
FROM tenants t
JOIN roles r ON r.tenant_id = t.id AND r.normalized_name = 'HOSTELADMIN'
WHERE t.code = 'NITC';

-- Caretakers
INSERT INTO users (id, tenant_id, email, normalized_email, password_hash, first_name, last_name, phone, designation, is_active, email_confirmed, role_id, created_at)
SELECT 
    uuid_generate_v4(),
    t.id,
    c.email,
    UPPER(c.email),
    '$2a$11$rBNhHGPRvxkIJYJlqZHZYOJKP3QL/oP3UvqDHKAHWMKQOVBxqLrKe',
    c.first_name,
    c.last_name,
    c.phone,
    c.designation,
    true,
    true,
    r.id,
    NOW()
FROM tenants t
JOIN roles r ON r.tenant_id = t.id AND r.normalized_name = 'CARETAKER'
CROSS JOIN (VALUES
    ('caretaker.ahostel@nitc.ac.in', 'A Hostel', 'Caretaker', '0495-2286200', 'Caretaker - A Hostel'),
    ('caretaker.lh@nitc.ac.in', 'Ladies Hostel', 'Caretaker', '0495-2286220', 'Caretaker - Ladies Hostel'),
    ('caretaker.mbh1@nitc.ac.in', 'MBH 1', 'Caretaker', '0495-2286207', 'Caretaker - MBH 1')
) AS c(email, first_name, last_name, phone, designation)
WHERE t.code = 'NITC';

-- Department Heads (sample)
INSERT INTO users (id, tenant_id, email, normalized_email, password_hash, first_name, last_name, phone, department, designation, is_active, email_confirmed, role_id, created_at)
SELECT 
    uuid_generate_v4(),
    t.id,
    h.email,
    UPPER(h.email),
    '$2a$11$rBNhHGPRvxkIJYJlqZHZYOJKP3QL/oP3UvqDHKAHWMKQOVBxqLrKe',
    h.first_name,
    h.last_name,
    h.phone,
    h.department,
    'Head of Department',
    true,
    true,
    r.id,
    NOW()
FROM tenants t
JOIN roles r ON r.tenant_id = t.id AND r.normalized_name = 'DEPTHEAD'
CROSS JOIN (VALUES
    ('hod.cse@nitc.ac.in', 'HOD', 'CSE', '0495-2286010', 'Computer Science & Engineering'),
    ('hod.ece@nitc.ac.in', 'HOD', 'ECE', '0495-2286011', 'Electronics & Communication Engineering'),
    ('hod.mech@nitc.ac.in', 'HOD', 'Mechanical', '0495-2286012', 'Mechanical Engineering'),
    ('hod.civil@nitc.ac.in', 'HOD', 'Civil', '0495-2286013', 'Civil Engineering'),
    ('hod.eee@nitc.ac.in', 'HOD', 'EEE', '0495-2286014', 'Electrical Engineering')
) AS h(email, first_name, last_name, phone, department)
WHERE t.code = 'NITC';

-- ============================================
-- 4. HOSTELS - Based on actual NITC hostels
-- Total: 11 Boys + 3 Girls + 1 Guest House = 15
-- Total capacity: ~6800 students
-- ============================================

-- Boys Hostels (11 total)
INSERT INTO hostels (id, tenant_id, name, code, hostel_type, description, address, total_rooms, total_beds, contact_email, contact_phone, warden_name, warden_phone, is_active, has_mess, has_wifi, has_gym, has_laundry, check_in_time, check_out_time, created_at)
SELECT 
    uuid_generate_v4(),
    t.id,
    h.name,
    h.code,
    h.hostel_type,
    h.description,
    h.address,
    h.total_rooms,
    h.total_beds,
    h.contact_email,
    h.contact_phone,
    h.warden_name,
    h.warden_phone,
    true,
    h.has_mess,
    h.has_wifi,
    h.has_gym,
    h.has_laundry,
    '12:00'::time,
    '11:00'::time,
    NOW()
FROM tenants t
CROSS JOIN (VALUES
    -- A Hostel - Constructed 1960s, capacity 465, 3-sharing
    ('A Hostel', 'A-HOSTEL', 'Boys', 
     'A hostel was constructed in the 1960s during the REC period for UG first year students. An additional wing was added on 23rd July 2004. Total capacity is 465 students with 3-sharing accommodation. Features include common room with LED TV, TT Table, Carrom Board, Chess Board, Yoga Mat, one computer room (Cyber Room), garden with stone benches, 15 CCTV cameras, Wi-Fi enabled common areas, co-operative store extension, and xerox station.',
     'NIT Campus, Kozhikode', 155, 465, 'warden_ahostel@nitc.ac.in', '0495-2286200',
     'Dr. Subhasis Mandal / Dr. Shareef M', '9564000810', true, true, false, false),
    
    -- B Hostel
    ('B Hostel', 'B-HOSTEL', 'Boys',
     'B Hostel provides accommodation for undergraduate students with single/double occupancy rooms and modern amenities.',
     'NIT Campus, Kozhikode', 200, 400, 'warden_bhostel@nitc.ac.in', '0495-2286201',
     'Warden B Hostel', '0495-2286201', true, true, false, false),
    
    -- C Hostel
    ('C Hostel', 'C-HOSTEL', 'Boys',
     'C Hostel offers comfortable stay for undergraduate students with essential facilities and amenities.',
     'NIT Campus, Kozhikode', 180, 360, 'warden_chostel@nitc.ac.in', '0495-2286202',
     'Warden C Hostel', '0495-2286202', true, true, false, false),
    
    -- D Hostel
    ('D Hostel', 'D-HOSTEL', 'Boys',
     'D Hostel provides triple/quadruple occupancy rooms for undergraduate students with common facilities.',
     'NIT Campus, Kozhikode', 150, 600, 'warden_dhostel@nitc.ac.in', '0495-2286203',
     'Warden D Hostel', '0495-2286203', true, true, false, false),
    
    -- E Hostel
    ('E Hostel', 'E-HOSTEL', 'Boys',
     'E Hostel offers accommodation with triple/quadruple occupancy for students with recreational facilities.',
     'NIT Campus, Kozhikode', 160, 640, 'warden_ehostel@nitc.ac.in', '0495-2286204',
     'Warden E Hostel', '0495-2286204', true, true, false, false),
    
    -- PG Hostel I
    ('PG Hostel I', 'PG-I', 'Boys',
     'PG Hostel I provides accommodation for postgraduate students with single/double occupancy rooms and research-friendly environment.',
     'NIT Campus, Kozhikode', 200, 300, 'warden_pghostel1@nitc.ac.in', '0495-2286205',
     'Warden PG Hostel I', '0495-2286205', true, true, false, true),
    
    -- PG Hostel II
    ('PG Hostel II', 'PG-II', 'Boys',
     'PG Hostel II offers modern accommodation for postgraduate and research scholars with advanced facilities.',
     'NIT Campus, Kozhikode', 180, 270, 'warden_pghostel2@nitc.ac.in', '0495-2286206',
     'Warden PG Hostel II', '0495-2286206', true, true, false, true),
    
    -- MBH 1 (Mega Boys Hostel 1) - Constructed 2013, capacity 481, single occupancy
    ('Mega Boys Hostel 1 (MBH 1)', 'MBH-1', 'Boys',
     'MBH 1 was constructed in 2013 with 6 clusters and 3 elevators in three blocks. Total capacity is 481 students with single occupancy. Features: 108 bathrooms, 108 toilets, 108 washbasins with mirrors, 144 urinals, 3 water coolers, 19 geysers. Amenities include mess with dining area, food court, laundry, common room with Carrom Board and TT, and badminton court. Provides accommodation to 2nd year and final year PG students.',
     'NIT Campus, Kozhikode', 481, 481, 'warden_mbh1@nitc.ac.in', '0495-2286207',
     'Dr. R. Vijayakumar', '9597321989', true, true, false, true),
    
    -- MBH 2 (Mega Boys Hostel 2)
    ('Mega Boys Hostel 2 (MBH 2)', 'MBH-2', 'Boys',
     'MBH 2 is part of the Mega Hostel complex with modern facilities including outdoor gym, synthetic volleyball and basketball courts, cricket net practice area, badminton court, and dedicated sports complex.',
     'NIT Campus, Kozhikode', 480, 480, 'warden_mbh2@nitc.ac.in', '0495-2286208',
     'Warden MBH 2', '0495-2286208', true, true, true, true),
    
    -- GHL (Guest Hostel)
    ('Guest Hostel (GHL)', 'GHL', 'Boys',
     'GHL provides temporary accommodation for male guests and visitors with basic amenities.',
     'NIT Campus, Kozhikode', 50, 100, 'warden_ghl@nitc.ac.in', '0495-2286209',
     'Warden GHL', '0495-2286209', true, true, false, false),
    
    -- Research Scholars Hostel
    ('Research Scholars Hostel', 'RSH', 'Boys',
     'Research Scholars Hostel provides single occupancy accommodation for PhD scholars with research-friendly environment and 24/7 facilities.',
     'NIT Campus, Kozhikode', 100, 100, 'warden_rsh@nitc.ac.in', '0495-2286210',
     'Warden RSH', '0495-2286210', true, true, false, true)
) AS h(name, code, hostel_type, description, address, total_rooms, total_beds, contact_email, contact_phone, warden_name, warden_phone, has_mess, has_wifi, has_gym, has_laundry)
WHERE t.code = 'NITC';

-- Girls Hostels (3 total, ~2000 students)
INSERT INTO hostels (id, tenant_id, name, code, hostel_type, description, address, total_rooms, total_beds, contact_email, contact_phone, warden_name, warden_phone, is_active, has_mess, has_wifi, has_gym, has_laundry, check_in_time, check_out_time, created_at)
SELECT 
    uuid_generate_v4(),
    t.id,
    h.name,
    h.code,
    h.hostel_type,
    h.description,
    h.address,
    h.total_rooms,
    h.total_beds,
    h.contact_email,
    h.contact_phone,
    h.warden_name,
    h.warden_phone,
    true,
    h.has_mess,
    h.has_wifi,
    h.has_gym,
    h.has_laundry,
    '12:00'::time,
    '11:00'::time,
    NOW()
FROM tenants t
CROSS JOIN (VALUES
    -- Ladies Hostel - Founded June 10, 1983, 4 blocks, capacity ~500
    ('Ladies Hostel', 'LH', 'Girls',
     'The Ladies Hostel was founded on June 10, 1983, in the central area of NIT. It consists of four blocks with capacity for approximately 500 students (1st year and final year B.Tech/B.Arch). Features: fitness centre, common room with LED TV, visitors room, 3 computer rooms, badminton court, TT/Carrom/Chess, Students Guidance Cell room (counseling twice a week), library, internet access throughout, 5 RT rooms, 3 sick rooms, 7 guest rooms with bathrooms. Amenities: two messes with dining area, night canteen, laundry service, beauty parlor, stitching centre, co-operative store extension, xerox station. Accommodation: Single and 4-sharing. Staff: 2 wardens, 1 caretaker, 1 office assistant, 2 attendants per shift (24x7), Resident Tutors, Electrical attendants (6 days/week), 2 security personnel (24x7), 5 sanitation workers.',
     'Central Area, NIT Campus, Kozhikode', 200, 500, 'wardenlh@nitc.ac.in', '0495-2286220',
     'Dr. Lintu Rajan / Dr. T. Veni', '9495807919', true, true, true, true),
    
    -- Girls Hostel (G Hostel)
    ('Girls Hostel', 'GH', 'Girls',
     'Girls Hostel provides modern accommodation for undergraduate girl students. Features: gym, sewing and tailoring center, library, indoor sports center, DTP center, and night canteen. All ladies hostels ensure 24/7 supply of water and electricity with round-the-clock internet access.',
     'NIT Campus, Kozhikode', 200, 600, 'warden_gh@nitc.ac.in', '0495-2286221',
     'Warden Girls Hostel', '0495-2286221', true, true, true, true),
    
    -- MHL (Mega Hostel Ladies)
    ('Mega Hostel Ladies (MHL)', 'MHL', 'Girls',
     'MHL is the modern girls hostel with state-of-the-art facilities. Features single/double occupancy rooms with attached bathrooms, elevators, modern amenities, gym, indoor sports, and dedicated study areas for female students and research scholars.',
     'NIT Campus, Kozhikode', 450, 900, 'warden_mhl@nitc.ac.in', '0495-2286222',
     'Warden MHL', '0495-2286222', true, true, true, true)
) AS h(name, code, hostel_type, description, address, total_rooms, total_beds, contact_email, contact_phone, warden_name, warden_phone, has_mess, has_wifi, has_gym, has_laundry)
WHERE t.code = 'NITC';

-- Guest House "Atithi"
INSERT INTO hostels (id, tenant_id, name, code, hostel_type, description, address, total_rooms, total_beds, contact_email, contact_phone, warden_name, warden_phone, is_active, has_mess, has_wifi, has_gym, has_laundry, check_in_time, check_out_time, created_at)
SELECT 
    uuid_generate_v4(),
    t.id,
    'Guest House Atithi',
    'ATITHI',
    'Guest',
    'The Guest House "Atithi" at NIT Calicut is located in the West Campus with 18 Guest Rooms of different types. Designed for Institute guests, employee guests, alumni, and student parents (with HOD/FA recommendation). Features: AC, WiFi, Geyser, Fridge, TV, Sofa Set, Dining Table with chairs, King Size bed, Common Water Purifier. Conference hall (capacity 50) and dining hall (capacity 64). All rooms have air-conditioned bedrooms, attached toilets with hot and cold water, emergency generator backup. Managed by Officer-In-Charge (Guest House).',
    'West Campus, NIT Calicut, Kozhikode',
    18,
    36,
    'guesthouse@nitc.ac.in',
    '0495-2286177',
    'Officer-In-Charge (Guest House)',
    '0495-2286177',
    true,
    true,
    true,
    false,
    false,
    '12:00'::time,
    '11:00'::time,
    NOW()
FROM tenants t
WHERE t.code = 'NITC';

-- ============================================
-- 5. ROOM TYPES
-- ============================================
INSERT INTO room_types (id, tenant_id, name, code, description, base_occupancy, max_occupancy, base_price, created_at)
SELECT 
    uuid_generate_v4(),
    t.id,
    rt.name,
    rt.code,
    rt.description,
    rt.base_occupancy,
    rt.max_occupancy,
    rt.base_price,
    NOW()
FROM tenants t
CROSS JOIN (VALUES
    ('Single Room', 'SINGLE', 'Single occupancy room with bed, study table, chair, storage, and LAN port', 1, 1, 150.00),
    ('Double Room', 'DOUBLE', 'Double occupancy room with two beds and shared facilities', 2, 2, 100.00),
    ('Triple Room', 'TRIPLE', 'Triple occupancy room for 3 students with basic amenities', 3, 3, 75.00),
    ('Quad Room', 'QUAD', 'Quadruple occupancy room for 4 students', 4, 4, 60.00),
    ('Guest Room - Standard', 'GUEST-STD', 'Standard AC guest room with attached bathroom, TV, WiFi', 2, 2, 800.00),
    ('Guest Room - Deluxe', 'GUEST-DLX', 'Deluxe AC guest room with attached bathroom, fridge, TV, sofa set, balcony', 2, 2, 1200.00),
    ('Guest Room - Suite', 'GUEST-SUITE', 'Suite with living area, bedroom, dining, and premium amenities', 2, 3, 2000.00),
    ('Dormitory', 'DORM', 'Dormitory style accommodation for temporary stays', 6, 8, 50.00)
) AS rt(name, code, description, base_occupancy, max_occupancy, base_price)
WHERE t.code = 'NITC';

-- ============================================
-- 6. ROOMS - Sample rooms for hostels
-- ============================================

-- A Hostel Rooms (Triple sharing - 30 sample rooms)
INSERT INTO rooms (id, tenant_id, hostel_id, room_type_id, room_number, floor, block, capacity, current_occupancy, status, has_ac, has_attached_bath, has_balcony, amenities, created_at)
SELECT 
    uuid_generate_v4(),
    t.id,
    h.id,
    rt.id,
    'A-' || LPAD(i::text, 3, '0'),
    ((i - 1) / 10) + 1,
    CASE WHEN i <= 15 THEN 'Old Block' ELSE 'New Wing (2004)' END,
    3,
    0,
    'Available',
    false,
    false,
    false,
    '["Bed", "Study Table", "Chair", "Storage", "LAN Port", "Fan", "Tube Light"]'::jsonb,
    NOW()
FROM tenants t
JOIN hostels h ON h.tenant_id = t.id AND h.code = 'A-HOSTEL'
JOIN room_types rt ON rt.tenant_id = t.id AND rt.code = 'TRIPLE'
CROSS JOIN generate_series(1, 30) AS i
WHERE t.code = 'NITC';

-- MBH 1 Rooms (Single occupancy - 50 sample rooms)
INSERT INTO rooms (id, tenant_id, hostel_id, room_type_id, room_number, floor, block, capacity, current_occupancy, status, has_ac, has_attached_bath, has_balcony, amenities, created_at)
SELECT 
    uuid_generate_v4(),
    t.id,
    h.id,
    rt.id,
    'MBH1-' || LPAD(i::text, 3, '0'),
    ((i - 1) / 10) + 1,
    'Cluster ' || (((i - 1) / 10) % 6 + 1)::text,
    1,
    0,
    'Available',
    false,
    true,
    false,
    '["Bed", "Study Table", "Chair", "Storage", "LAN Port", "Fan", "Attached Bathroom", "Geyser", "Mirror", "Washbasin"]'::jsonb,
    NOW()
FROM tenants t
JOIN hostels h ON h.tenant_id = t.id AND h.code = 'MBH-1'
JOIN room_types rt ON rt.tenant_id = t.id AND rt.code = 'SINGLE'
CROSS JOIN generate_series(1, 50) AS i
WHERE t.code = 'NITC';

-- Ladies Hostel Rooms (Mixed - Single and Quad - 30 sample rooms)
INSERT INTO rooms (id, tenant_id, hostel_id, room_type_id, room_number, floor, block, capacity, current_occupancy, status, has_ac, has_attached_bath, has_balcony, amenities, created_at)
SELECT 
    uuid_generate_v4(),
    t.id,
    h.id,
    CASE WHEN i <= 12 THEN rt_single.id ELSE rt_quad.id END,
    'LH-' || LPAD(i::text, 3, '0'),
    ((i - 1) / 8) + 1,
    'Block ' || chr(65 + ((i - 1) / 8)),
    CASE WHEN i <= 12 THEN 1 ELSE 4 END,
    0,
    'Available',
    false,
    false,
    false,
    '["Bed", "Study Table", "Chair", "Storage", "LAN Port", "Fan", "Tube Light"]'::jsonb,
    NOW()
FROM tenants t
JOIN hostels h ON h.tenant_id = t.id AND h.code = 'LH'
JOIN room_types rt_single ON rt_single.tenant_id = t.id AND rt_single.code = 'SINGLE'
JOIN room_types rt_quad ON rt_quad.tenant_id = t.id AND rt_quad.code = 'QUAD'
CROSS JOIN generate_series(1, 30) AS i
WHERE t.code = 'NITC';

-- Guest House Rooms (18 rooms as per actual data)
INSERT INTO rooms (id, tenant_id, hostel_id, room_type_id, room_number, floor, block, capacity, current_occupancy, status, has_ac, has_attached_bath, has_balcony, amenities, price_per_day, created_at)
SELECT 
    uuid_generate_v4(),
    t.id,
    h.id,
    rt.id,
    r.room_number,
    r.floor,
    'Main Building',
    r.capacity,
    0,
    'Available',
    true,
    true,
    r.has_balcony,
    r.amenities::jsonb,
    r.price,
    NOW()
FROM tenants t
JOIN hostels h ON h.tenant_id = t.id AND h.code = 'ATITHI'
JOIN room_types rt ON rt.tenant_id = t.id AND rt.code = r.room_type
CROSS JOIN (VALUES
    -- Standard Rooms (8 rooms)
    ('GH-101', 1, 2, false, '["AC", "WiFi", "TV", "Geyser", "King Size Bed", "Attached Bathroom", "Water Purifier"]', 800.00, 'GUEST-STD'),
    ('GH-102', 1, 2, false, '["AC", "WiFi", "TV", "Geyser", "King Size Bed", "Attached Bathroom", "Water Purifier"]', 800.00, 'GUEST-STD'),
    ('GH-103', 1, 2, false, '["AC", "WiFi", "TV", "Geyser", "King Size Bed", "Attached Bathroom", "Water Purifier"]', 800.00, 'GUEST-STD'),
    ('GH-104', 1, 2, false, '["AC", "WiFi", "TV", "Geyser", "King Size Bed", "Attached Bathroom", "Water Purifier"]', 800.00, 'GUEST-STD'),
    ('GH-105', 1, 2, false, '["AC", "WiFi", "TV", "Geyser", "King Size Bed", "Attached Bathroom", "Water Purifier"]', 800.00, 'GUEST-STD'),
    ('GH-201', 2, 2, false, '["AC", "WiFi", "TV", "Geyser", "King Size Bed", "Attached Bathroom", "Water Purifier"]', 800.00, 'GUEST-STD'),
    ('GH-202', 2, 2, false, '["AC", "WiFi", "TV", "Geyser", "King Size Bed", "Attached Bathroom", "Water Purifier"]', 800.00, 'GUEST-STD'),
    ('GH-203', 2, 2, false, '["AC", "WiFi", "TV", "Geyser", "King Size Bed", "Attached Bathroom", "Water Purifier"]', 800.00, 'GUEST-STD'),
    -- Deluxe Rooms (6 rooms)
    ('GH-204', 2, 2, true, '["AC", "WiFi", "TV", "Geyser", "King Size Bed", "Attached Bathroom", "Fridge", "Sofa Set", "Balcony", "Dining Table"]', 1200.00, 'GUEST-DLX'),
    ('GH-205', 2, 2, true, '["AC", "WiFi", "TV", "Geyser", "King Size Bed", "Attached Bathroom", "Fridge", "Sofa Set", "Balcony", "Dining Table"]', 1200.00, 'GUEST-DLX'),
    ('GH-206', 2, 2, true, '["AC", "WiFi", "TV", "Geyser", "King Size Bed", "Attached Bathroom", "Fridge", "Sofa Set", "Balcony", "Dining Table"]', 1200.00, 'GUEST-DLX'),
    ('GH-301', 3, 2, true, '["AC", "WiFi", "TV", "Geyser", "King Size Bed", "Attached Bathroom", "Fridge", "Sofa Set", "Balcony", "Dining Table"]', 1200.00, 'GUEST-DLX'),
    ('GH-302', 3, 2, true, '["AC", "WiFi", "TV", "Geyser", "King Size Bed", "Attached Bathroom", "Fridge", "Sofa Set", "Balcony", "Dining Table"]', 1200.00, 'GUEST-DLX'),
    ('GH-303', 3, 2, true, '["AC", "WiFi", "TV", "Geyser", "King Size Bed", "Attached Bathroom", "Fridge", "Sofa Set", "Balcony", "Dining Table"]', 1200.00, 'GUEST-DLX'),
    -- Suites (4 rooms)
    ('GH-304', 3, 2, true, '["AC", "WiFi", "TV", "Geyser", "King Size Bed", "Attached Bathroom", "Fridge", "Sofa Set", "Dining Table", "Living Area", "Balcony", "Mini Kitchen"]', 2000.00, 'GUEST-SUITE'),
    ('GH-305', 3, 2, true, '["AC", "WiFi", "TV", "Geyser", "King Size Bed", "Attached Bathroom", "Fridge", "Sofa Set", "Dining Table", "Living Area", "Balcony", "Mini Kitchen"]', 2000.00, 'GUEST-SUITE'),
    ('GH-306', 3, 3, true, '["AC", "WiFi", "TV", "Geyser", "King Size Bed", "Attached Bathroom", "Fridge", "Sofa Set", "Dining Table", "Living Area", "Balcony", "Mini Kitchen"]', 2000.00, 'GUEST-SUITE'),
    ('GH-VIP', 3, 3, true, '["AC", "WiFi", "TV", "Geyser", "King Size Bed", "Attached Bathroom", "Fridge", "Sofa Set", "Dining Table", "Living Area", "Balcony", "Mini Kitchen", "Premium Furnishing"]', 2500.00, 'GUEST-SUITE')
) AS r(room_number, floor, capacity, has_balcony, amenities, price, room_type)
WHERE t.code = 'NITC';

-- ============================================
-- 7. GUEST CATEGORIES
-- ============================================
INSERT INTO guest_categories (id, tenant_id, name, code, description, price_multiplier, priority, requires_approval, approval_levels, created_at)
SELECT 
    uuid_generate_v4(),
    t.id,
    gc.name,
    gc.code,
    gc.description,
    gc.price_multiplier,
    gc.priority,
    gc.requires_approval,
    gc.approval_levels,
    NOW()
FROM tenants t
CROSS JOIN (VALUES
    ('Institute Guest', 'INST-GUEST', 'Official guests of NIT Calicut invited for academic/official purposes', 0.5, 1, true, 1),
    ('Employee Guest', 'EMP-GUEST', 'Guests of NITC employees (family members and relatives)', 0.75, 2, true, 1),
    ('Alumni', 'ALUMNI', 'NITC Alumni visiting the campus', 0.8, 3, true, 1),
    ('Student Parent', 'STUDENT-PARENT', 'Parents/guardians of current NITC students (requires FA/HOD recommendation)', 0.9, 4, true, 2),
    ('Conference Participant', 'CONF-PART', 'Participants of conferences/workshops/seminars at NITC', 0.7, 5, true, 1),
    ('Research Collaborator', 'RESEARCH', 'External researchers and academic collaborators', 0.6, 6, true, 2),
    ('Industry Partner', 'INDUSTRY', 'Representatives from industry partners and recruiters', 0.8, 7, true, 2),
    ('External Guest', 'EXTERNAL', 'General external guests with valid purpose', 1.0, 8, true, 2),
    ('VIP Guest', 'VIP', 'VIP guests and dignitaries', 0.0, 9, true, 3),
    ('Government Official', 'GOVT', 'Government officials on official visit', 0.5, 10, true, 2)
) AS gc(name, code, description, price_multiplier, priority, requires_approval, approval_levels)
WHERE t.code = 'NITC';

-- ============================================
-- 8. SAMPLE GUESTS
-- ============================================
INSERT INTO guests (id, tenant_id, first_name, last_name, email, phone, id_proof_type, id_proof_number, address, city, state, country, category_id, organization, designation, created_at)
SELECT 
    uuid_generate_v4(),
    t.id,
    g.first_name,
    g.last_name,
    g.email,
    g.phone,
    g.id_proof_type,
    g.id_proof_number,
    g.address,
    g.city,
    g.state,
    'India',
    gc.id,
    g.organization,
    g.designation,
    NOW()
FROM tenants t
JOIN guest_categories gc ON gc.tenant_id = t.id AND gc.code = g.category_code
CROSS JOIN (VALUES
    ('Rajesh', 'Kumar', 'rajesh.kumar@iitm.ac.in', '9876543210', 'Aadhaar', '1234-5678-9012', 'IIT Madras Campus', 'Chennai', 'Tamil Nadu', 'INST-GUEST', 'IIT Madras', 'Professor'),
    ('Priya', 'Sharma', 'priya.sharma@gmail.com', '9876543211', 'Aadhaar', '2345-6789-0123', '42 MG Road', 'Bangalore', 'Karnataka', 'EMP-GUEST', NULL, NULL),
    ('Arun', 'Menon', 'arun.menon@alumni.nitc.ac.in', '9876543212', 'Passport', 'J1234567', 'Microsoft Campus', 'Hyderabad', 'Telangana', 'ALUMNI', 'Microsoft', 'Senior Engineer'),
    ('Lakshmi', 'Nair', 'lakshmi.nair@gmail.com', '9876543213', 'Aadhaar', '3456-7890-1234', '15 Temple Street', 'Trivandrum', 'Kerala', 'STUDENT-PARENT', NULL, NULL),
    ('Dr. Suresh', 'Babu', 'suresh.babu@iisc.ac.in', '9876543214', 'Aadhaar', '4567-8901-2345', 'IISc Campus', 'Bangalore', 'Karnataka', 'CONF-PART', 'IISc Bangalore', 'Associate Professor'),
    ('Mohammed', 'Faisal', 'faisal.m@tcs.com', '9876543215', 'PAN', 'ABCDE1234F', 'TCS Kochi', 'Kochi', 'Kerala', 'INDUSTRY', 'TCS', 'Technical Lead'),
    ('Ananya', 'Krishnan', 'ananya.k@infosys.com', '9876543216', 'Driving License', 'KL-07-2020-1234567', 'Infosys Campus', 'Trivandrum', 'Kerala', 'INDUSTRY', 'Infosys', 'Project Manager'),
    ('Thomas', 'George', 'thomas.george@alumni.nitc.ac.in', '9876543217', 'Passport', 'K9876543', 'Google Campus', 'Mountain View', 'California', 'ALUMNI', 'Google', 'Staff Engineer'),
    ('Meera', 'Pillai', 'meera.pillai@gmail.com', '9876543218', 'Aadhaar', '5678-9012-3456', '25 Beach Road', 'Kozhikode', 'Kerala', 'STUDENT-PARENT', NULL, NULL),
    ('Dr. Amit', 'Verma', 'amit.verma@iitd.ac.in', '9876543219', 'Aadhaar', '6789-0123-4567', 'IIT Delhi Campus', 'New Delhi', 'Delhi', 'RESEARCH', 'IIT Delhi', 'Professor')
) AS g(first_name, last_name, email, phone, id_proof_type, id_proof_number, address, city, state, category_code, organization, designation)
WHERE t.code = 'NITC';

-- ============================================
-- 9. SAMPLE BOOKINGS
-- ============================================
INSERT INTO bookings (id, tenant_id, booking_number, guest_id, room_id, check_in_date, check_out_date, number_of_guests, total_amount, status, purpose, recommended_by, booked_by_id, special_requests, created_at)
SELECT 
    uuid_generate_v4(),
    t.id,
    'BK-2026-' || LPAD(ROW_NUMBER() OVER()::text, 4, '0'),
    g.id,
    r.id,
    b.check_in::date,
    b.check_out::date,
    b.num_guests,
    b.amount,
    b.status,
    b.purpose,
    b.recommended_by,
    u.id,
    b.special_requests,
    NOW()
FROM tenants t
JOIN users u ON u.tenant_id = t.id AND u.email = 'guesthouse@nitc.ac.in'
JOIN guests g ON g.tenant_id = t.id AND g.email = b.guest_email
JOIN rooms r ON r.tenant_id = t.id AND r.room_number = b.room_number
CROSS JOIN (VALUES
    ('rajesh.kumar@iitm.ac.in', 'GH-101', '2026-01-15', '2026-01-18', 1, 2400.00, 'Confirmed', 'Academic collaboration and research discussion with NITC faculty', 'Dr. K. Haribabu, Chairperson CoW', 'Early check-in requested'),
    ('arun.menon@alumni.nitc.ac.in', 'GH-204', '2026-01-20', '2026-01-22', 2, 2400.00, 'Pending', 'Alumni reunion and campus visit', 'Alumni Office', 'Ground floor preferred if available'),
    ('suresh.babu@iisc.ac.in', 'GH-304', '2026-02-01', '2026-02-05', 2, 8000.00, 'Confirmed', 'Keynote speaker for International Conference on AI', 'Conference Organizing Committee', 'Vegetarian meals only')
) AS b(guest_email, room_number, check_in, check_out, num_guests, amount, status, purpose, recommended_by, special_requests)
WHERE t.code = 'NITC';

-- ============================================
-- 10. TARIFF CONFIGURATION
-- ============================================
INSERT INTO tariffs (id, tenant_id, name, room_type_id, guest_category_id, base_price, effective_from, effective_to, is_active, created_at)
SELECT 
    uuid_generate_v4(),
    t.id,
    rt.name || ' - ' || gc.name,
    rt.id,
    gc.id,
    rt.base_price * gc.price_multiplier,
    '2026-01-01'::date,
    '2026-12-31'::date,
    true,
    NOW()
FROM tenants t
JOIN room_types rt ON rt.tenant_id = t.id
JOIN guest_categories gc ON gc.tenant_id = t.id
WHERE t.code = 'NITC';

-- ============================================
-- 11. NOTIFICATION TEMPLATES
-- ============================================
INSERT INTO notification_templates (id, tenant_id, name, type, subject, body, is_active, created_at)
SELECT 
    uuid_generate_v4(),
    t.id,
    nt.name,
    nt.type,
    nt.subject,
    nt.body,
    true,
    NOW()
FROM tenants t
CROSS JOIN (VALUES
    ('Booking Confirmation', 'Email', 'Booking Confirmed - {{BookingNumber}}', 
     E'Dear {{GuestName}},\n\nYour booking at NIT Calicut Guest House has been confirmed.\n\nBooking Details:\nBooking Number: {{BookingNumber}}\nRoom: {{RoomNumber}}\nCheck-in: {{CheckInDate}}\nCheck-out: {{CheckOutDate}}\nTotal Amount: ₹{{TotalAmount}}\n\nAddress: Guest House "Atithi", West Campus, NIT Calicut, Kozhikode - 673601\nContact: 0495-2286177\n\nBest regards,\nNIT Calicut Guest House'),
    
    ('Booking Pending Approval', 'Email', 'Booking Request Received - {{BookingNumber}}',
     E'Dear {{GuestName}},\n\nYour booking request has been received and is pending approval.\n\nBooking Number: {{BookingNumber}}\nRequested Dates: {{CheckInDate}} to {{CheckOutDate}}\n\nYou will be notified once your booking is approved.\n\nBest regards,\nNIT Calicut Guest House'),
    
    ('Approval Required', 'Email', 'Approval Required - Booking {{BookingNumber}}',
     E'Dear {{ApproverName}},\n\nA new booking requires your approval.\n\nBooking Number: {{BookingNumber}}\nGuest: {{GuestName}}\nOrganization: {{Organization}}\nPurpose: {{Purpose}}\nDates: {{CheckInDate}} to {{CheckOutDate}}\n\nPlease login to approve or reject this booking.\n\nBest regards,\nNIT Calicut Hostel Management System'),
    
    ('Check-in Reminder', 'Email', 'Check-in Reminder - {{BookingNumber}}',
     E'Dear {{GuestName}},\n\nThis is a reminder about your upcoming stay at NIT Calicut Guest House.\n\nCheck-in Date: {{CheckInDate}}\nCheck-in Time: 12:00 PM onwards\nRoom: {{RoomNumber}}\n\nPlease carry a valid ID proof for verification.\n\nContact: 0495-2286177\n\nBest regards,\nNIT Calicut Guest House'),
    
    ('Payment Receipt', 'Email', 'Payment Receipt - {{BookingNumber}}',
     E'Dear {{GuestName}},\n\nThank you for your payment.\n\nPayment Details:\nBooking Number: {{BookingNumber}}\nAmount Paid: ₹{{Amount}}\nPayment Date: {{PaymentDate}}\nTransaction ID: {{TransactionId}}\n\nBest regards,\nNIT Calicut Guest House')
) AS nt(name, type, subject, body)
WHERE t.code = 'NITC';

-- ============================================
-- 12. SYSTEM SETTINGS
-- ============================================
INSERT INTO system_settings (id, tenant_id, setting_key, setting_value, description, created_at)
SELECT 
    uuid_generate_v4(),
    t.id,
    s.setting_key,
    s.setting_value,
    s.description,
    NOW()
FROM tenants t
CROSS JOIN (VALUES
    ('max_advance_booking_days', '90', 'Maximum days in advance a booking can be made'),
    ('min_advance_booking_hours', '24', 'Minimum hours before check-in for online booking'),
    ('cancellation_policy_hours', '48', 'Hours before check-in when free cancellation is allowed'),
    ('cancellation_charge_percent', '50', 'Cancellation charge percentage after free period'),
    ('check_in_time', '12:00', 'Standard check-in time'),
    ('check_out_time', '11:00', 'Standard check-out time'),
    ('late_checkout_charge', '500', 'Late checkout charge in INR'),
    ('gst_rate', '12', 'GST rate percentage for guest house'),
    ('payment_gateway', 'razorpay', 'Default payment gateway'),
    ('email_notifications', 'true', 'Enable email notifications'),
    ('sms_notifications', 'false', 'Enable SMS notifications'),
    ('auto_approval_alumni', 'false', 'Auto approve alumni bookings'),
    ('institution_name', 'National Institute of Technology Calicut', 'Institution full name'),
    ('institution_address', 'NIT Campus P.O 673601, Kozhikode, Kerala, India', 'Institution full address'),
    ('institution_phone', '0495-2286100', 'Institution main phone number'),
    ('guest_house_phone', '0495-2286177', 'Guest house phone number'),
    ('guest_house_email', 'guesthouse@nitc.ac.in', 'Guest house email'),
    ('hostel_office_phone', '0495-2286957', 'Hostel main office phone'),
    ('hostel_office_email', 'arhostels@nitc.ac.in', 'Hostel office email'),
    ('chairperson_cow_email', 'chairperson.cow@nitc.ac.in', 'Chairperson Council of Wardens email')
) AS s(setting_key, setting_value, description)
WHERE t.code = 'NITC';

-- ============================================
-- 13. MESSES (16 messes, 2 vegetarian)
-- ============================================
INSERT INTO messes (id, tenant_id, hostel_id, name, type, capacity, is_vegetarian, meal_timings, contact_phone, created_at)
SELECT 
    uuid_generate_v4(),
    t.id,
    h.id,
    m.name,
    m.type,
    m.capacity,
    m.is_vegetarian,
    m.meal_timings::jsonb,
    m.contact_phone,
    NOW()
FROM tenants t
JOIN hostels h ON h.tenant_id = t.id AND h.code = m.hostel_code
CROSS JOIN (VALUES
    ('A-HOSTEL', 'A Hostel Mess', 'Regular', 200, false, '{"breakfast": "07:30-09:30", "lunch": "12:00-14:00", "snacks": "16:30-17:30", "dinner": "19:00-21:00"}', '0495-2286250'),
    ('MBH-1', 'MBH 1 Mess', 'Regular', 300, false, '{"breakfast": "07:30-09:30", "lunch": "12:00-14:00", "snacks": "16:30-17:30", "dinner": "19:00-21:00"}', '0495-2286251'),
    ('MBH-1', 'MBH 1 Food Court', 'Food Court', 150, false, '{"hours": "08:00-22:00"}', '0495-2286252'),
    ('MBH-2', 'MBH 2 Mess', 'Regular', 300, false, '{"breakfast": "07:30-09:30", "lunch": "12:00-14:00", "snacks": "16:30-17:30", "dinner": "19:00-21:00"}', '0495-2286253'),
    ('MBH-2', 'MBH 2 Vegetarian Mess', 'Vegetarian', 150, true, '{"breakfast": "07:30-09:30", "lunch": "12:00-14:00", "snacks": "16:30-17:30", "dinner": "19:00-21:00"}', '0495-2286254'),
    ('LH', 'Ladies Hostel Mess 1', 'Regular', 200, false, '{"breakfast": "07:30-09:30", "lunch": "12:00-14:00", "snacks": "16:30-17:30", "dinner": "19:00-21:00"}', '0495-2286260'),
    ('LH', 'Ladies Hostel Mess 2 (Veg)', 'Vegetarian', 150, true, '{"breakfast": "07:30-09:30", "lunch": "12:00-14:00", "snacks": "16:30-17:30", "dinner": "19:00-21:00"}', '0495-2286261'),
    ('LH', 'Ladies Hostel Night Canteen', 'Canteen', 50, false, '{"hours": "21:00-01:00"}', '0495-2286262'),
    ('MHL', 'MHL Mess', 'Regular', 400, false, '{"breakfast": "07:30-09:30", "lunch": "12:00-14:00", "snacks": "16:30-17:30", "dinner": "19:00-21:00"}', '0495-2286263')
) AS m(hostel_code, name, type, capacity, is_vegetarian, meal_timings, contact_phone)
WHERE t.code = 'NITC';

-- ============================================
-- COMPLETION MESSAGE
-- ============================================
DO $$
BEGIN
    RAISE NOTICE '';
    RAISE NOTICE '============================================';
    RAISE NOTICE 'NITC Hostel Management System - Seed Data';
    RAISE NOTICE 'Based on: https://nitc.ac.in/hostels/overview';
    RAISE NOTICE '============================================';
    RAISE NOTICE '';
    RAISE NOTICE 'Data Summary:';
    RAISE NOTICE '- 1 Tenant (NIT Calicut)';
    RAISE NOTICE '- 8 Roles';
    RAISE NOTICE '- 15+ Users (Wardens, Admins, Staff)';
    RAISE NOTICE '- 15 Hostels (11 Boys, 3 Girls, 1 Guest House)';
    RAISE NOTICE '- 8 Room Types';
    RAISE NOTICE '- 128+ Rooms (sample data)';
    RAISE NOTICE '- 10 Guest Categories';
    RAISE NOTICE '- 10 Sample Guests';
    RAISE NOTICE '- 3 Sample Bookings';
    RAISE NOTICE '- Tariffs and Settings configured';
    RAISE NOTICE '';
    RAISE NOTICE 'Hostel Statistics (as per NITC website):';
    RAISE NOTICE '- Total Students Capacity: ~6800';
    RAISE NOTICE '- Boys Hostels: 11 (capacity ~4800)';
    RAISE NOTICE '- Girls Hostels: 3 (capacity ~2000)';
    RAISE NOTICE '- Guest House: 18 rooms';
    RAISE NOTICE '- Total Messes: 16 (2 vegetarian)';
    RAISE NOTICE '';
    RAISE NOTICE 'Default Login Credentials:';
    RAISE NOTICE '  Email: admin@nitc.ac.in';
    RAISE NOTICE '  Password: Admin@123';
    RAISE NOTICE '';
    RAISE NOTICE 'Key Contacts:';
    RAISE NOTICE '  Chairperson CoW: chairperson.cow@nitc.ac.in';
    RAISE NOTICE '  AR Hostels: arhostels@nitc.ac.in';
    RAISE NOTICE '  Superintendent: superintendent.hostels@nitc.ac.in';
    RAISE NOTICE '  Guest House: guesthouse@nitc.ac.in (0495-2286177)';
    RAISE NOTICE '';
    RAISE NOTICE 'Seed data insertion completed successfully!';
END $$;
