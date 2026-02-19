import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function createTestBooking() {
  const client = await pool.connect();
  try {
    // 1. Check available rooms, hostels, users, templates
    console.log('=== CHECKING PREREQUISITES ===');

    const tenantResult = await client.query('SELECT tenantid FROM tenants LIMIT 1');
    const tenantId = tenantResult.rows[0]?.tenantid;
    console.log('Tenant:', tenantId);

    const hostelResult = await client.query('SELECT hostelid, hostelname FROM hostels WHERE isactive = true LIMIT 1');
    const hostel = hostelResult.rows[0];
    console.log('Hostel:', hostel?.hostelid, hostel?.hostelname);

    // Try Available first, then any room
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
    // Use the room's hostel for consistency
    const useHostelId = room.hostelid;
    const useHostelName = room.hostelname;
    console.log('Room:', room.roomid, room.roomnumber, room.typename, '₹' + room.defaulttariff, '(hostel:', useHostelName + ')');

    const usersResult = await client.query(`
      SELECT u.userid, u.firstname, u.lastname, u.email, u.hostelid, r.rolename
      FROM users u
      JOIN userroles ur ON u.userid = ur.userid
      JOIN roles r ON ur.roleid = r.roleid
      WHERE u.isactive = true
      ORDER BY r.rolename
    `);
    console.log('\nAdmin users who will receive notifications:');
    for (const u of usersResult.rows) {
      console.log(`  ${u.firstname} ${u.lastname} (${u.email}) - ${u.rolename} - hostelId: ${u.hostelid}`);
    }

    const templateResult = await client.query("SELECT templateid, templatecode, subject, isactive FROM notificationtemplates");
    console.log('\nNotification templates:');
    for (const t of templateResult.rows) {
      console.log(`  ${t.templatecode}: "${t.subject}" (active: ${t.isactive})`);
    }

    // 2. Create guest
    console.log('\n=== CREATING TEST BOOKING ===');
    await client.query('BEGIN');

    const guestResult = await client.query(`
      INSERT INTO guests (guestid, tenantid, firstname, lastname, email, phone, organization, designation, createdat)
      VALUES (gen_random_uuid(), $1, 'Ravi', 'Kumar', 'ravi.kumar@test.com', '+919876543210', 'IIT Madras', 'Professor', NOW())
      RETURNING guestid
    `, [tenantId]);
    const guestId = guestResult.rows[0].guestid;
    console.log('Guest created:', guestId);

    // 3. Create booking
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
    console.log('Booking created:', booking.bookingid, booking.bookingnumber);

    // 4. Create bookingrooms entry
    await client.query(`
      INSERT INTO bookingrooms (bookingroomid, bookingid, roomid, checkindate, checkoutdate, numberofbeds, dailyrate, totalamount, status)
      VALUES (gen_random_uuid(), $1, $2, $3, $4, 1, $5, $6, 'Reserved')
    `, [booking.bookingid, room.roomid, checkIn, checkOut, dailyRate, totalAmount]);
    console.log('Room reserved:', room.roomnumber);

    // 5. Create notifications (replicating server's createNotificationsForBooking logic)
    const template = templateResult.rows.find(t => t.templatecode === 'APPROVAL_REQUIRED' && t.isactive);

    // Get admin users (try hostel-specific first, fall back to all admins)
    let notifUsersResult = await client.query(`
      SELECT DISTINCT u.userid, u.firstname, u.lastname, u.email, r.rolename
      FROM users u
      JOIN userroles ur ON u.userid = ur.userid
      JOIN roles r ON ur.roleid = r.roleid
      WHERE u.hostelid = $1
        AND u.isactive = true
        AND r.rolename IN ('Hostel Admin', 'Warden', 'Caretaker', 'Super Admin')
    `, [useHostelId]);

    // If no hostel-specific users, get key admins (Super Admin, Hostel Admin, Tenant Admin)
    if (notifUsersResult.rows.length === 0) {
      console.log('  No hostel-specific admins, falling back to all key admins...');
      notifUsersResult = await client.query(`
        SELECT DISTINCT u.userid, u.firstname, u.lastname, u.email, r.rolename
        FROM users u
        JOIN userroles ur ON u.userid = ur.userid
        JOIN roles r ON ur.roleid = r.roleid
        WHERE u.isactive = true
          AND r.rolename IN ('Hostel Administrator', 'Tenant Administrator', 'Super Admin')
        LIMIT 5
      `);
    }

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
      console.log(`  Notification sent to: ${user.firstname} ${user.lastname} (${user.rolename})`);
    }

    // If no hostel-specific users found, also try users without hostelid filter (Super Admin)
    if (notifCount === 0) {
      console.log('  No hostel-specific admins found. Sending to all admins...');
      const allAdminsResult = await client.query(`
        SELECT DISTINCT u.userid, u.firstname, u.lastname, u.email, r.rolename
        FROM users u
        JOIN userroles ur ON u.userid = ur.userid
        JOIN roles r ON ur.roleid = r.roleid
        WHERE u.isactive = true
          AND r.rolename IN ('Hostel Admin', 'Warden', 'Caretaker', 'Super Admin')
      `);
      for (const user of allAdminsResult.rows) {
        let subject = template?.subject || 'Approval Required - Booking {{BookingNumber}}';
        let body = template?.body || 'A new booking {{BookingNumber}} for {{GuestName}} requires your approval.';
        subject = subject.replace(/\{\{BookingNumber\}\}/g, booking.bookingnumber);
        body = body
          .replace(/\{\{BookingNumber\}\}/g, booking.bookingnumber)
          .replace(/\{\{GuestName\}\}/g, 'Ravi Kumar')
          .replace(/\{\{ApproverName\}\}/g, `${user.firstname || ''} ${user.lastname || ''}`.trim())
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
        console.log(`  Notification sent to: ${user.firstname} ${user.lastname} (${user.rolename})`);
      }
    }

    await client.query('COMMIT');

    // 6. Verify
    console.log('\n=== VERIFICATION ===');
    const counts = {
      guests: (await client.query('SELECT COUNT(*) FROM guests')).rows[0].count,
      bookings: (await client.query('SELECT COUNT(*) FROM bookings')).rows[0].count,
      bookingrooms: (await client.query('SELECT COUNT(*) FROM bookingrooms')).rows[0].count,
      notifications: (await client.query('SELECT COUNT(*) FROM notifications')).rows[0].count,
    };
    console.log('Table counts:', counts);

    const notifs = await client.query(`
      SELECT n.subject, n.recipientemail, n.status, n.referencetype, n.createdat, n.readat
      FROM notifications n
      ORDER BY n.createdat DESC
    `);
    console.log('\nAll notifications:');
    for (const n of notifs.rows) {
      console.log(`  To: ${n.recipientemail} | "${n.subject}" | read: ${n.readat ? 'yes' : 'no'} | ${n.status}`);
    }

    console.log('\nTest booking + notifications created successfully!');
    console.log(`Booking number: ${booking.bookingnumber}`);
    console.log(`Notifications created: ${notifCount}`);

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
