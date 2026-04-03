-- Migration: Add canlogin column to users table
-- Date: 2026-04-03
-- Purpose: Allow external staff who cannot login but appear in faculty lookups

-- Add the canlogin column with default TRUE (all existing users can login)
ALTER TABLE users ADD COLUMN IF NOT EXISTS canlogin BOOLEAN DEFAULT TRUE;

-- Ensure all existing users have canlogin set to TRUE
UPDATE users SET canlogin = TRUE WHERE canlogin IS NULL;

-- Add comment for documentation
COMMENT ON COLUMN users.canlogin IS 'Whether the user can login to the system. FALSE for external staff who only appear in faculty lookups.';
