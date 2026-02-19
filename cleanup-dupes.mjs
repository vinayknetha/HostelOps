import pg from 'pg';
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });

const b = await pool.query('SELECT bookingid, bookingnumber, status, totalamount FROM bookings ORDER BY createdat');
console.log('Bookings:', b.rows);

const n = await pool.query('SELECT referenceid, COUNT(*) as cnt FROM notifications GROUP BY referenceid');
console.log('Notifications by booking:', n.rows);

// Delete the first run's data (BK-TEST-MLPNKIIA)
const del1 = await pool.query("DELETE FROM notifications WHERE referenceid IN (SELECT bookingid FROM bookings WHERE bookingnumber = 'BK-TEST-MLPNKIIA')");
const del2 = await pool.query("DELETE FROM bookingrooms WHERE bookingid IN (SELECT bookingid FROM bookings WHERE bookingnumber = 'BK-TEST-MLPNKIIA')");
const del3 = await pool.query("DELETE FROM bookings WHERE bookingnumber = 'BK-TEST-MLPNKIIA'");
console.log('Cleaned up first run:', { notifications: del1.rowCount, bookingrooms: del2.rowCount, bookings: del3.rowCount });

// Remove orphan guest
const del4 = await pool.query("DELETE FROM guests WHERE email = 'ravi.kumar@test.com' AND guestid NOT IN (SELECT guestid FROM bookings WHERE guestid IS NOT NULL)");
console.log('Orphan guests removed:', del4.rowCount);

// Final state
const bf = await pool.query('SELECT bookingid, bookingnumber, status FROM bookings');
const nf = await pool.query('SELECT notificationid, recipientemail, subject, readat FROM notifications ORDER BY createdat');
const gf = await pool.query('SELECT guestid, firstname, lastname, email FROM guests');
console.log('\nFinal bookings:', bf.rows);
console.log('Final guests:', gf.rows);
console.log('Final notifications:');
for (const row of nf.rows) {
  console.log(`  ${row.recipientemail} | ${row.subject} | read: ${row.readat ? 'yes' : 'no'}`);
}
await pool.end();
