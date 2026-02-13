#!/usr/bin/env node
/**
 * Seed script: Populate buildings and floors for NITC hostels.
 * Idempotent — safe to re-run. Replaces auto-created default buildings
 * with correct multi-building data from the verified Excel reference.
 *
 * Usage:  DATABASE_URL=postgres://... node seed-buildings.mjs
 */

import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// Hostel building/floor data from NITC verified Excel reference (Feb 2026)
const HOSTEL_BUILDINGS = [
  {
    hostelCode: 'GH', hostelName: 'G Hostel',
    buildings: [
      { code: 'G', name: 'G Hostel', type: 'RCC Concrete', totalRooms: 229, floors: [
        { num: 0, name: 'Ground Floor', rooms: 44 }, { num: 1, name: 'First Floor', rooms: 70 },
        { num: 2, name: 'Second Floor', rooms: 72 }, { num: 3, name: 'Third Floor', rooms: 43 },
      ]},
    ],
  },
  {
    hostelCode: 'F-HOSTEL', hostelName: 'F Hostel',
    buildings: [
      { code: 'F1', name: 'F1 Block', type: 'RCC Concrete', totalRooms: 104, floors: [
        { num: 0, name: 'Ground Floor', rooms: 33 }, { num: 1, name: 'First Floor', rooms: 36 }, { num: 2, name: 'Second Floor', rooms: 35 },
      ]},
      { code: 'F2', name: 'F2 Block', type: 'RCC Concrete', totalRooms: 106, floors: [
        { num: 0, name: 'Ground Floor', rooms: 34 }, { num: 1, name: 'First Floor', rooms: 36 }, { num: 2, name: 'Second Floor', rooms: 36 },
      ]},
    ],
  },
  {
    hostelCode: 'A-HOSTEL', hostelName: 'A Hostel',
    buildings: [
      { code: 'A', name: 'A Hostel', type: 'RCC Concrete', totalRooms: 141, floors: [
        { num: 0, name: 'Ground Floor', rooms: 48 }, { num: 1, name: 'First Floor', rooms: 47 },
        { num: 2, name: 'Second Floor', rooms: 46 },
      ]},
    ],
  },
  {
    hostelCode: 'B-HOSTEL', hostelName: 'B Hostel',
    buildings: [
      { code: 'B', name: 'B Hostel', type: 'RCC Concrete', totalRooms: 141, floors: [
        { num: 0, name: 'Ground Floor', rooms: 48 }, { num: 1, name: 'First Floor', rooms: 47 }, { num: 2, name: 'Second Floor', rooms: 46 },
      ]},
    ],
  },
  {
    hostelCode: 'C-HOSTEL', hostelName: 'C Hostel',
    buildings: [
      { code: 'C', name: 'C Hostel', type: 'RCC Concrete', totalRooms: 141, floors: [
        { num: 0, name: 'Ground Floor', rooms: 48 }, { num: 1, name: 'First Floor', rooms: 47 }, { num: 2, name: 'Second Floor', rooms: 46 },
      ]},
    ],
  },
  {
    hostelCode: 'PG-I', hostelName: 'PG1 Hostel',
    buildings: [
      { code: 'PG1', name: 'PG1 Hostel', type: 'RCC Concrete', totalRooms: 170, floors: [
        { num: 0, name: 'Ground Floor', rooms: 59 }, { num: 1, name: 'First Floor', rooms: 56 }, { num: 2, name: 'Second Floor', rooms: 55 },
      ]},
    ],
  },
  {
    hostelCode: 'PG-II', hostelName: 'PG2 Hostel',
    buildings: [
      { code: 'PG2', name: 'PG2 Hostel', type: 'RCC Concrete', totalRooms: 129, floors: [
        { num: 0, name: 'Ground Floor', rooms: 42 }, { num: 1, name: 'First Floor', rooms: 44 }, { num: 2, name: 'Second Floor', rooms: 43 },
      ]},
    ],
  },
  {
    hostelCode: 'D-HOSTEL', hostelName: 'D Hostel',
    buildings: [
      { code: 'D', name: 'D Hostel', type: 'RCC Concrete', totalRooms: 190, floors: [
        { num: 0, name: 'Ground Floor', rooms: 60 }, { num: 1, name: 'First Floor', rooms: 66 }, { num: 2, name: 'Second Floor', rooms: 64 },
      ]},
    ],
  },
  {
    hostelCode: 'E-HOSTEL', hostelName: 'E Hostel',
    buildings: [
      { code: 'E', name: 'E Hostel', type: 'RCC Concrete', totalRooms: 189, floors: [
        { num: 0, name: 'Ground Floor', rooms: 57 }, { num: 1, name: 'First Floor', rooms: 66 }, { num: 2, name: 'Second Floor', rooms: 66 },
      ]},
    ],
  },
  {
    hostelCode: 'MBH-2', hostelName: 'MHB-II',
    buildings: [
      { code: 'A', name: 'Block A', type: 'RCC Concrete', totalRooms: 590, floors: [
        { num: 0, name: 'Ground Floor', rooms: 64 }, { num: 1, name: 'Floor 1', rooms: 64 },
        { num: 2, name: 'Floor 2', rooms: 66 }, { num: 3, name: 'Floor 3', rooms: 66 },
        { num: 4, name: 'Floor 4', rooms: 66 }, { num: 5, name: 'Floor 5', rooms: 66 },
        { num: 6, name: 'Floor 6', rooms: 66 }, { num: 7, name: 'Floor 7', rooms: 66 },
        { num: 8, name: 'Floor 8', rooms: 66 },
      ]},
      { code: 'B', name: 'Block B', type: 'RCC Concrete', totalRooms: 112, floors: [
        { num: 0, name: 'Ground Floor', rooms: 16 }, { num: 1, name: 'Floor 1', rooms: 16 },
        { num: 2, name: 'Floor 2', rooms: 16 }, { num: 3, name: 'Floor 3', rooms: 16 },
        { num: 4, name: 'Floor 4', rooms: 16 }, { num: 5, name: 'Floor 5', rooms: 16 },
        { num: 6, name: 'Floor 6', rooms: 16 },
      ]},
      { code: 'C', name: 'Block C', type: 'RCC Concrete', totalRooms: 96, floors: [
        { num: 0, name: 'Ground Floor', rooms: 16 }, { num: 1, name: 'Floor 1', rooms: 16 },
        { num: 2, name: 'Floor 2', rooms: 16 }, { num: 3, name: 'Floor 3', rooms: 16 },
        { num: 4, name: 'Floor 4', rooms: 16 }, { num: 5, name: 'Floor 5', rooms: 16 },
      ]},
      { code: 'D', name: 'Block D', type: 'RCC Concrete', totalRooms: 190, floors: [
        { num: 0, name: 'Ground Floor', rooms: 22 }, { num: 1, name: 'Floor 1', rooms: 28 },
        { num: 2, name: 'Floor 2', rooms: 28 }, { num: 3, name: 'Floor 3', rooms: 28 },
        { num: 4, name: 'Floor 4', rooms: 28 }, { num: 5, name: 'Floor 5', rooms: 28 },
        { num: 6, name: 'Floor 6', rooms: 28 },
      ]},
      { code: 'E', name: 'Block E', type: 'RCC Concrete', totalRooms: 96, floors: [
        { num: 0, name: 'Ground Floor', rooms: 16 }, { num: 1, name: 'Floor 1', rooms: 16 },
        { num: 2, name: 'Floor 2', rooms: 16 }, { num: 3, name: 'Floor 3', rooms: 16 },
        { num: 4, name: 'Floor 4', rooms: 16 }, { num: 5, name: 'Floor 5', rooms: 16 },
      ]},
      { code: 'F', name: 'Block F', type: 'RCC Concrete', totalRooms: 96, floors: [
        { num: 0, name: 'Ground Floor', rooms: 16 }, { num: 1, name: 'Floor 1', rooms: 16 },
        { num: 2, name: 'Floor 2', rooms: 16 }, { num: 3, name: 'Floor 3', rooms: 16 },
        { num: 4, name: 'Floor 4', rooms: 16 }, { num: 5, name: 'Floor 5', rooms: 16 },
      ]},
      { code: 'G', name: 'Block G', type: 'RCC Concrete', totalRooms: 422, floors: [
        { num: 0, name: 'Ground Floor', rooms: 59 }, { num: 1, name: 'Floor 1', rooms: 67 },
        { num: 2, name: 'Floor 2', rooms: 70 }, { num: 3, name: 'Floor 3', rooms: 70 },
        { num: 4, name: 'Floor 4', rooms: 70 }, { num: 5, name: 'Floor 5', rooms: 70 },
        { num: 6, name: 'Floor 6', rooms: 16 },
      ]},
    ],
  },
  {
    hostelCode: 'MBH-1', hostelName: 'MHB-1',
    buildings: [
      { code: 'B1', name: 'Block 1', type: 'RCC Concrete', totalRooms: 149, floors: [
        { num: 0, name: 'Ground Floor', rooms: 19 }, { num: 1, name: 'Floor 1', rooms: 19 },
        { num: 2, name: 'Floor 2', rooms: 23 }, { num: 3, name: 'Floor 3', rooms: 26 },
        { num: 4, name: 'Floor 4', rooms: 28 }, { num: 5, name: 'Floor 5', rooms: 22 },
        { num: 6, name: 'Floor 6', rooms: 8 }, { num: 7, name: 'Floor 7', rooms: 4 },
      ]},
      { code: 'B2', name: 'Block 2', type: 'RCC Concrete', totalRooms: 145, floors: [
        { num: 0, name: 'Ground Floor', rooms: 17 }, { num: 1, name: 'Floor 1', rooms: 19 },
        { num: 2, name: 'Floor 2', rooms: 23 }, { num: 3, name: 'Floor 3', rooms: 26 },
        { num: 4, name: 'Floor 4', rooms: 28 }, { num: 5, name: 'Floor 5', rooms: 22 },
        { num: 6, name: 'Floor 6', rooms: 7 }, { num: 7, name: 'Floor 7', rooms: 3 },
      ]},
      { code: 'B3', name: 'Block 3', type: 'RCC Concrete', totalRooms: 141, floors: [
        { num: 0, name: 'Ground Floor', rooms: 13 }, { num: 1, name: 'Floor 1', rooms: 17 },
        { num: 2, name: 'Floor 2', rooms: 26 }, { num: 3, name: 'Floor 3', rooms: 27 },
        { num: 4, name: 'Floor 4', rooms: 27 }, { num: 5, name: 'Floor 5', rooms: 22 },
        { num: 6, name: 'Floor 6', rooms: 7 }, { num: 7, name: 'Floor 7', rooms: 2 },
      ]},
    ],
  },
  {
    hostelCode: 'MBA-HOSTEL', hostelName: 'MBA Hostel',
    buildings: [
      { code: 'ENT', name: 'Entrance Building', type: 'RCC Concrete', totalRooms: 19, floors: [
        { num: 0, name: 'Ground Floor', rooms: 2 }, { num: 1, name: 'First Floor', rooms: 13 },
        { num: 2, name: 'Second Floor', rooms: 4 },
      ]},
      { code: 'A', name: 'A Block', type: 'RCC Concrete', totalRooms: 64, floors: [
        { num: 0, name: 'Ground Floor', rooms: 0 }, { num: 1, name: 'First Floor', rooms: 16 },
        { num: 2, name: 'Second Floor', rooms: 16 }, { num: 3, name: 'Third Floor', rooms: 16 },
        { num: 4, name: 'Fourth Floor', rooms: 16 },
      ]},
      { code: 'B', name: 'B Block', type: 'RCC Concrete', totalRooms: 64, floors: [
        { num: 0, name: 'Ground Floor', rooms: 16 }, { num: 1, name: 'First Floor', rooms: 16 },
        { num: 2, name: 'Second Floor', rooms: 16 }, { num: 3, name: 'Third Floor', rooms: 16 },
      ]},
      { code: 'C', name: 'C Block', type: 'RCC Concrete', totalRooms: 72, floors: [
        { num: 0, name: 'Ground Floor', rooms: 18 }, { num: 1, name: 'First Floor', rooms: 18 },
        { num: 2, name: 'Second Floor', rooms: 18 }, { num: 3, name: 'Third Floor', rooms: 18 },
      ]},
    ],
  },
  {
    hostelCode: 'MHL', hostelName: 'MLH',
    buildings: [
      { code: 'MLH', name: 'MLH', type: 'RCC Concrete', totalRooms: 516, floors: [
        { num: 0, name: 'Ground Floor', rooms: 40 }, { num: 1, name: 'Floor 1', rooms: 62 },
        { num: 2, name: 'Floor 2', rooms: 63 }, { num: 3, name: 'Floor 3', rooms: 67 },
        { num: 4, name: 'Floor 4', rooms: 67 }, { num: 5, name: 'Floor 5', rooms: 67 },
        { num: 6, name: 'Floor 6', rooms: 67 }, { num: 7, name: 'Floor 7', rooms: 67 },
        { num: 8, name: 'Floor 8', rooms: 16 },
      ]},
    ],
  },
  {
    hostelCode: 'LH', hostelName: 'Ladies Hostel',
    buildings: [
      { code: 'B1', name: 'Block 1', type: 'RCC Concrete', totalRooms: 44, floors: [
        { num: 0, name: 'Ground Floor', rooms: 13 }, { num: 1, name: 'First Floor', rooms: 16 },
        { num: 2, name: 'Second Floor', rooms: 15 },
      ]},
      { code: 'B2', name: 'Block 2', type: 'RCC Concrete', totalRooms: 74, floors: [
        { num: 0, name: 'Ground Floor', rooms: 24 }, { num: 1, name: 'First Floor', rooms: 25 },
        { num: 2, name: 'Second Floor', rooms: 25 },
      ]},
      { code: 'B3', name: 'Block 3', type: 'RCC Concrete', totalRooms: 172, floors: [
        { num: 0, name: 'Ground Floor', rooms: 18 }, { num: 1, name: 'First Floor', rooms: 51 },
        { num: 2, name: 'Second Floor', rooms: 51 }, { num: 3, name: 'Third Floor', rooms: 52 },
      ]},
      { code: 'B4', name: 'Block 4', type: 'RCC Concrete', totalRooms: 48, floors: [
        { num: 0, name: 'Ground Floor', rooms: 2 }, { num: 1, name: 'First Floor', rooms: 18 },
        { num: 2, name: 'Second Floor', rooms: 15 }, { num: 3, name: 'Third Floor', rooms: 13 },
      ]},
      { code: 'REC', name: 'Recreation Block', type: 'RCC Concrete', totalRooms: 7, floors: [
        { num: 0, name: 'Ground Floor', rooms: 4 }, { num: 1, name: 'First Floor', rooms: 3 },
      ]},
    ],
  },
];

