#!/usr/bin/env node
/**
 * Delete ALL booking, guest, notification, and transaction data.
 * Deletes in correct FK order. Does NOT touch rooms, hostels, users, or config.
 * Usage: DATABASE_URL="postgres://..." node scripts/cleanup-booking-data.mjs
 */
import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function cleanup() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const tables = ['notifications', 'paymentlinks', 'approvalhistory', 'bookingguests', 'bookingrooms', 'payments', 'bookings', 'guests', 'auditlogs'];

    console.log('=== BEFORE CLEANUP ===');
    for (const t of tables) {
      const r = await client.query(`SELECT COUNT(*) FROM ${t}`);
      console.log(`  ${t}: ${r.rows[0].count} rows`);
    }

    // Delete in correct FK order (child tables first)
    console.log('\n=== DELETING ===');

    let res = await client.query('DELETE FROM notifications');
    console.log(`  notifications: ${res.rowCount} deleted`);

    res = await client.query('DELETE FROM paymentlinks');
    console.log(`  paymentlinks: ${res.rowCount} deleted`);

    res = await client.query('DELETE FROM approvalhistory');
    console.log(`  approvalhistory: ${res.rowCount} deleted`);

    res = await client.query('DELETE FROM bookingguests');
    console.log(`  bookingguests: ${res.rowCount} deleted`);

    res = await client.query('DELETE FROM bookingrooms');
    console.log(`  bookingrooms: ${res.rowCount} deleted`);

    res = await client.query('DELETE FROM payments');
    console.log(`  payments: ${res.rowCount} deleted`);

    res = await client.query('DELETE FROM bookings');
    console.log(`  bookings: ${res.rowCount} deleted`);

    res = await client.query('DELETE FROM guests');
    console.log(`  guests: ${res.rowCount} deleted`);

    res = await client.query(`DELETE FROM auditlogs WHERE entitytype IN ('booking', 'guest', 'payment', 'approval', 'Booking', 'Guest', 'Payment')`);
    console.log(`  auditlogs (booking-related): ${res.rowCount} deleted`);

    res = await client.query('DELETE FROM roomactivity');
    console.log(`  roomactivity: ${res.rowCount} deleted`);

    await client.query('COMMIT');

    console.log('\n=== AFTER CLEANUP ===');
    for (const t of tables) {
      const r = await client.query(`SELECT COUNT(*) FROM ${t}`);
      console.log(`  ${t}: ${r.rows[0].count} rows`);
    }

    console.log('\nCleanup complete!');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('ROLLBACK - Error:', err.message);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

cleanup();
