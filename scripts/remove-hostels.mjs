#!/usr/bin/env node
import pg from 'pg';
const { Pool } = pg;

const connStr = process.env.DATABASE_URL;
const useSSL = connStr && (connStr.includes('neon.tech') || connStr.includes('sslmode=require'));
const pool = new Pool({ connectionString: connStr, ssl: useSSL ? { rejectUnauthorized: false } : false });

const HOSTELS_TO_REMOVE = ['GHL', 'ATITHI'];

async function run() {
  for (const code of HOSTELS_TO_REMOVE) {
    const h = await pool.query('SELECT hostelid, hostelname, hostelcode FROM hostels WHERE hostelcode = $1', [code]);
    if (h.rows.length === 0) { console.log(code, '- not found, skipping'); continue; }
    const hostel = h.rows[0];
    const id = hostel.hostelid;
    console.log(`\n=== Removing: ${hostel.hostelname} (${code}) - ID: ${id} ===`);

    // Check for rooms and linked bookings
    const rooms = await pool.query('SELECT roomid FROM rooms WHERE hostelid = $1', [id]);
    const roomIds = rooms.rows.map(r => r.roomid);
    console.log('  Rooms:', roomIds.length);

    if (roomIds.length > 0) {
      // Find bookings that reference these rooms
      const br = await pool.query('SELECT DISTINCT bookingid, roomid FROM bookingrooms WHERE roomid = ANY($1)', [roomIds]);
      console.log('  Booking Rooms:', br.rowCount);

      if (br.rowCount > 0) {
        const bookingIds = [...new Set(br.rows.map(r => r.bookingid))];
        console.log('  Linked Bookings:', bookingIds.length);

        // Delete approval history and notifications for these bookings
        await pool.query('DELETE FROM approvalhistory WHERE bookingid = ANY($1)', [bookingIds]);
        await pool.query('DELETE FROM notifications WHERE bookingid = ANY($1)', [bookingIds]);
        console.log('  Deleted approval history and notifications');

        // Delete booking rooms
        await pool.query('DELETE FROM bookingrooms WHERE roomid = ANY($1)', [roomIds]);
        console.log('  Deleted booking rooms');

        // Delete bookings (only those with no remaining rooms)
        for (const bkId of bookingIds) {
          const remaining = await pool.query('SELECT count(*) as cnt FROM bookingrooms WHERE bookingid = $1', [bkId]);
          if (parseInt(remaining.rows[0].cnt) === 0) {
            await pool.query('DELETE FROM bookings WHERE bookingid = $1', [bkId]);
          }
        }
        console.log('  Cleaned up orphaned bookings');
      }
    }

    // Delete rooms
    if (roomIds.length > 0) {
      await pool.query('DELETE FROM rooms WHERE hostelid = $1', [id]);
      console.log('  Deleted', roomIds.length, 'rooms');
    }

    // Delete hostel floors
    const floors = await pool.query('DELETE FROM hostelfloors WHERE hostelid = $1 RETURNING id', [id]);
    console.log('  Deleted', floors.rowCount, 'floors');

    // Delete buildings
    const buildings = await pool.query('DELETE FROM buildings WHERE hostelid = $1 RETURNING buildingid', [id]);
    console.log('  Deleted', buildings.rowCount, 'buildings');

    // Delete hostel wardens
    const wardens = await pool.query('DELETE FROM hostelwardens WHERE hostelid = $1 RETURNING hostelwardenid', [id]);
    console.log('  Deleted', wardens.rowCount, 'warden assignments');

    // Delete hostel
    await pool.query('DELETE FROM hostels WHERE hostelid = $1', [id]);
    console.log('  Deleted hostel');
  }

  console.log('\nDone. Remaining hostels:');
  const remaining = await pool.query('SELECT hostelname, hostelcode FROM hostels ORDER BY hostelname');
  for (const r of remaining.rows) {
    console.log(' ', r.hostelname, '(' + r.hostelcode + ')');
  }

  await pool.end();
}

run().catch(err => { console.error(err); process.exit(1); });