async function seed() {
  console.log('Starting buildings seed...');

  for (const hostelDef of HOSTEL_BUILDINGS) {
    // Try to find hostel by code first, then by name
    let hostel = await pool.query(
      'SELECT hostelid, tenantid, hostelcode FROM hostels WHERE hostelcode = $1 AND isactive = true',
      [hostelDef.hostelCode]
    );
    if (hostel.rows.length === 0) {
      hostel = await pool.query(
        'SELECT hostelid, tenantid, hostelcode FROM hostels WHERE hostelname ILIKE $1 AND isactive = true',
        [hostelDef.hostelName]
      );
    }
    if (hostel.rows.length === 0) {
      console.log(`  SKIP: Hostel "${hostelDef.hostelName}" (${hostelDef.hostelCode}) not found in DB`);
      continue;
    }

    const { hostelid, tenantid } = hostel.rows[0];

    // Check existing buildings
    const existingBuildings = await pool.query(
      'SELECT buildingid, buildingcode FROM buildings WHERE hostelid = $1 AND isactive = true',
      [hostelid]
    );

    // Only seed if hostel has 0 or 1 building (the auto-created default)
    if (existingBuildings.rows.length > 1) {
      console.log(`  SKIP: "${hostelDef.hostelName}" already has ${existingBuildings.rows.length} buildings`);
      continue;
    }

    // Delete the default auto-created building and its floors
    if (existingBuildings.rows.length === 1) {
      const defaultBuildingId = existingBuildings.rows[0].buildingid;
      await pool.query('UPDATE hostelfloors SET buildingid = NULL WHERE buildingid = $1', [defaultBuildingId]);
      await pool.query('DELETE FROM buildings WHERE buildingid = $1', [defaultBuildingId]);
    }

    // Delete existing floors for this hostel (we'll recreate them per-building)
    await pool.query('DELETE FROM hostelfloors WHERE hostelid = $1', [hostelid]);

    // Create buildings and floors
    for (let bi = 0; bi < hostelDef.buildings.length; bi++) {
      const bDef = hostelDef.buildings[bi];
      const bResult = await pool.query(
        `INSERT INTO buildings (buildingid, tenantid, hostelid, buildingname, buildingcode, buildingtype, totalrooms, displayorder, isactive, createdat)
         VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, true, NOW()) RETURNING buildingid`,
        [tenantid, hostelid, bDef.name, bDef.code, bDef.type || 'RCC Concrete', bDef.totalRooms || 0, bi]
      );
      const buildingId = bResult.rows[0].buildingid;

      for (let fi = 0; fi < bDef.floors.length; fi++) {
        const fDef = bDef.floors[fi];
        await pool.query(
          `INSERT INTO hostelfloors (id, tenantid, hostelid, buildingid, floornumber, floorname, roomcount, bedcount, displayorder, isactive, createdat)
           VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, true, NOW())`,
          [tenantid, hostelid, buildingId, fDef.num, fDef.name, fDef.rooms || 0, fDef.beds || 0, fi]
        );
      }
    }

    console.log(`  OK: "${hostelDef.hostelName}" -> ${hostelDef.buildings.length} building(s), ${hostelDef.buildings.reduce((s, b) => s + b.floors.length, 0)} floor(s)`);
  }

  console.log('Buildings seed complete.');
  await pool.end();
}

seed().catch(err => {
  console.error('Seed failed:', err);
  process.exit(1);
});
