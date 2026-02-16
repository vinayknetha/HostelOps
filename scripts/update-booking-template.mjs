#!/usr/bin/env node
/**
 * Replace all hardcoded values in notification templates with configurable variables.
 * Variables resolve from systemconfigurations at notification time.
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

// All templates with hardcoded values replaced by variables
const templateUpdates = {
  APPROVAL_REQUIRED: {
    body: `Dear {{ApproverName}},

A new booking requires your approval.

Booking Number: {{BookingNumber}}
Guest: {{GuestName}}
Organization: {{Organization}}
Purpose: {{Purpose}}
Dates: {{CheckInDate}} to {{CheckOutDate}}

Please login to approve or reject this booking.

Best regards,
{{InstitutionName}}`
  },

  APPROVAL_REQUIRED_1: {
    body: `Dear {{ApproverName}},

A new booking request requires your approval as Inviting Staff (Level 1).

Booking Number: {{BookingNumber}}
Guest: {{GuestName}}
Organization: {{Organization}}
Purpose: {{Purpose}}
Dates: {{CheckInDate}} to {{CheckOutDate}}

Please login to review and forward this booking to the next approval level.

Best regards,
{{InstitutionName}}`
  },

  APPROVAL_REQUIRED_2: {
    body: `Dear {{ApproverName}},

A booking request has been forwarded to you for approval as Reporting Authority (Level 2).

Booking Number: {{BookingNumber}}
Guest: {{GuestName}}
Organization: {{Organization}}
Purpose: {{Purpose}}
Dates: {{CheckInDate}} to {{CheckOutDate}}
Approved By: Level 1 - Inviting Staff

Please login to review and forward this booking to the Hostel Administration for final approval.

Best regards,
{{InstitutionName}}`
  },

  APPROVAL_REQUIRED_3: {
    body: `Dear {{ApproverName}},

A booking request requires your final approval as Hostel Administration (Level 3).

Booking Number: {{BookingNumber}}
Guest: {{GuestName}}
Organization: {{Organization}}
Purpose: {{Purpose}}
Dates: {{CheckInDate}} to {{CheckOutDate}}
Previous Approvals: Level 1 (Inviting Staff) and Level 2 (Reporting Authority)

Please login to give the final approval or reject this booking.

Best regards,
{{InstitutionName}}`
  },

  BOOKING_CONFIRMED: {
    body: `Dear {{GuestName}},

Your booking has been confirmed.

Booking Details:
Booking Number: {{BookingNumber}}
Room: {{RoomNumber}}
Check-in: {{CheckInDate}}
Check-out: {{CheckOutDate}}
Total Amount: Rs.{{TotalAmount}}

Address: {{InstitutionAddress}}
Contact: {{ContactNumber}}

Best regards,
{{InstitutionName}}`
  },

  BOOKING_PENDING: {
    body: `Dear {{GuestName}},

Your booking request has been received and is pending approval.

Booking Number: {{BookingNumber}}
Requested Dates: {{CheckInDate}} to {{CheckOutDate}}

Track your booking status: {{BookingStatusUrl}}

You will be notified once your booking is approved.

Best regards,
{{InstitutionName}}`
  },

  CHECKIN_REMINDER: {
    body: `Dear {{GuestName}},

This is a reminder about your upcoming stay.

Check-in Date: {{CheckInDate}}
Check-in Time: {{CheckInTime}} onwards
Room: {{RoomNumber}}

Please carry a valid ID proof for verification.

Contact: {{ContactNumber}}

Best regards,
{{InstitutionName}}`
  },

  PAYMENT_RECEIPT: {
    body: `Dear {{GuestName}},

Thank you for your payment.

Payment Details:
Booking Number: {{BookingNumber}}
Amount Paid: Rs.{{Amount}}
Payment Date: {{PaymentDate}}
Transaction ID: {{TransactionId}}

Best regards,
{{InstitutionName}}`
  }
};

async function updateTemplates() {
  try {
    const current = await pool.query(
      'SELECT templateid, templatecode, templatename, body FROM notificationtemplates ORDER BY templatecode'
    );

    console.log(`Found ${current.rows.length} templates\n`);

    let updated = 0;
    let skipped = 0;

    for (const t of current.rows) {
      const update = templateUpdates[t.templatecode];
      if (!update) {
        console.log(`SKIP: ${t.templatecode} — no update defined`);
        skipped++;
        continue;
      }

      // Check if already updated (contains {{InstitutionName}})
      if (t.body && t.body.includes('{{InstitutionName}}')) {
        console.log(`SKIP: ${t.templatecode} — already uses configurable variables`);
        skipped++;
        continue;
      }

      await pool.query(
        'UPDATE notificationtemplates SET body = $1, updatedat = NOW() WHERE templateid = $2',
        [update.body, t.templateid]
      );
      console.log(`UPDATED: ${t.templatecode} (${t.templatename})`);
      updated++;
    }

    console.log(`\nDone: ${updated} updated, ${skipped} skipped`);

    // Verify
    console.log('\n=== VERIFICATION ===');
    const verify = await pool.query(
      'SELECT templatecode, body FROM notificationtemplates ORDER BY templatecode'
    );
    for (const t of verify.rows) {
      const hasHardcoded = t.body && (
        t.body.includes('NIT Calicut') ||
        t.body.includes('0495-') ||
        t.body.includes('673601') ||
        t.body.includes('12:00 PM')
      );
      console.log(`  ${t.templatecode}: ${hasHardcoded ? 'STILL HAS HARDCODED VALUES' : 'OK — all configurable'}`);
    }
  } catch (err) {
    console.error('Error:', err.message);
  } finally {
    await pool.end();
  }
}

updateTemplates();
