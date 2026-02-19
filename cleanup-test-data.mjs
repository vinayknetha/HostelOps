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

    // Count before deletion
    console.log('=== BEFORE CLEANUP ===');
    const tables = ['notifications', 'paymentlinks', 'approvalhistory', 'bookingguests', 'bookingrooms', 'payments', 'bookings', 'guests', 'auditlogs'];
    for (const t of tables) {
      const r = await client.query(`SELECT COUNT(*) FROM ${t}`);
      console.log(`  ${t}: ${r.rows[0].count} rows`);
    }

    // Delete in correct FK order (child tables first)
    console.log('\n=== DELETING ===');

    // 1. Notifications (no FK to bookings, but clear them)
    let res = await client.query('DELETE FROM notifications');
    console.log(`  notifications: ${res.rowCount} deleted`);

    // 2. Payment links (FK to bookings + payments)
    res = await client.query('DELETE FROM paymentlinks');
    console.log(`  paymentlinks: ${res.rowCount} deleted`);

    // 3. Approval history (FK to bookings + approvallevels)
    res = await client.query('DELETE FROM approvalhistory');
    console.log(`  approvalhistory: ${res.rowCount} deleted`);

    // 4. Booking guests (FK to bookings + guests + rooms)
    res = await client.query('DELETE FROM bookingguests');
    console.log(`  bookingguests: ${res.rowCount} deleted`);

    // 5. Booking rooms (FK to bookings + rooms)
    res = await client.query('DELETE FROM bookingrooms');
    console.log(`  bookingrooms: ${res.rowCount} deleted`);

    // 6. Payments (FK to bookings)
    res = await client.query('DELETE FROM payments');
    console.log(`  payments: ${res.rowCount} deleted`);

    // 7. Bookings (central table, after all dependents removed)
    res = await client.query('DELETE FROM bookings');
    console.log(`  bookings: ${res.rowCount} deleted`);

    // 8. Guests (after bookingguests removed)
    res = await client.query('DELETE FROM guests');
    console.log(`  guests: ${res.rowCount} deleted`);

    // 9. Audit logs related to booking/guest entities
    res = await client.query(`DELETE FROM auditlogs WHERE entitytype IN ('booking', 'guest', 'payment', 'approval', 'Booking', 'Guest', 'Payment')`);
    console.log(`  auditlogs (booking-related): ${res.rowCount} deleted`);

    // 10. Room activity logs
    res = await client.query('DELETE FROM roomactivity');
    console.log(`  roomactivity: ${res.rowCount} deleted`);

    await client.query('COMMIT');

    // Verify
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
