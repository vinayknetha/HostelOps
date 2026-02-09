-- ============================================================================
-- Fix Hierarchy Page Data - Add Campus and Convener assignments
-- Database: PostgreSQL
-- Date: 2026-02-08
-- Purpose: Update hostels with proper Campus grouping and Convener assignments
-- Issue: Hierarchy page not loading - showing 0 Conveners, 0 Wardens, 0 Caretakers
-- Root Cause: Missing campus enumeration and convener_id assignments
-- ============================================================================

-- USAGE INSTRUCTIONS:
-- 1. Connect to production database (PostgreSQL)
-- 2. Run verification query first to see current state
-- 3. Run the UPDATE statements
-- 4. Run verification query again to confirm changes
-- 5. Reload the hierarchy page in browser

-- First, let's check what hostels exist and their current state
-- SELECT id, name, code, campus, convener_id, warden_id, caretaker_id FROM hostels ORDER BY name;

-- ============================================================================
-- Step 1: Update Campus field for Central Campus hostels
-- Based on NITC structure: A, B, C, D, E Hostels, PG Hostels 1 & 2, MBH 1 & 2, GHL, RSH
-- Campus enum: 1=Central, 2=West, 3=WestLadies (matches C# enum)
-- ============================================================================
UPDATE hostels
SET campus = 1  -- Campus.Central = 1
WHERE (
    UPPER(code) IN ('AHOSTEL', 'BHOSTEL', 'CHOSTEL', 'DHOSTEL', 'EHOSTEL', 
                    'PGHOSTEL1', 'PGHOSTEL2', 'MBH1', 'MBH2', 'GHL', 'RSH',
                    'A', 'B', 'C', 'D', 'E')
    OR UPPER(name) LIKE '%A HOSTEL%'
    OR UPPER(name) LIKE '%B HOSTEL%'
    OR UPPER(name) LIKE '%C HOSTEL%'
    OR UPPER(name) LIKE '%D HOSTEL%'
    OR UPPER(name) LIKE '%E HOSTEL%'
    OR UPPER(name) LIKE '%PG HOSTEL%'
    OR UPPER(name) LIKE '%MBH%'
)
AND (campus IS NULL OR campus != 1);

-- ============================================================================
-- Step 2: Update Campus field for West Campus (Boys) hostels
-- West Campus includes: Guest House "Atithi", other guest accommodations
-- ============================================================================
UPDATE hostels
SET campus = 2  -- Campus.West = 2
WHERE (
    UPPER(code) IN ('GUESTHOUSE', 'ATITHI', 'GH', 'ATITHIGH')
    OR UPPER(name) LIKE '%GUEST HOUSE%'
    OR UPPER(name) LIKE '%ATITHI%'
)
AND (campus IS NULL OR campus != 2);

-- ============================================================================
-- Step 3: Update Campus field for West Campus (Ladies) hostels
-- Ladies Hostel in West Campus
-- ============================================================================
UPDATE hostels
SET campus = 3  -- Campus.WestLadies = 3
WHERE (
    UPPER(code) IN ('LH', 'LADIESHOSTEL', 'MHL', 'WLH')
    OR UPPER(name) LIKE '%LADIES%'
    OR UPPER(name) LIKE '%GIRLS%'
)
AND (campus IS NULL OR campus != 3);

-- ============================================================================
-- Step 4: Set Convener for Central Campus
-- Find Dr. Basil Kuriachen's ID and set as Central Campus convener
-- ============================================================================
UPDATE hostels
SET convener_id = (
    SELECT id FROM users 
    WHERE email = 'basil@nitc.ac.in' 
       OR email = 'basilk@nitc.ac.in'
       OR email ILIKE '%basil%kuriachen%'
    LIMIT 1
)
WHERE campus = 1  -- Central Campus
  AND convener_id IS NULL
  AND EXISTS (SELECT 1 FROM users WHERE email ILIKE '%basil%');

-- ============================================================================
-- Step 5: Set Convener for West Campus (Boys)
-- Find Dr. Suresh Kumar Nadupuri's ID and set as West Campus convener
-- ============================================================================
UPDATE hostels
SET convener_id = (
    SELECT id FROM users 
    WHERE email = 'sureshkumar@nitc.ac.in' 
       OR email ILIKE '%suresh%nadupuri%'
    LIMIT 1
)
WHERE campus = 2  -- West Campus
  AND convener_id IS NULL
  AND EXISTS (SELECT 1 FROM users WHERE email ILIKE '%suresh%nadupuri%');

-- ============================================================================
-- Step 6: Set Convener for West Campus (Ladies)
-- Find Dr. Lintu Rajan's ID and set as West Campus Ladies convener
-- ============================================================================
UPDATE hostels
SET convener_id = (
    SELECT id FROM users 
    WHERE email = 'lintu@nitc.ac.in'
       OR email ILIKE '%lintu%rajan%'
    LIMIT 1
)
WHERE campus = 3  -- West Campus Ladies
  AND convener_id IS NULL
  AND EXISTS (SELECT 1 FROM users WHERE email ILIKE '%lintu%');

-- ============================================================================
-- Step 7: Verification Query - Run this to check the results
-- ============================================================================
SELECT 
    h.code,
    h.name,
    CASE h.campus 
        WHEN 1 THEN 'Central'
        WHEN 2 THEN 'West'
        WHEN 3 THEN 'WestLadies'
        ELSE 'Unassigned'
    END as campus_name,
    w.full_name as warden_name,
    c.full_name as caretaker_name,
    conv.full_name as convener_name
FROM hostels h
LEFT JOIN users w ON h.warden_id = w.id
LEFT JOIN users c ON h.caretaker_id = c.id
LEFT JOIN users conv ON h.convener_id = conv.id
ORDER BY h.campus, h.name;

-- ============================================================================
-- Summary Report
-- ============================================================================
SELECT 
    'Total Hostels' as metric,
    COUNT(*) as count
FROM hostels
UNION ALL
SELECT 
    'Hostels with Campus',
    COUNT(*) 
FROM hostels 
WHERE campus IS NOT NULL
UNION ALL
SELECT 
    'Hostels with Warden',
    COUNT(*) 
FROM hostels 
WHERE warden_id IS NOT NULL
UNION ALL
SELECT 
    'Hostels with Caretaker',
    COUNT(*) 
FROM hostels 
WHERE caretaker_id IS NOT NULL
UNION ALL
SELECT 
    'Hostels with Convener',
    COUNT(*) 
FROM hostels 
WHERE convener_id IS NOT NULL;
