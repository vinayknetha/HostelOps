#!/usr/bin/env node
/**
 * Seed script: Populate buildings and floors for NITC hostels.
 * Idempotent — safe to re-run. Replaces auto-created default buildings
 * with correct multi-building data from the Excel reference.
 *
 * Usage:  DATABASE_URL=postgres://... node seed-buildings.mjs
 */

import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// Hostel building/floor data from NITC Excel reference
const HOSTEL_BUILDINGS = [
  {
    hostelCode: 'GH', hostelName: 'G Hostel',
    buildings: [
      { code: 'G', name: 'G Hostel', type: 'RCC Concrete', floors: [
        { num: 0, name: 'Ground Floor' }, { num: 1, name: 'First Floor' },
        { num: 2, name: 'Second Floor' }, { num: 3, name: 'Third Floor' },
      ]},
    ],
  },
  {
    hostelCode: 'F-HOSTEL', hostelName: 'F Hostel',
    buildings: [
      { code: 'F1', name: 'F1 Block', type: 'RCC Concrete', totalRooms: 105, floors: [
        { num: 0, name: 'Ground Floor', rooms: 33 }, { num: 1, name: 'First Floor', rooms: 37 }, { num: 2, name: 'Second Floor', rooms: 35 },
      ]},
      { code: 'F2', name: 'F2 Block', type: 'RCC Concrete', totalRooms: 106, floors: [
        { num: 0, name: 'Ground Floor', rooms: 34 }, { num: 1, name: 'First Floor', rooms: 36 }, { num: 2, name: 'Second Floor', rooms: 36 },
      ]},
    ],
  },
  {
    hostelCode: 'A-HOSTEL', hostelName: 'A Hostel',
    buildings: [
      { code: 'A', name: 'A Hostel', type: 'RCC Concrete', floors: [
        { num: 0, name: 'Ground Floor' }, { num: 1, name: 'First Floor' },
      ]},
    ],
  },
  {
    hostelCode: 'B-HOSTEL', hostelName: 'B Hostel',
    buildings: [
      { code: 'B', name: 'B Hostel', type: 'RCC Concrete', floors: [
        { num: 0, name: 'Ground Floor' }, { num: 1, name: 'First Floor' }, { num: 2, name: 'Second Floor' },
      ]},
    ],
  },
  {
    hostelCode: 'C-HOSTEL', hostelName: 'C Hostel',
    buildings: [
      { code: 'C', name: 'C Hostel', type: 'RCC Concrete', floors: [
        { num: 0, name: 'Ground Floor' }, { num: 1, name: 'First Floor' }, { num: 2, name: 'Second Floor' },
      ]},
    ],
  },
  {
    hostelCode: 'PG-I', hostelName: 'PG1 Hostel',
    buildings: [
      { code: 'PG1', name: 'PG1 Hostel', type: 'RCC Concrete', floors: [
        { num: 0, name: 'Ground Floor' }, { num: 1, name: 'First Floor' }, { num: 2, name: 'Second Floor' },
      ]},
    ],
  },
  {
    hostelCode: 'PG-II', hostelName: 'PG2 Hostel',
    buildings: [
      { code: 'PG2', name: 'PG2 Hostel', type: 'RCC Concrete', floors: [
        { num: 0, name: 'Ground Floor' }, { num: 1, name: 'First Floor' }, { num: 2, name: 'Second Floor' },
      ]},
    ],
  },
  {
    hostelCode: 'D-HOSTEL', hostelName: 'D Hostel',
    buildings: [
      { code: 'D', name: 'D Hostel', type: 'RCC Concrete', floors: [
        { num: 0, name: 'Ground Floor' }, { num: 1, name: 'First Floor' }, { num: 2, name: 'Second Floor' },
      ]},
    ],
  },
  {
    hostelCode: 'E-HOSTEL', hostelName: 'E Hostel',
    buildings: [
      { code: 'E', name: 'E Hostel', type: 'RCC Concrete', floors: [
        { num: 0, name: 'Ground Floor' }, { num: 1, name: 'First Floor' }, { num: 2, name: 'Second Floor' },
      ]},
    ],
  },
  {
    hostelCode: 'MBH-2', hostelName: 'MHB-II',
    buildings: [
      { code: 'A', name: 'Block A', type: 'RCC Concrete', floors: Array.from({ length: 9 }, (_, i) => ({ num: i, name: i === 0 ? 'Ground Floor' : `Floor ${i}` })) },
      { code: 'B', name: 'Block B', type: 'RCC Concrete', floors: Array.from({ length: 7 }, (_, i) => ({ num: i, name: i === 0 ? 'Ground Floor' : `Floor ${i}` })) },
      { code: 'C', name: 'Block C', type: 'RCC Concrete', floors: Array.from({ length: 6 }, (_, i) => ({ num: i, name: i === 0 ? 'Ground Floor' : `Floor ${i}` })) },
      { code: 'D', name: 'Block D', type: 'RCC Concrete', floors: Array.from({ length: 7 }, (_, i) => ({ num: i, name: i === 0 ? 'Ground Floor' : `Floor ${i}` })) },
      { code: 'E', name: 'Block E', type: 'RCC Concrete', floors: Array.from({ length: 6 }, (_, i) => ({ num: i, name: i === 0 ? 'Ground Floor' : `Floor ${i}` })) },
      { code: 'F', name: 'Block F', type: 'RCC Concrete', floors: Array.from({ length: 6 }, (_, i) => ({ num: i, name: i === 0 ? 'Ground Floor' : `Floor ${i}` })) },
      { code: 'G', name: 'Block G', type: 'RCC Concrete', floors: Array.from({ length: 7 }, (_, i) => ({ num: i, name: i === 0 ? 'Ground Floor' : `Floor ${i}` })) },
    ],
  },
  {
    hostelCode: 'MBH-1', hostelName: 'MHB-1',
    buildings: [
      { code: 'B1', name: 'Block 1', type: 'RCC Concrete', floors: Array.from({ length: 7 }, (_, i) => ({ num: i, name: i === 0 ? 'Ground Floor' : `Floor ${i}` })) },
      { code: 'B2', name: 'Block 2', type: 'RCC Concrete', floors: Array.from({ length: 7 }, (_, i) => ({ num: i, name: i === 0 ? 'Ground Floor' : `Floor ${i}` })) },
      { code: 'B3', name: 'Block 3', type: 'RCC Concrete', floors: Array.from({ length: 7 }, (_, i) => ({ num: i, name: i === 0 ? 'Ground Floor' : `Floor ${i}` })) },
    ],
  },
  {
    hostelCode: 'MBA-HOSTEL', hostelName: 'MBA Hostel',
    buildings: [
      { code: 'A', name: 'A Block', type: 'RCC Concrete', floors: Array.from({ length: 4 }, (_, i) => ({ num: i, name: i === 0 ? 'Ground Floor' : `Floor ${i}` })) },
      { code: 'B', name: 'B Block', type: 'RCC Concrete', floors: Array.from({ length: 4 }, (_, i) => ({ num: i, name: i === 0 ? 'Ground Floor' : `Floor ${i}` })) },
      { code: 'C', name: 'C Block', type: 'RCC Concrete', floors: Array.from({ length: 4 }, (_, i) => ({ num: i, name: i === 0 ? 'Ground Floor' : `Floor ${i}` })) },
    ],
  },
  {
    hostelCode: 'MHL', hostelName: 'MLH',
    buildings: [
      { code: 'MLH', name: 'MLH', type: 'RCC Concrete', floors: Array.from({ length: 9 }, (_, i) => ({ num: i, name: i === 0 ? 'Ground Floor' : `Floor ${i}` })) },
    ],
  },
  {
    hostelCode: 'LH', hostelName: 'Ladies Hostel',
    buildings: [
      { code: 'B1', name: 'Block 1', type: 'RCC Concrete', floors: [
        { num: 0, name: 'Ground Floor' }, { num: 1, name: 'First Floor' }, { num: 2, name: 'Second Floor' },
      ]},
      { code: 'B2', name: 'Block 2', type: 'RCC Concrete', floors: [
        { num: 0, name: 'Ground Floor' }, { num: 1, name: 'First Floor' }, { num: 2, name: 'Second Floor' },
      ]},
      { code: 'B3', name: 'Block 3', type: 'RCC Concrete', floors: [
        { num: 0, name: 'Ground Floor' }, { num: 1, name: 'First Floor' },
        { num: 2, name: 'Second Floor' }, { num: 3, name: 'Third Floor' },
      ]},
      { code: 'B4', name: 'Block 4', type: 'RCC Concrete', floors: [
        { num: 0, name: 'Ground Floor' }, { num: 1, name: 'First Floor' },
        { num: 2, name: 'Second Floor' }, { num: 3, name: 'Third Floor' },
      ]},
      { code: 'REC', name: 'Recreation Block', type: 'RCC Concrete', floors: [
        { num: 0, name: 'Ground Floor' },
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
          `INSERT INTO hostelfloors (id, tenantid, hostelid, buildingid, floornumber, floorname, displayorder, isactive, createdat)
           VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, true, NOW())`,
          [tenantid, hostelid, buildingId, fDef.num, fDef.name, fi]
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
