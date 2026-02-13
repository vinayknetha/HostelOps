#!/usr/bin/env node
/**
 * Migration script: Update hostel data with verified floor-level counts
 * from the Hostel-Data-Collection-Updated.xlsx spreadsheet.
 *
 * Idempotent — safe to re-run. Updates:
 *   1. hostels table: totalrooms, totalbeds, description
 *   2. buildings table: totalrooms per building
 *   3. hostelfloors table: roomcount per floor
 *   4. Rebuilds building/floor structure for hostels where it changed
 *
 * Usage:  DATABASE_URL=postgres://... node migrate-verified-data.mjs
 */

import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// ============================================================
// 1. Hostel-level totals
// ============================================================
const HOSTEL_UPDATES = [
  {
    code: 'GH', totalRooms: 229, totalBeds: 236,
    description: 'Central Campus boys hostel. 4 floors (GF:44, 1F:70, 2F:72, 3F:43). 229 rooms: 213 student + 16 special. Facilities: WiFi, water purifier, CCTV, gym, common room.',
  },
  {
    code: 'A-HOSTEL', totalRooms: 141, totalBeds: 344,
    description: 'Central Campus boys hostel (1960s REC era + 2004 extension). 3 floors (GF:48, 1F:47, 2F:46). 141 rooms: triple, double, attached. Capacity ~344 beds.',
  },
  {
    code: 'B-HOSTEL', totalRooms: 141, totalBeds: 359,
    description: 'Central Campus boys hostel. 3 floors (GF:48, 1F:47, 2F:46). 141 rooms: triple, double, attached. Common: water purifier, geyser, washing machine, CCTV, gym.',
  },
  {
    code: 'C-HOSTEL', totalRooms: 141, totalBeds: 350,
    description: 'Central Campus boys hostel. 3 floors (GF:48, 1F:47, 2F:46). 141 rooms: triple, double, attached. Common: water purifier, washing machine, CCTV, basketball ground.',
  },
  {
    code: 'D-HOSTEL', totalRooms: 190, totalBeds: 171,
    description: 'Central Campus boys hostel. 3 floors (GF:60, 1F:66, 2F:64). 190 rooms: single + attached. 171 student beds. Common: water purifier, geyser, CCTV, common room.',
  },
  {
    code: 'E-HOSTEL', totalRooms: 189, totalBeds: 172,
    description: 'Central Campus boys hostel. 3 floors (GF:57, 1F:66, 2F:66). 189 rooms: single + attached. 172 student beds. Common: water purifier, CCTV, lift, common room.',
  },
  {
    code: 'F-HOSTEL', totalRooms: 210, totalBeds: 205,
    description: 'Central Campus boys hostel. 2 buildings (F1:104, F2:106), 3 floors each. 210 rooms (mostly single). Common: WiFi, water purifier, CCTV, security, incinerator.',
  },
  {
    code: 'PG-I', totalRooms: 170, totalBeds: 170,
    description: 'Central Campus PG hostel. 3 floors (GF:59, 1F:56, 2F:55). 170 rooms: single + attached. Common: water purifier, geyser, housekeeping.',
  },
  {
    code: 'PG-II', totalRooms: 129, totalBeds: 129,
    description: 'Central Campus PG hostel. 3 floors (GF:42, 1F:44, 2F:43). 129 rooms: single, attached AC, attached non-AC. Common: water purifier, geyser, common room.',
  },
  {
    code: 'MBH-1', totalRooms: 435, totalBeds: 435,
    description: 'West Campus MHB-I. 3 buildings (B1:149, B2:145, B3:141), 8 floors each. 435 single rooms with shared bathroom. Common: LAN, water purifier, geyser, CCTV, lift, gym, laundry.',
  },
  {
    code: 'MBH-2', totalRooms: 1602, totalBeds: 3204,
    description: 'West Campus MHB-II. 7 blocks (A:590, B:112, C:96, D:190, E:96, F:96, G:422). All double occupancy. Common: WiFi, CCTV, gym, study room, TV room, indoor sports.',
  },
  {
    code: 'LH', totalRooms: 345, totalBeds: 518,
    description: 'West Campus ladies hostel. 4 blocks + recreation (B1:44, B2:74, B3:172, B4:48, REC:7). 345 rooms: mixed single/double/four-seated. Guest rooms, library, gym.',
  },
  {
    code: 'MHL', totalRooms: 516, totalBeds: 1018,
    description: 'West Campus mega ladies hostel (MLH). 9 floors (GF:40, 1F:62..8F:16). 494 double student rooms + 22 special. 1018 beds. Common: WiFi, water purifier, recreation, CCTV, lift, 2 mess halls.',
  },
  {
    code: 'MBA-HOSTEL', totalRooms: 219, totalBeds: 407,
    description: 'West Campus ladies hostel. 4 buildings (Entrance:19, A:64, B:64, C:72). 219 rooms: double + single (intl). A Block 4F = International Hostel. Common: WiFi, laundry, CCTV, security.',
  },
];

