-- ============================================================================
-- Add Missing Columns to Hostels Table for Hierarchy Page
-- Database: PostgreSQL
-- Date: 2026-02-08
-- Purpose: Add campus, convener_id columns that exist in code but not in DB
-- ============================================================================

-- Step 1: Add campus column (enum: 1=Central, 2=West, 3=WestLadies)
ALTER TABLE hostels 
ADD COLUMN IF NOT EXISTS campus INTEGER;

-- Step 2: Add convener_id column (references users table)
ALTER TABLE hostels 
ADD COLUMN IF NOT EXISTS convener_id UUID;

-- Step 3: Add foreign key constraint for convener_id
ALTER TABLE hostels 
ADD CONSTRAINT IF NOT EXISTS fk_hostels_convener 
FOREIGN KEY (convener_id) REFERENCES users(id) ON DELETE SET NULL;

-- Step 4: Create index on campus for better query performance
CREATE INDEX IF NOT EXISTS idx_hostels_campus ON hostels(campus);

-- Step 5: Create index on convener_id
CREATE INDEX IF NOT EXISTS idx_hostels_convener ON hostels(convener_id);

-- Verification query
SELECT 
    column_name, 
    data_type, 
    is_nullable,
    column_default
FROM information_schema.columns
WHERE table_name = 'hostels' 
  AND column_name IN ('campus', 'convener_id', 'warden_id', 'caretaker_id')
ORDER BY ordinal_position;

-- Check current state
SELECT 
    id, 
    code, 
    name, 
    campus, 
    convener_id, 
    warden_id, 
    caretaker_id 
FROM hostels 
ORDER BY name 
LIMIT 20;
