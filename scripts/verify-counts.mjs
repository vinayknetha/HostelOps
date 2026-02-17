#!/usr/bin/env node
import pg from 'pg';
const { Pool } = pg;
const connStr = process.env.DATABASE_URL;
const useSSL = connStr && (connStr.includes('neon.tech') || connStr.includes('sslmode=require'));
const pool = new Pool({ connectionString: connStr, ssl: useSSL ? { rejectUnauthorized: false } : false });

// 1. Overall totals
const actual = await pool.query('SELECT COUNT(*) as rooms, COALESCE(SUM(bedcount),0) as beds FROM rooms WHERE isactive = true');
const cachedHostels = await pool.query('SELECT SUM(totalrooms) as rooms, SUM(totalbeds) as beds FROM hostels');
const cachedFloors = await pool.query('SELECT SUM(roomcount) as rooms, SUM(bedcount) as beds FROM hostelfloors WHERE isactive = true');

console.log('=== OVERALL TOTALS ===');
console.log(`  Actual rooms table:     ${actual.rows[0].rooms} rooms, ${actual.rows[0].beds} beds`);
console.log(`  hostels.totalrooms SUM: ${cachedHostels.rows[0].rooms} rooms, ${cachedHostels.rows[0].beds} beds`);
console.log(`  hostelfloors SUM:       ${cachedFloors.rows[0].rooms} rooms, ${cachedFloors.rows[0].beds} beds`);
const allMatch = actual.rows[0].rooms === cachedHostels.rows[0].rooms && actual.rows[0].rooms === cachedFloors.rows[0].rooms;
console.log(`  Status: ${allMatch ? 'ALL MATCH' : 'MISMATCH!'}\n`);

// 2. Per hostel
const perHostel = await pool.query(`
  SELECT h.hostelname, h.hostelcode, h.totalrooms as cached_rooms, h.totalbeds as cached_beds,
         COUNT(r.roomid)::int as actual_rooms, COALESCE(SUM(r.bedcount),0)::int as actual_beds
  FROM hostels h
  LEFT JOIN rooms r ON r.hostelid = h.hostelid AND r.isactive = true
  GROUP BY h.hostelid, h.hostelname, h.hostelcode, h.totalrooms, h.totalbeds
  ORDER BY h.hostelname
`);
console.log('=== PER HOSTEL ===');
let hostelMismatch = false;
for (const row of perHostel.rows) {
  const roomOk = row.cached_rooms === row.actual_rooms;
  const bedOk = row.cached_beds === row.actual_beds;
  const status = roomOk && bedOk ? 'OK' : 'MISMATCH';
  if (status !== 'OK') hostelMismatch = true;
  console.log(`  ${row.hostelname.padEnd(30)} cached: ${String(row.cached_rooms).padStart(5)} rooms ${String(row.cached_beds).padStart(5)} beds | actual: ${String(row.actual_rooms).padStart(5)} rooms ${String(row.actual_beds).padStart(5)} beds | ${status}`);
}

// 3. Per floor
const perFloor = await pool.query(`
  SELECT b.buildingname, hf.floorname, hf.floornumber, hf.buildingid,
         hf.roomcount as cached_rooms, hf.bedcount as cached_beds,
         COUNT(r.roomid)::int as actual_rooms, COALESCE(SUM(r.bedcount),0)::int as actual_beds
  FROM hostelfloors hf
  JOIN buildings b ON b.buildingid = hf.buildingid
  LEFT JOIN rooms r ON r.buildingid = hf.buildingid AND r.floornumber = hf.floornumber AND r.isactive = true
  WHERE hf.isactive = true
  GROUP BY b.buildingname, hf.floorname, hf.floornumber, hf.buildingid, hf.roomcount, hf.bedcount
  HAVING hf.roomcount != COUNT(r.roomid) OR hf.bedcount != COALESCE(SUM(r.bedcount),0)
  ORDER BY b.buildingname, hf.floornumber
`);
console.log(`\n=== FLOOR MISMATCHES (${perFloor.rows.length} found) ===`);
for (const row of perFloor.rows) {
  console.log(`  ${row.buildingname} / ${row.floorname}: cached ${row.cached_rooms}r/${row.cached_beds}b vs actual ${row.actual_rooms}r/${row.actual_beds}b`);
}

// 4. Per building
const perBuilding = await pool.query(`
  SELECT b.buildingname, h.hostelname,
         COALESCE((SELECT SUM(hf.roomcount) FROM hostelfloors hf WHERE hf.buildingid = b.buildingid AND hf.isactive = true),0)::int as floor_cached_rooms,
         COUNT(r.roomid)::int as actual_rooms,
         COALESCE(SUM(r.bedcount),0)::int as actual_beds
  FROM buildings b
  JOIN hostels h ON h.hostelid = b.hostelid
  LEFT JOIN rooms r ON r.buildingid = b.buildingid AND r.isactive = true
  WHERE b.isactive = true
  GROUP BY b.buildingid, b.buildingname, h.hostelname
  HAVING COALESCE((SELECT SUM(hf.roomcount) FROM hostelfloors hf WHERE hf.buildingid = b.buildingid AND hf.isactive = true),0) != COUNT(r.roomid)
  ORDER BY h.hostelname, b.buildingname
`);
console.log(`\n=== BUILDING MISMATCHES (${perBuilding.rows.length} found) ===`);
for (const row of perBuilding.rows) {
  console.log(`  ${row.hostelname} / ${row.buildingname}: floor-sum ${row.floor_cached_rooms} vs actual ${row.actual_rooms}`);
}

if (!hostelMismatch && perFloor.rows.length === 0 && perBuilding.rows.length === 0) {
  console.log('\n ALL COUNTS MATCH - No discrepancies found');
} else {
  console.log('\n DISCREPANCIES FOUND - See above');
}

await pool.end();
