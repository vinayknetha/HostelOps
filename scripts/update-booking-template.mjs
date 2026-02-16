#!/usr/bin/env node
/**
 * Update the BOOKING_PENDING notification template to include {{BookingStatusUrl}}.
 * Usage: DATABASE_URL="postgres://..." node scripts/update-booking-template.mjs
 */
import pg from 'pg';
const { Pool } = pg;

const connStr = process.env.DATABASE_URL;
const useSSL = connStr && (connStr.includes('neon.tech') || connStr.includes('sslmode=require'));
const pool = new Pool({
  connectionString: connStr,
  ssl: useSSL ? { rejectUnauthorized: false } : false
});

async function updateTemplate() {
  try {
    // Check current template
    const current = await pool.query(
      "SELECT templateid, templatecode, templatename, subject, body FROM notificationtemplates WHERE templatecode = 'BOOKING_PENDING'"
    );

    if (current.rows.length === 0) {
      console.log('No BOOKING_PENDING template found.');
      return;
    }

    const t = current.rows[0];
    console.log('=== CURRENT TEMPLATE ===');
    console.log(`  Code: ${t.templatecode}`);
    console.log(`  Name: ${t.templatename}`);
    console.log(`  Subject: ${t.subject}`);
    console.log(`  Body: ${t.body}`);

    // Check if already has BookingStatusUrl
    if (t.body && t.body.includes('{{BookingStatusUrl}}')) {
      console.log('\nTemplate already contains {{BookingStatusUrl}}. No update needed.');
      return;
    }

    const newBody = `Dear {{GuestName}},

Your booking request has been received and is pending approval.

Booking Number: {{BookingNumber}}
Requested Dates: {{CheckInDate}} to {{CheckOutDate}}

Track your booking status: {{BookingStatusUrl}}

You will be notified once your booking is approved.

Best regards,
NIT Calicut Guest House`;

    const result = await pool.query(
      `UPDATE notificationtemplates SET body = $1, updatedat = NOW() WHERE templateid = $2 RETURNING templateid, body`,
      [newBody, t.templateid]
    );

    console.log('\n=== UPDATED TEMPLATE ===');
    console.log(`  Body:\n${result.rows[0].body}`);
    console.log('\nTemplate updated successfully!');
  } catch (err) {
    console.error('Error:', err.message);
  } finally {
    await pool.end();
  }
}

updateTemplate();
