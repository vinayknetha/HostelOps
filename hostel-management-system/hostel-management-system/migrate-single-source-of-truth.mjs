#!/usr/bin/env node
/**
 * Migration Script: Single Source of Truth for Room/Bed Counts
 *
 * This script:
 * 1. Creates a backup table with current counts before migration
 * 2. Runs pre-migration verification to check for mismatches
 * 3. Populates floor-level roomcount and bedcount from actual rooms table
 * 4. Drops redundant totalrooms and totalbeds columns from hostels and buildings tables
 * 5. Runs post-migration verification to validate data integrity
 */

import { Client } from 'pg';

const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
  console.error('❌ DATABASE_URL environment variable is not set');
  process.exit(1);
}

const client = new Client({
  connectionString: DATABASE_URL,
  ssl: DATABASE_URL.includes('neon.tech') ? { rejectUnauthorized: false } : undefined
});

async function main() {
  try {
    console.log('🚀 Starting Single Source of Truth Migration\n');
    await client.connect();

    // Step 1: Create backup table
    console.log('Step 1: Creating backup table with current counts...');
    await client.query(`
      CREATE TABLE IF NOT EXISTS _migration_backup_counts (
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        hostelid UUID,
        hostelname VARCHAR(200),
        hostel_totalrooms INTEGER,
        hostel_totalbeds INTEGER,
        buildingid UUID,
        buildingname VARCHAR(200),
        building_totalrooms INTEGER,
        building_totalbeds INTEGER
      )
    `);

    await client.query(`
      INSERT INTO _migration_backup_counts (hostelid, hostelname, hostel_totalrooms, hostel_totalbeds, buildingid, buildingname, building_totalrooms, building_totalbeds)
      SELECT
        h.hostelid, h.hostelname, h.totalrooms, h.totalbeds,
        b.buildingid, b.buildingname, b.totalrooms, b.totalbeds
      FROM hostels h
      LEFT JOIN buildings b ON b.hostelid = h.hostelid
    `);
    console.log('✅ Backup created\n');

    // Step 2: Pre-migration verification
    console.log('Step 2: Running pre-migration verification...');
    const preVerifyResult = await client.query(`
      WITH hostel_calculated AS (
        SELECT
          h.hostelid,
          h.hostelname,
          h.totalrooms AS stored_rooms,
          h.totalbeds AS stored_beds,
          COALESCE(SUM(f.roomcount), 0) AS calc_rooms_from_floors,
          (SELECT COUNT(*) FROM rooms r WHERE r.hostelid = h.hostelid AND r.isactive = true) AS actual_rooms_in_db,
          (SELECT COALESCE(SUM(r.bedcount), 0) FROM rooms r WHERE r.hostelid = h.hostelid AND r.isactive = true) AS actual_beds_in_db
        FROM hostels h
        LEFT JOIN buildings b ON b.hostelid = h.hostelid AND b.isactive = true
        LEFT JOIN hostelfloors f ON f.buildingid = b.buildingid AND f.isactive = true
        WHERE h.isactive = true
        GROUP BY h.hostelid, h.hostelname, h.totalrooms, h.totalbeds
      )
      SELECT *,
        CASE
          WHEN stored_rooms != actual_rooms_in_db THEN 'MISMATCH: stored vs actual rooms'
          WHEN stored_beds != actual_beds_in_db THEN 'MISMATCH: stored vs actual beds'
          ELSE 'OK'
        END AS validation_status
      FROM hostel_calculated
      ORDER BY validation_status DESC, hostelname
    `);

    console.log('\n📊 Pre-migration verification results:');
    console.log('='.repeat(100));
    preVerifyResult.rows.forEach(row => {
      console.log(`${row.hostelname}:`);
      console.log(`  Stored: ${row.stored_rooms} rooms, ${row.stored_beds} beds`);
      console.log(`  Actual in DB: ${row.actual_rooms_in_db} rooms, ${row.actual_beds_in_db} beds`);
      console.log(`  Status: ${row.validation_status}`);
      console.log('');
    });

    // Step 3: Populate floor-level counts from actual rooms table
    console.log('Step 3: Populating floor-level roomcount from actual rooms...');
    const roomUpdateResult = await client.query(`
      UPDATE hostelfloors f
      SET roomcount = (
        SELECT COUNT(*)
        FROM rooms r
        WHERE r.hostelid = f.hostelid
          AND r.buildingid = f.buildingid
          AND r.floornumber = f.floornumber
          AND r.isactive = true
      )
      WHERE f.isactive = true
    `);
    console.log(`✅ Updated ${roomUpdateResult.rowCount} floor records with roomcount\n`);

    console.log('Step 4: Populating floor-level bedcount from actual rooms...');
    const bedUpdateResult = await client.query(`
      UPDATE hostelfloors f
      SET bedcount = (
        SELECT COALESCE(SUM(r.bedcount), 0)
        FROM rooms r
        WHERE r.hostelid = f.hostelid
          AND r.buildingid = f.buildingid
          AND r.floornumber = f.floornumber
          AND r.isactive = true
      )
      WHERE f.isactive = true
    `);
    console.log(`✅ Updated ${bedUpdateResult.rowCount} floor records with bedcount\n`);

    // Step 5: Drop redundant columns
    console.log('Step 5: Dropping redundant columns from hostels table...');
    await client.query('ALTER TABLE hostels DROP COLUMN IF EXISTS totalrooms');
    await client.query('ALTER TABLE hostels DROP COLUMN IF EXISTS totalbeds');
    console.log('✅ Dropped totalrooms and totalbeds from hostels\n');

    console.log('Step 6: Dropping redundant columns from buildings table...');
    await client.query('ALTER TABLE buildings DROP COLUMN IF EXISTS totalrooms');
    await client.query('ALTER TABLE buildings DROP COLUMN IF EXISTS totalbeds');
    console.log('✅ Dropped totalrooms and totalbeds from buildings\n');

    // Step 7: Post-migration verification
    console.log('Step 7: Running post-migration verification...');
    const postVerifyResult = await client.query(`
      SELECT
        h.hostelname,
        b.buildingname,
        f.floorname,
        f.roomcount,
        f.bedcount,
        (SELECT COUNT(*) FROM rooms r
         WHERE r.buildingid = f.buildingid
           AND r.floornumber = f.floornumber
           AND r.isactive = true) AS actual_rooms,
        (SELECT COALESCE(SUM(r.bedcount), 0) FROM rooms r
         WHERE r.buildingid = f.buildingid
           AND r.floornumber = f.floornumber
           AND r.isactive = true) AS actual_beds
      FROM hostelfloors f
      JOIN buildings b ON f.buildingid = b.buildingid
      JOIN hostels h ON b.hostelid = h.hostelid
      WHERE f.isactive = true
      ORDER BY h.hostelname, b.displayorder, f.displayorder
      LIMIT 20
    `);

    console.log('\n📊 Post-migration verification (first 20 floors):');
    console.log('='.repeat(100));
    postVerifyResult.rows.forEach(row => {
      const roomMatch = row.roomcount === row.actual_rooms ? '✅' : '❌';
      const bedMatch = row.bedcount === row.actual_beds ? '✅' : '❌';
      console.log(`${row.hostelname} - ${row.buildingname} - ${row.floorname}:`);
      console.log(`  Floor counts: ${row.roomcount} rooms, ${row.bedcount} beds`);
      console.log(`  Actual in DB: ${row.actual_rooms} rooms ${roomMatch}, ${row.actual_beds} beds ${bedMatch}`);
      console.log('');
    });

    // Step 8: Test calculated aggregations
    console.log('Step 8: Testing calculated aggregations for hostels...');
    const aggregationResult = await client.query(`
      SELECT
        h.hostelname,
        (SELECT SUM(f.roomcount)
         FROM hostelfloors f
         JOIN buildings b ON f.buildingid = b.buildingid
         WHERE b.hostelid = h.hostelid AND f.isactive = true AND b.isactive = true) AS calc_total_rooms,
        (SELECT SUM(f.bedcount)
         FROM hostelfloors f
         JOIN buildings b ON f.buildingid = b.buildingid
         WHERE b.hostelid = h.hostelid AND f.isactive = true AND b.isactive = true) AS calc_total_beds,
        (SELECT COUNT(*) FROM rooms r WHERE r.hostelid = h.hostelid AND r.isactive = true) AS actual_rooms_in_db,
        (SELECT COALESCE(SUM(r.bedcount), 0) FROM rooms r WHERE r.hostelid = h.hostelid AND r.isactive = true) AS actual_beds_in_db
      FROM hostels h
      WHERE h.isactive = true
      ORDER BY h.hostelname
    `);

    console.log('\n📊 Calculated aggregations test:');
    console.log('='.repeat(100));
    let allMatch = true;
    aggregationResult.rows.forEach(row => {
      const roomMatch = row.calc_total_rooms === row.actual_rooms_in_db;
      const bedMatch = row.calc_total_beds === row.actual_beds_in_db;
      if (!roomMatch || !bedMatch) allMatch = false;

      console.log(`${row.hostelname}:`);
      console.log(`  Calculated from floors: ${row.calc_total_rooms} rooms, ${row.calc_total_beds} beds`);
      console.log(`  Actual in DB: ${row.actual_rooms_in_db} rooms, ${row.actual_beds_in_db} beds`);
      console.log(`  Status: ${roomMatch && bedMatch ? '✅ MATCH' : '❌ MISMATCH'}`);
      console.log('');
    });

    if (allMatch) {
      console.log('✅ All calculated aggregations match actual room data!');
    } else {
      console.log('⚠️  Some mismatches found - review the data above');
    }

    console.log('\n🎉 Migration completed successfully!');
    console.log('\nNext steps:');
    console.log('1. Update API endpoints in server/index.ts to use calculated totals');
    console.log('2. Update frontend TypeScript interfaces');
    console.log('3. Test all affected API endpoints');
    console.log('\nBackup table: _migration_backup_counts');

  } catch (err) {
    console.error('❌ Migration failed:', err.message);
    console.error(err);
    process.exit(1);
  } finally {
    await client.end();
  }
}

main();
