#!/usr/bin/env node
import pg from 'pg';
const { Pool } = pg;
const connStr = process.env.DATABASE_URL;
const useSSL = connStr && (connStr.includes('neon.tech') || connStr.includes('sslmode=require'));
const pool = new Pool({ connectionString: connStr, ssl: useSSL ? { rejectUnauthorized: false } : false });

// Find all rooms without a hostelfloors entry
const orphans = await pool.query(`
  SELECT DISTINCT r.buildingid, r.floornumber, r.hostelid, b.buildingname, h.hostelname, h.tenantid,
         COUNT(*) as cnt, COALESCE(SUM(r.bedcount),0) as beds
  FROM rooms r
  JOIN buildings b ON b.buildingid = r.buildingid
  JOIN hostels h ON h.hostelid = r.hostelid
  LEFT JOIN hostelfloors hf ON hf.buildingid = r.buildingid AND hf.floornumber = r.floornumber
  WHERE r.isactive = true AND hf.id IS NULL
  GROUP BY r.buildingid, r.floornumber, r.hostelid, b.buildingname, h.hostelname, h.tenantid
  ORDER BY h.hostelname, b.buildingname, r.floornumber
`);

console.log(`Found ${orphans.rows.length} missing floor entries:`);

const floorNames = ['Ground Floor','First Floor','Second Floor','Third Floor','Fourth Floor','Fifth Floor','Sixth Floor','Seventh Floor','Eighth Floor','Ninth Floor','Tenth Floor'];

for (const row of orphans.rows) {
  const floorName = floorNames[row.floornumber] || `Floor ${row.floornumber}`;
  console.log(`  Creating: ${row.hostelname} / ${row.buildingname} / ${floorName} (Floor ${row.floornumber}) — ${row.cnt} rooms, ${row.beds} beds`);

  await pool.query(
    `INSERT INTO hostelfloors (tenantid, hostelid, buildingid, floornumber, floorname, displayorder, isactive, roomcount, bedcount, createdat, updatedat)
     VALUES ($1, $2, $3, $4, $5, $4, true, $6, $7, NOW(), NOW())`,
    [row.tenantid, row.hostelid, row.buildingid, row.floornumber, floorName, parseInt(row.cnt), parseInt(row.beds)]
  );
}

// Re-sync all floor counts from rooms table
await pool.query(`
  UPDATE hostelfloors hf SET
    roomcount = COALESCE((SELECT COUNT(*) FROM rooms r WHERE r.buildingid = hf.buildingid AND r.floornumber = hf.floornumber AND r.isactive = true), 0),
    bedcount = COALESCE((SELECT SUM(r.bedcount) FROM rooms r WHERE r.buildingid = hf.buildingid AND r.floornumber = hf.floornumber AND r.isactive = true), 0)
`);
console.log('\nRe-synced all hostelfloors counts');

// Verify
const floorSum = await pool.query('SELECT SUM(roomcount) as rooms, SUM(bedcount) as beds FROM hostelfloors WHERE isactive = true');
const actual = await pool.query('SELECT COUNT(*) as rooms, COALESCE(SUM(bedcount),0) as beds FROM rooms WHERE isactive = true');
console.log(`\nhostelfloors SUM: ${floorSum.rows[0].rooms} rooms, ${floorSum.rows[0].beds} beds`);
console.log(`Actual rooms:     ${actual.rows[0].rooms} rooms, ${actual.rows[0].beds} beds`);
console.log(`Match: ${floorSum.rows[0].rooms === actual.rows[0].rooms ? 'YES' : 'NO'}`);

await pool.end();