// ============================================================
// 2. Building/floor structure (same as seed-buildings.mjs)
// ============================================================
const HOSTEL_BUILDINGS = [
  {
    hostelCode: 'GH',
    buildings: [
      { code: 'G', name: 'G Hostel', totalRooms: 229, floors: [
        { num: 0, name: 'Ground Floor', rooms: 44 }, { num: 1, name: 'First Floor', rooms: 70 },
        { num: 2, name: 'Second Floor', rooms: 72 }, { num: 3, name: 'Third Floor', rooms: 43 },
      ]},
    ],
  },
  {
    hostelCode: 'F-HOSTEL',
    buildings: [
      { code: 'F1', name: 'F1 Block', totalRooms: 104, floors: [
        { num: 0, name: 'Ground Floor', rooms: 33 }, { num: 1, name: 'First Floor', rooms: 36 }, { num: 2, name: 'Second Floor', rooms: 35 },
      ]},
      { code: 'F2', name: 'F2 Block', totalRooms: 106, floors: [
        { num: 0, name: 'Ground Floor', rooms: 34 }, { num: 1, name: 'First Floor', rooms: 36 }, { num: 2, name: 'Second Floor', rooms: 36 },
      ]},
    ],
  },
  {
    hostelCode: 'A-HOSTEL',
    buildings: [
      { code: 'A', name: 'A Hostel', totalRooms: 141, floors: [
        { num: 0, name: 'Ground Floor', rooms: 48 }, { num: 1, name: 'First Floor', rooms: 47 },
        { num: 2, name: 'Second Floor', rooms: 46 },
      ]},
    ],
  },
  {
    hostelCode: 'B-HOSTEL',
    buildings: [
      { code: 'B', name: 'B Hostel', totalRooms: 141, floors: [
        { num: 0, name: 'Ground Floor', rooms: 48 }, { num: 1, name: 'First Floor', rooms: 47 }, { num: 2, name: 'Second Floor', rooms: 46 },
      ]},
    ],
  },
  {
    hostelCode: 'C-HOSTEL',
    buildings: [
      { code: 'C', name: 'C Hostel', totalRooms: 141, floors: [
        { num: 0, name: 'Ground Floor', rooms: 48 }, { num: 1, name: 'First Floor', rooms: 47 }, { num: 2, name: 'Second Floor', rooms: 46 },
      ]},
    ],
  },
  {
    hostelCode: 'PG-I',
    buildings: [
      { code: 'PG1', name: 'PG1 Hostel', totalRooms: 170, floors: [
        { num: 0, name: 'Ground Floor', rooms: 59 }, { num: 1, name: 'First Floor', rooms: 56 }, { num: 2, name: 'Second Floor', rooms: 55 },
      ]},
    ],
  },
  {
    hostelCode: 'PG-II',
    buildings: [
      { code: 'PG2', name: 'PG2 Hostel', totalRooms: 129, floors: [
        { num: 0, name: 'Ground Floor', rooms: 42 }, { num: 1, name: 'First Floor', rooms: 44 }, { num: 2, name: 'Second Floor', rooms: 43 },
      ]},
    ],
  },
  {
    hostelCode: 'D-HOSTEL',
    buildings: [
      { code: 'D', name: 'D Hostel', totalRooms: 190, floors: [
        { num: 0, name: 'Ground Floor', rooms: 60 }, { num: 1, name: 'First Floor', rooms: 66 }, { num: 2, name: 'Second Floor', rooms: 64 },
      ]},
    ],
  },
  {
    hostelCode: 'E-HOSTEL',
    buildings: [
      { code: 'E', name: 'E Hostel', totalRooms: 189, floors: [
        { num: 0, name: 'Ground Floor', rooms: 57 }, { num: 1, name: 'First Floor', rooms: 66 }, { num: 2, name: 'Second Floor', rooms: 66 },
      ]},
    ],
  },
  {
    hostelCode: 'MBH-2',
    buildings: [
      { code: 'A', name: 'Block A', totalRooms: 590, floors: [
        { num: 0, name: 'Ground Floor', rooms: 64 }, { num: 1, name: 'Floor 1', rooms: 64 },
        { num: 2, name: 'Floor 2', rooms: 66 }, { num: 3, name: 'Floor 3', rooms: 66 },
        { num: 4, name: 'Floor 4', rooms: 66 }, { num: 5, name: 'Floor 5', rooms: 66 },
        { num: 6, name: 'Floor 6', rooms: 66 }, { num: 7, name: 'Floor 7', rooms: 66 },
        { num: 8, name: 'Floor 8', rooms: 66 },
      ]},
      { code: 'B', name: 'Block B', totalRooms: 112, floors: [
        { num: 0, name: 'Ground Floor', rooms: 16 }, { num: 1, name: 'Floor 1', rooms: 16 },
        { num: 2, name: 'Floor 2', rooms: 16 }, { num: 3, name: 'Floor 3', rooms: 16 },
        { num: 4, name: 'Floor 4', rooms: 16 }, { num: 5, name: 'Floor 5', rooms: 16 },
        { num: 6, name: 'Floor 6', rooms: 16 },
      ]},
      { code: 'C', name: 'Block C', totalRooms: 96, floors: [
        { num: 0, name: 'Ground Floor', rooms: 16 }, { num: 1, name: 'Floor 1', rooms: 16 },
        { num: 2, name: 'Floor 2', rooms: 16 }, { num: 3, name: 'Floor 3', rooms: 16 },
        { num: 4, name: 'Floor 4', rooms: 16 }, { num: 5, name: 'Floor 5', rooms: 16 },
      ]},
      { code: 'D', name: 'Block D', totalRooms: 190, floors: [
        { num: 0, name: 'Ground Floor', rooms: 22 }, { num: 1, name: 'Floor 1', rooms: 28 },
        { num: 2, name: 'Floor 2', rooms: 28 }, { num: 3, name: 'Floor 3', rooms: 28 },
        { num: 4, name: 'Floor 4', rooms: 28 }, { num: 5, name: 'Floor 5', rooms: 28 },
        { num: 6, name: 'Floor 6', rooms: 28 },
      ]},
      { code: 'E', name: 'Block E', totalRooms: 96, floors: [
        { num: 0, name: 'Ground Floor', rooms: 16 }, { num: 1, name: 'Floor 1', rooms: 16 },
        { num: 2, name: 'Floor 2', rooms: 16 }, { num: 3, name: 'Floor 3', rooms: 16 },
        { num: 4, name: 'Floor 4', rooms: 16 }, { num: 5, name: 'Floor 5', rooms: 16 },
      ]},
      { code: 'F', name: 'Block F', totalRooms: 96, floors: [
        { num: 0, name: 'Ground Floor', rooms: 16 }, { num: 1, name: 'Floor 1', rooms: 16 },
        { num: 2, name: 'Floor 2', rooms: 16 }, { num: 3, name: 'Floor 3', rooms: 16 },
        { num: 4, name: 'Floor 4', rooms: 16 }, { num: 5, name: 'Floor 5', rooms: 16 },
      ]},
      { code: 'G', name: 'Block G', totalRooms: 422, floors: [
        { num: 0, name: 'Ground Floor', rooms: 59 }, { num: 1, name: 'Floor 1', rooms: 67 },
        { num: 2, name: 'Floor 2', rooms: 70 }, { num: 3, name: 'Floor 3', rooms: 70 },
        { num: 4, name: 'Floor 4', rooms: 70 }, { num: 5, name: 'Floor 5', rooms: 70 },
        { num: 6, name: 'Floor 6', rooms: 16 },
      ]},
    ],
  },
  {
    hostelCode: 'MBH-1',
    buildings: [
      { code: 'B1', name: 'Block 1', totalRooms: 149, floors: [
        { num: 0, name: 'Ground Floor', rooms: 19 }, { num: 1, name: 'Floor 1', rooms: 19 },
        { num: 2, name: 'Floor 2', rooms: 23 }, { num: 3, name: 'Floor 3', rooms: 26 },
        { num: 4, name: 'Floor 4', rooms: 28 }, { num: 5, name: 'Floor 5', rooms: 22 },
        { num: 6, name: 'Floor 6', rooms: 8 }, { num: 7, name: 'Floor 7', rooms: 4 },
      ]},
      { code: 'B2', name: 'Block 2', totalRooms: 145, floors: [
        { num: 0, name: 'Ground Floor', rooms: 17 }, { num: 1, name: 'Floor 1', rooms: 19 },
        { num: 2, name: 'Floor 2', rooms: 23 }, { num: 3, name: 'Floor 3', rooms: 26 },
        { num: 4, name: 'Floor 4', rooms: 28 }, { num: 5, name: 'Floor 5', rooms: 22 },
        { num: 6, name: 'Floor 6', rooms: 7 }, { num: 7, name: 'Floor 7', rooms: 3 },
      ]},
      { code: 'B3', name: 'Block 3', totalRooms: 141, floors: [
        { num: 0, name: 'Ground Floor', rooms: 13 }, { num: 1, name: 'Floor 1', rooms: 17 },
        { num: 2, name: 'Floor 2', rooms: 26 }, { num: 3, name: 'Floor 3', rooms: 27 },
        { num: 4, name: 'Floor 4', rooms: 27 }, { num: 5, name: 'Floor 5', rooms: 22 },
        { num: 6, name: 'Floor 6', rooms: 7 }, { num: 7, name: 'Floor 7', rooms: 2 },
      ]},
    ],
  },
  {
    hostelCode: 'MBA-HOSTEL',
    buildings: [
      { code: 'ENT', name: 'Entrance Building', totalRooms: 19, floors: [
        { num: 0, name: 'Ground Floor', rooms: 2 }, { num: 1, name: 'First Floor', rooms: 13 },
        { num: 2, name: 'Second Floor', rooms: 4 },
      ]},
      { code: 'A', name: 'A Block', totalRooms: 64, floors: [
        { num: 0, name: 'Ground Floor', rooms: 0 }, { num: 1, name: 'First Floor', rooms: 16 },
        { num: 2, name: 'Second Floor', rooms: 16 }, { num: 3, name: 'Third Floor', rooms: 16 },
        { num: 4, name: 'Fourth Floor', rooms: 16 },
      ]},
      { code: 'B', name: 'B Block', totalRooms: 64, floors: [
        { num: 0, name: 'Ground Floor', rooms: 16 }, { num: 1, name: 'First Floor', rooms: 16 },
        { num: 2, name: 'Second Floor', rooms: 16 }, { num: 3, name: 'Third Floor', rooms: 16 },
      ]},
      { code: 'C', name: 'C Block', totalRooms: 72, floors: [
        { num: 0, name: 'Ground Floor', rooms: 18 }, { num: 1, name: 'First Floor', rooms: 18 },
        { num: 2, name: 'Second Floor', rooms: 18 }, { num: 3, name: 'Third Floor', rooms: 18 },
      ]},
    ],
  },
  {
    hostelCode: 'MHL',
    buildings: [
      { code: 'MLH', name: 'MLH', totalRooms: 516, floors: [
        { num: 0, name: 'Ground Floor', rooms: 40 }, { num: 1, name: 'Floor 1', rooms: 62 },
        { num: 2, name: 'Floor 2', rooms: 63 }, { num: 3, name: 'Floor 3', rooms: 67 },
        { num: 4, name: 'Floor 4', rooms: 67 }, { num: 5, name: 'Floor 5', rooms: 67 },
        { num: 6, name: 'Floor 6', rooms: 67 }, { num: 7, name: 'Floor 7', rooms: 67 },
        { num: 8, name: 'Floor 8', rooms: 16 },
      ]},
    ],
  },
  {
    hostelCode: 'LH',
    buildings: [
      { code: 'B1', name: 'Block 1', totalRooms: 44, floors: [
        { num: 0, name: 'Ground Floor', rooms: 13 }, { num: 1, name: 'First Floor', rooms: 16 },
        { num: 2, name: 'Second Floor', rooms: 15 },
      ]},
      { code: 'B2', name: 'Block 2', totalRooms: 74, floors: [
        { num: 0, name: 'Ground Floor', rooms: 24 }, { num: 1, name: 'First Floor', rooms: 25 },
        { num: 2, name: 'Second Floor', rooms: 25 },
      ]},
      { code: 'B3', name: 'Block 3', totalRooms: 172, floors: [
        { num: 0, name: 'Ground Floor', rooms: 18 }, { num: 1, name: 'First Floor', rooms: 51 },
        { num: 2, name: 'Second Floor', rooms: 51 }, { num: 3, name: 'Third Floor', rooms: 52 },
      ]},
      { code: 'B4', name: 'Block 4', totalRooms: 48, floors: [
        { num: 0, name: 'Ground Floor', rooms: 2 }, { num: 1, name: 'First Floor', rooms: 18 },
        { num: 2, name: 'Second Floor', rooms: 15 }, { num: 3, name: 'Third Floor', rooms: 13 },
      ]},
      { code: 'REC', name: 'Recreation Block', totalRooms: 7, floors: [
        { num: 0, name: 'Ground Floor', rooms: 4 }, { num: 1, name: 'First Floor', rooms: 3 },
      ]},
    ],
  },
];

