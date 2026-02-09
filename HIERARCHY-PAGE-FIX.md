# Hierarchy Page Fix - Production Issue

## Problem
The Hierarchy page at `nitchostel.in/hierarchy` shows:
- ✅ 1 Campus
- ❌ 0 Conveners (should show 3)
- ❌ 0 Wardens (should show ~27)
- ❌ 0 Caretakers (should show ~9)
- ❌ "Other / Unassigned" with 17 hostels (should be grouped by campus)

## Root Cause
Production database hostels are missing:
1. **`campus` field** → all hostels show as "Unassigned"
2. **`convener_id` field** → no conveners displayed
3. Possibly missing `warden_id`/`caretaker_id` linkages

## Solution

### Option 1: Run SQL Fix Script (Fastest)
1. Connect to production PostgreSQL database
2. Run the script: `database/migrations/fix-hierarchy-data.sql`
3. Verify with the verification query at the end of the script
4. Refresh the hierarchy page

### Option 2: Use Admin UI (If available)
1. Go to Hostels management page
2. Edit each hostel and set:
   - **Campus**: Central, West, or WestLadies
   - **Convener** (based on campus):
     - Central → Dr. Basil Kuriachen
     - West → Dr. Suresh Kumar Nadupuri  
     - WestLadies → Dr. Lintu Rajan
   - **Warden** and **Caretaker** if missing

### Campus Grouping Guide

**Central Campus (campus = 0):**
- A, B, C, D, E Hostels
- PG Hostel 1 & 2
- MBH 1 & 2
- GHL, RSH
- **Convener**: Dr. Basil Kuriachen

**West Campus - Boys (campus = 1):**
- Guest House
- Atithi
- Any guest accommodations
- **Convener**: Dr. Suresh Kumar Nadupuri

**West Campus - Ladies (campus = 2):**
- Ladies Hostel
- MHL (if exists)
- **Convener**: Dr. Lintu Rajan

## Verification

After running the fix, the Hierarchy page should show:
- ✅ 3 Campuses (Central, West, WestLadies)
- ✅ 3 Conveners (one per campus)
- ✅ Multiple Wardens (assigned to specific hostels)
- ✅ Multiple Caretakers (assigned to specific hostels)
- ✅ Hostels grouped by campus (no more "Unassigned")

## Technical Details

The issue is in the database schema. The `hostels` table has these nullable fields:
- `campus` (int) - enum: 0=Central, 1=West, 2=WestLadies
- `convener_id` (uuid) - references users table
- `warden_id` (uuid) - references users table  
- `caretaker_id` (uuid) - references users table

The frontend `HierarchyPage.tsx` groups hostels by campus and displays conveners/wardens/caretakers. When these fields are NULL, nothing renders.

## Next Steps

1. Run the fix script immediately
2. Test the hierarchy page
3. If wardens/caretakers still missing, run the warden assignment query (see fix script comments)
4. Consider preventing future issues by:
   - Making `campus` field required (NOT NULL) with default value
   - Adding validation in the UI when creating hostels
   - Auto-assigning conveners based on selected campus
