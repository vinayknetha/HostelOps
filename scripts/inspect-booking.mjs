#!/usr/bin/env node
import pg from 'pg';
const { Pool } = pg;

const connStr = process.env.DATABASE_URL;
const useSSL = connStr && (connStr.includes('neon.tech') || connStr.includes('sslmode=require'));
const pool = new Pool({ connectionString: connStr, ssl: useSSL ? { rejectUnauthorized: false } : false });

const bookingNumber = process.argv[2] || 'BK-TEST-MLPNKWNE';

async function inspect() {
  try {
    const b = await pool.query('SELECT * FROM bookings WHERE bookingnumber = $1', [bookingNumber]);
    if (b.rows.length === 0) { console.log('Booking not found:', bookingNumber); return; }
    const booking = b.rows[0];
    console.log('=== BOOKING ===');
    console.log('  ID:', booking.bookingid);
    console.log('  Number:', booking.bookingnumber);
    console.log('  Status:', booking.status);
    console.log('  PaymentStatus:', booking.paymentstatus);
    console.log('  BookingType:', booking.bookingtype);
    console.log('  GuestId:', booking.guestid);
    console.log('  InvitedBy:', booking.invitedby);
    console.log('  InvitedByUserId:', booking.invitedbyuserid);
    console.log('  BookedByUserId:', booking.bookedbyuserid);
    console.log('  Department:', booking.department);
    console.log('  CreatedAt:', booking.createdat);

    // Booking rooms
    const br = await pool.query(
      `SELECT br.*, r.roomnumber, r.hostelid as room_hostelid, h.hostelname
       FROM bookingrooms br
       LEFT JOIN rooms r ON br.roomid = r.roomid
       LEFT JOIN hostels h ON r.hostelid = h.hostelid
       WHERE br.bookingid = $1`, [booking.bookingid]
    );
    console.log('\n=== BOOKING ROOMS ===');
    if (br.rows.length === 0) console.log('  No rooms assigned');
    for (const room of br.rows) {
      console.log(`  Room: ${room.roomnumber} | Hostel: ${room.hostelname} (${room.room_hostelid}) | Status: ${room.status}`);
    }

    // Approval history
    const ah = await pool.query(
      `SELECT ah.*, u.firstname, u.lastname, u.email
       FROM approvalhistory ah
       LEFT JOIN users u ON ah.approveruserid = u.userid
       WHERE ah.bookingid = $1
       ORDER BY ah.actionat`, [booking.bookingid]
    );
    console.log('\n=== APPROVAL HISTORY ===');
    if (ah.rows.length === 0) console.log('  No approval history records');
    for (const a of ah.rows) {
      console.log(`  LevelOrder: ${a.levelorder} | Action: ${a.action} | By: ${a.firstname || ''} ${a.lastname || ''} (${a.email || 'N/A'}) | At: ${a.actionat} | Comments: ${a.comments || ''}`);
    }

    // Approval levels config
    const al = await pool.query('SELECT * FROM approvallevels ORDER BY levelorder');
    console.log('\n=== APPROVAL LEVELS CONFIG ===');
    if (al.rows.length === 0) console.log('  No approval levels configured');
    for (const l of al.rows) {
      console.log(`  Order: ${l.levelorder} | Name: ${l.levelname} | Role: ${l.rolecode || l.roleid || 'N/A'} | Active: ${l.isactive}`);
    }

    // Notifications
    const n = await pool.query(
      `SELECT n.subject, n.status, n.createdat, u.firstname, u.lastname, u.email
       FROM notifications n
       LEFT JOIN users u ON n.recipientuserid = u.userid
       WHERE n.referenceid = $1
       ORDER BY n.createdat`, [booking.bookingid]
    );
    console.log('\n=== NOTIFICATIONS ===');
    if (n.rows.length === 0) console.log('  No notifications');
    for (const notif of n.rows) {
      console.log(`  "${notif.subject}" → ${notif.firstname || ''} ${notif.lastname || ''} (${notif.email || 'N/A'}) | ${notif.status}`);
    }

  } catch (err) {
    console.error('Error:', err.message);
  } finally {
    await pool.end();
  }
}

inspect();