// ============================================================
// Helper: distribute totalBeds proportionally across floors
// ============================================================
function computeFloorBedCounts(hostelDef, totalBeds, totalRooms) {
  const allFloors = hostelDef.buildings.flatMap(b => b.floors);
  if (totalRooms === 0 || totalBeds === 0 || allFloors.length === 0) {
    allFloors.forEach(f => { f.beds = 0; });
    return;
  }
  const ratio = totalBeds / totalRooms;
  let remaining = totalBeds;
  for (let i = 0; i < allFloors.length; i++) {
    if (i === allFloors.length - 1) {
      allFloors[i].beds = remaining; // last floor gets remainder to ensure exact sum
    } else {
      allFloors[i].beds = Math.round(allFloors[i].rooms * ratio);
      remaining -= allFloors[i].beds;
    }
  }
}

// ============================================================
// Migration logic
// ============================================================

async function migrate() {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    console.log('Starting verified data migration...\n');

    // ---- Step 0: Ensure bedcount column exists ----
    await client.query(`
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='hostelfloors' AND column_name='bedcount') THEN
          ALTER TABLE hostelfloors ADD COLUMN bedcount INTEGER DEFAULT 0;
        END IF;
      END $$;
    `);
    console.log('=== Step 0: Ensured bedcount column exists ===\n');

    // ---- Step 1: Update hostel totals ----
    console.log('=== Step 1: Updating hostel totals ===');
    for (const h of HOSTEL_UPDATES) {
      const res = await client.query(
        `UPDATE hostels SET totalrooms = $1, totalbeds = $2, description = $3
         WHERE hostelcode = $4 AND isactive = true`,
        [h.totalRooms, h.totalBeds, h.description, h.code]
      );
      if (res.rowCount > 0) {
        console.log(`  OK: ${h.code} -> rooms=${h.totalRooms}, beds=${h.totalBeds}`);
      } else {
        console.log(`  SKIP: ${h.code} not found`);
      }
    }

    // ---- Step 2: Rebuild buildings and floors (with bedcount) ----
    console.log('\n=== Step 2: Rebuilding buildings & floors ===');

    // Pre-compute bed counts for each hostel's floors
    const updatesMap = Object.fromEntries(HOSTEL_UPDATES.map(h => [h.code, h]));
    for (const hostelDef of HOSTEL_BUILDINGS) {
      const upd = updatesMap[hostelDef.hostelCode];
      if (upd) {
        computeFloorBedCounts(hostelDef, upd.totalBeds, upd.totalRooms);
      }
    }

    for (const hostelDef of HOSTEL_BUILDINGS) {
      const hostel = await client.query(
        'SELECT hostelid, tenantid FROM hostels WHERE hostelcode = $1 AND isactive = true',
        [hostelDef.hostelCode]
      );
      if (hostel.rows.length === 0) {
        console.log(`  SKIP: ${hostelDef.hostelCode} not found`);
        continue;
      }

      const { hostelid, tenantid } = hostel.rows[0];

      // Delete existing floors and buildings for this hostel
      await client.query('DELETE FROM hostelfloors WHERE hostelid = $1', [hostelid]);
      await client.query('DELETE FROM buildings WHERE hostelid = $1', [hostelid]);

      // Recreate buildings and floors
      for (let bi = 0; bi < hostelDef.buildings.length; bi++) {
        const bDef = hostelDef.buildings[bi];
        const bResult = await client.query(
          `INSERT INTO buildings (buildingid, tenantid, hostelid, buildingname, buildingcode, buildingtype, totalrooms, displayorder, isactive, createdat)
           VALUES (gen_random_uuid(), $1, $2, $3, $4, 'RCC Concrete', $5, $6, true, NOW()) RETURNING buildingid`,
          [tenantid, hostelid, bDef.name, bDef.code, bDef.totalRooms || 0, bi]
        );
        const buildingId = bResult.rows[0].buildingid;

        for (let fi = 0; fi < bDef.floors.length; fi++) {
          const fDef = bDef.floors[fi];
          await client.query(
            `INSERT INTO hostelfloors (id, tenantid, hostelid, buildingid, floornumber, floorname, roomcount, bedcount, displayorder, isactive, createdat)
             VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, true, NOW())`,
            [tenantid, hostelid, buildingId, fDef.num, fDef.name, fDef.rooms || 0, fDef.beds || 0, fi]
          );
        }
      }

      const totalFloors = hostelDef.buildings.reduce((s, b) => s + b.floors.length, 0);
      const totalBedCheck = hostelDef.buildings.reduce((s, b) => s + b.floors.reduce((s2, f) => s2 + (f.beds || 0), 0), 0);
      console.log(`  OK: ${hostelDef.hostelCode} -> ${hostelDef.buildings.length} building(s), ${totalFloors} floor(s), ${totalBedCheck} beds`);
    }

    await client.query('COMMIT');
    console.log('\nMigration complete!');

    // ---- Verification queries ----
    console.log('\n=== Verification ===');

    // Check stored hostel totals vs calculated from floor data
    const hostelsCheck = await client.query(`
      SELECT h.hostelcode, h.totalrooms, h.totalbeds,
        COALESCE((SELECT SUM(f.roomcount) FROM hostelfloors f JOIN buildings b ON f.buildingid = b.buildingid WHERE b.hostelid = h.hostelid AND f.isactive = true AND b.isactive = true), 0) AS calc_rooms,
        COALESCE((SELECT SUM(f.bedcount) FROM hostelfloors f JOIN buildings b ON f.buildingid = b.buildingid WHERE b.hostelid = h.hostelid AND f.isactive = true AND b.isactive = true), 0) AS calc_beds
      FROM hostels h WHERE h.isactive = true ORDER BY h.hostelcode
    `);
    console.log('\nHostel totals (stored vs calculated from floors):');
    for (const row of hostelsCheck.rows) {
      const roomMatch = Number(row.totalrooms) === Number(row.calc_rooms) ? 'OK' : 'MISMATCH';
      const bedMatch = Number(row.totalbeds) === Number(row.calc_beds) ? 'OK' : 'MISMATCH';
      console.log(`  ${row.hostelcode}: stored(rooms=${row.totalrooms}, beds=${row.totalbeds}) calc(rooms=${row.calc_rooms}, beds=${row.calc_beds}) [rooms:${roomMatch}, beds:${bedMatch}]`);
    }

    const buildingsCheck = await client.query(
      `SELECT h.hostelcode, b.buildingname, b.totalrooms, COUNT(f.id) as floors, SUM(f.bedcount) as building_beds
       FROM buildings b
       JOIN hostels h ON h.hostelid = b.hostelid
       LEFT JOIN hostelfloors f ON f.buildingid = b.buildingid
       WHERE b.isactive = true
       GROUP BY h.hostelcode, b.buildingname, b.totalrooms, b.displayorder
       ORDER BY h.hostelcode, b.displayorder`
    );
    console.log('\nBuilding/floor structure:');
    for (const row of buildingsCheck.rows) {
      console.log(`  ${row.hostelcode} / ${row.buildingname}: rooms=${row.totalrooms}, floors=${row.floors}, beds=${row.building_beds}`);
    }

  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  await pool.end();
}

migrate().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});
