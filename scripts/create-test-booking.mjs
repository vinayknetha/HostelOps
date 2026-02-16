#!/usr/bin/env node
/**
 * Create a test booking with guest + room reservation + notifications.
 * Usage: DATABASE_URL="postgres://..." node scripts/create-test-booking.mjs
 */
import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function createTestBooking() {
  const client = await pool.connect();
  try {
    console.log('=== CHECKING PREREQUISITES ===');

    const tenantResult = await client.query('SELECT tenantid FROM tenants LIMIT 1');
    const tenantId = tenantResult.rows[0]?.tenantid;
    console.log('Tenant:', tenantId);

    // Pick an available room (or any room if none available)
    let roomResult = await client.query(`
      SELECT r.roomid, r.roomnumber, r.status, r.hostelid, rt.typename, rt.defaulttariff, h.hostelname
      FROM rooms r
      JOIN roomtypes rt ON r.roomtypeid = rt.roomtypeid
      JOIN hostels h ON r.hostelid = h.hostelid
      WHERE r.status = 'Available'
      LIMIT 1
    `);
    if (roomResult.rows.length === 0) {
      roomResult = await client.query(`
        SELECT r.roomid, r.roomnumber, r.status, r.hostelid, rt.typename, rt.defaulttariff, h.hostelname
        FROM rooms r
        JOIN roomtypes rt ON r.roomtypeid = rt.roomtypeid
        JOIN hostels h ON r.hostelid = h.hostelid
        LIMIT 1
      `);
    }
    const room = roomResult.rows[0];
    if (!room) { console.error('No rooms found!'); return; }
    const useHostelId = room.hostelid;
    console.log('Room:', room.roomnumber, room.typename, '₹' + room.defaulttariff, '(' + room.hostelname + ')');

    // Find an admin user for bookedbyuserid
    const usersResult = await client.query(`
      SELECT u.userid, u.firstname, u.lastname, u.email, r.rolename
      FROM users u
      JOIN userroles ur ON u.userid = ur.userid
      JOIN roles r ON ur.roleid = r.roleid
      WHERE u.isactive = true
      ORDER BY r.rolename
    `);

    const templateResult = await client.query("SELECT templateid, templatecode, subject, body, isactive FROM notificationtemplates");

    // Create
    console.log('\n=== CREATING TEST BOOKING ===');
    await client.query('BEGIN');

    // 1. Guest
    const guestResult = await client.query(`
      INSERT INTO guests (guestid, tenantid, firstname, lastname, email, phone, organization, designation, createdat)
      VALUES (gen_random_uuid(), $1, 'Ravi', 'Kumar', 'ravi.kumar@test.com', '+919876543210', 'IIT Madras', 'Professor', NOW())
      RETURNING guestid
    `, [tenantId]);
    const guestId = guestResult.rows[0].guestid;
    console.log('Guest created:', guestId);

    // 2. Booking
    const bookingNumber = 'BK-TEST-' + Date.now().toString(36).toUpperCase();
    const checkIn = '2026-02-20';
    const checkOut = '2026-02-22';
    const dailyRate = parseFloat(room.defaulttariff || '500') || 500;
    const nights = 2;
    const totalAmount = dailyRate * nights;
    const adminUser = usersResult.rows[0];

    const bookingResult = await client.query(`
      INSERT INTO bookings (
        bookingid, tenantid, bookingnumber, bookingtype, guestid, bookedbyuserid, invitedbyuserid,
        checkindate, checkoutdate, purpose, numberofguests, department, invitedby,
        totalamount, status, createdat
      ) VALUES (
        gen_random_uuid(), $1, $2, 'Guest', $3, $4, $4,
        $5, $6, 'Conference attendance', 1, 'Computer Science', 'Dr. Sharma',
        $7, 'PendingApproval', NOW()
      ) RETURNING bookingid, bookingnumber
    `, [tenantId, bookingNumber, guestId, adminUser?.userid, checkIn, checkOut, totalAmount]);
    const booking = bookingResult.rows[0];
    console.log('Booking created:', booking.bookingnumber);

    // 3. Room reservation
    await client.query(`
      INSERT INTO bookingrooms (bookingroomid, bookingid, roomid, checkindate, checkoutdate, numberofbeds, dailyrate, totalamount, status)
      VALUES (gen_random_uuid(), $1, $2, $3, $4, 1, $5, $6, 'Reserved')
    `, [booking.bookingid, room.roomid, checkIn, checkOut, dailyRate, totalAmount]);
    console.log('Room reserved:', room.roomnumber);

    // 4. Notifications — matches server's createNotificationsForBooking logic
    const template = templateResult.rows.find(t => t.templatecode === 'APPROVAL_REQUIRED' && t.isactive);

    const notifUsersResult = await client.query(`
      SELECT DISTINCT u.userid, u.firstname, u.lastname, u.email, r.rolename
      FROM users u
      JOIN userroles ur ON u.userid = ur.userid
      JOIN roles r ON ur.roleid = r.roleid
      WHERE u.isactive = true
        AND (
          (u.hostelid = $1 AND r.rolename IN ('Hostel Admin', 'Warden', 'Caretaker'))
          OR (r.rolename IN ('Super Admin', 'Hostel Administrator', 'Tenant Administrator'))
        )
    `, [useHostelId]);

    let notifCount = 0;
    for (const user of notifUsersResult.rows) {
      let subject = template?.subject || 'Approval Required - Booking {{BookingNumber}}';
      let body = template?.body || 'A new booking {{BookingNumber}} for {{GuestName}} requires your approval.';
      const approverName = `${user.firstname || ''} ${user.lastname || ''}`.trim();

      subject = subject.replace(/\{\{BookingNumber\}\}/g, booking.bookingnumber);
      body = body
        .replace(/\{\{BookingNumber\}\}/g, booking.bookingnumber)
        .replace(/\{\{GuestName\}\}/g, 'Ravi Kumar')
        .replace(/\{\{ApproverName\}\}/g, approverName)
        .replace(/\{\{Purpose\}\}/g, 'Conference attendance')
        .replace(/\{\{Organization\}\}/g, 'IIT Madras')
        .replace(/\{\{CheckInDate\}\}/g, new Date(checkIn).toLocaleDateString())
        .replace(/\{\{CheckOutDate\}\}/g, new Date(checkOut).toLocaleDateString());

      await client.query(`
        INSERT INTO notifications (
          notificationid, tenantid, templateid, channel, recipientuserid, recipientemail,
          subject, body, referencetype, referenceid, status, createdat
        ) VALUES (
          gen_random_uuid(), $1, $2, 'InApp', $3, $4,
          $5, $6, 'Booking', $7, 'Sent', NOW()
        )
      `, [tenantId, template?.templateid || null, user.userid, user.email, subject, body, booking.bookingid]);
      notifCount++;
      console.log(`  Notification → ${user.firstname} ${user.lastname} (${user.rolename})`);
    }

    await client.query('COMMIT');

    // Verify
    console.log('\n=== RESULT ===');
    const counts = {
      guests: (await client.query('SELECT COUNT(*) FROM guests')).rows[0].count,
      bookings: (await client.query('SELECT COUNT(*) FROM bookings')).rows[0].count,
      bookingrooms: (await client.query('SELECT COUNT(*) FROM bookingrooms')).rows[0].count,
      notifications: (await client.query('SELECT COUNT(*) FROM notifications')).rows[0].count,
    };
    console.log('Table counts:', counts);
    console.log(`Booking: ${booking.bookingnumber} | Notifications: ${notifCount}`);

  } catch (err) {
    await client.query('ROLLBACK');
    console.error('ROLLBACK - Error:', err.message);
    console.error(err);
  } finally {
    client.release();
    await pool.end();
  }
}

createTestBooking();
