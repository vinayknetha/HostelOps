import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { Pool } from 'pg';
import { registerObjectStorageRoutes, ObjectStorageService } from './replit_integrations/object_storage';
import multer from 'multer';
import * as XLSX from 'xlsx';
import bcrypt from 'bcryptjs';
import nodemailer from 'nodemailer';
import { signAccessToken, signRefreshToken, verifyToken, verifyRefreshToken } from './utils/jwt.js';
import { getTenantId } from './utils/tenant.js';
import { authMiddleware, requireRole } from './middleware/auth.js';

// Role groups for RBAC
const ADMIN: string[] = ['SUPER_ADMIN', 'TENANT_ADMIN'];
const HOSTEL_MGMT: string[] = ['SUPER_ADMIN', 'TENANT_ADMIN', 'HOSTEL_ADMIN'];
const STAFF: string[] = ['SUPER_ADMIN', 'TENANT_ADMIN', 'HOSTEL_ADMIN', 'WARDEN', 'CARETAKER'];

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },  // 5MB max
  fileFilter: (_req, file, cb) => {
    const allowed = ['.xlsx', '.xls'];
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, allowed.includes(ext));
  },
});
const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },  // 5MB max
  fileFilter: (_req, file, cb) => {
    cb(null, file.mimetype.startsWith('image/'));
  },
});
const idProofUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },  // 5MB max
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    cb(null, allowed.includes(file.mimetype));
  },
});

const app = express();
app.set('trust proxy', 1); // Trust first proxy (Replit) so req.protocol reflects X-Forwarded-Proto
const PORT = parseInt(process.env.PORT || '5000', 10);

app.use(cors({
  origin: [
    'http://localhost:3000',
    'http://localhost:5000',
    'http://localhost:5173',
    'https://nitchostel.in',
    'https://www.nitchostel.in',
    'https://hostelops-qa.netlify.app',
    /\.replit\.dev$/,
    /\.replit\.app$/,
    /\.repl\.co$/,
    ...(process.env.CORS_ORIGINS ? process.env.CORS_ORIGINS.split(',') : []),
  ],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
}));
app.use(express.json({
  limit: '10mb',
  verify: (req: any, _res, buf) => {
    // Save raw body for Razorpay webhook signature verification
    if (req.url === '/api/payment/webhook' || req.url === '/api/v1/payment/webhook') {
      req.rawBody = buf.toString();
    }
  },
}));

// Normalize /api/v1/* to /api/* so frontend v1-prefixed calls hit existing routes
app.use((req, _res, next) => {
  if (req.url.startsWith('/api/v1/')) {
    req.url = '/api/' + req.url.slice('/api/v1/'.length);
  }
  next();
});

// Test email endpoint — open in browser: /api/test-email?to=you@example.com
// Registered BEFORE auth middleware so it doesn't need authentication
app.get('/api/test-email', async (req, res) => {
  try {
    const to = (req.query.to as string || '').trim();
    const smtpStatus = {
      host: process.env.SMTP_HOST || '(not set)',
      user: process.env.SMTP_USER ? '***configured***' : '(not set)',
      pass: process.env.SMTP_PASS ? '***configured***' : '(not set)',
      port: process.env.SMTP_PORT || '(not set)',
      fromName: process.env.SMTP_FROM_NAME || '(not set, defaults to HostelOps)',
      from: process.env.SMTP_FROM || process.env.SMTP_USER || '(not set)',
    };

    // Show all env keys containing SMTP, EMAIL, or GMAIL (values hidden)
    const envKeys = Object.keys(process.env)
      .filter(k => /smtp|email|gmail|mail/i.test(k))
      .map(k => `${k}=${process.env[k] ? '***set***' : '(empty)'}`);

    if (!to) {
      return res.json({ usage: '/api/test-email?to=you@example.com', smtp: smtpStatus, envKeys });
    }

    const host = process.env.SMTP_HOST;
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;
    if (!host || !user) {
      return res.json({ success: false, error: 'SMTP_HOST or SMTP_USER not set', smtp: smtpStatus });
    }

    const fromName = process.env.SMTP_FROM_NAME || 'HostelOps';
    const fromAddr = process.env.SMTP_FROM || user;

    const transport = nodemailer.createTransport({
      host,
      port: parseInt(process.env.SMTP_PORT || '587', 10),
      secure: process.env.SMTP_PORT === '465',
      auth: { user, pass },
    });

    await transport.sendMail({
      from: `"${fromName}" <${fromAddr}>`,
      to,
      subject: `[HostelOps] Test Email - ${new Date().toLocaleString()}`,
      text: `This is a test email from HostelOps.\nFrom: "${fromName}" <${fromAddr}>\nSent: ${new Date().toISOString()}`,
      html: `<div style="font-family:sans-serif;padding:20px;max-width:500px;margin:auto;border:1px solid #e5e7eb;border-radius:12px">
        <h2 style="color:#f59e0b">HostelOps - Test Email</h2>
        <p>If you see this, email delivery is working correctly.</p>
        <hr style="border:none;border-top:1px solid #e5e7eb;margin:16px 0"/>
        <p style="font-size:13px;color:#6b7280">From: "${fromName}" &lt;${fromAddr}&gt;<br/>Sent: ${new Date().toISOString()}</p>
      </div>`,
    });

    res.json({ success: true, message: `Test email sent to ${to}`, from: `"${fromName}" <${fromAddr}>`, smtp: smtpStatus });
  } catch (err: any) {
    res.json({ success: false, error: err.message, code: err.code });
  }
});

// Test all notification templates — creates a test booking and queues every template
// /api/test-booking-notification?email=recipient@example.com — sends all templates to this email
// /api/test-booking-notification?email=recipient@example.com&template=BOOKING_PENDING — send one template only
app.get('/api/test-booking-notification', async (req, res) => {
  const client = await pool.connect();
  try {
    const recipientEmail = (req.query.email as string || '').trim();
    const filterTemplate = (req.query.template as string || '').trim().toUpperCase();
    if (!recipientEmail) {
      return res.json({
        usage: '/api/test-booking-notification?email=you@example.com',
        templates: ['APPROVAL_REQUIRED', 'APPROVAL_REQUIRED_1', 'APPROVAL_REQUIRED_2', 'BOOKING_PENDING', 'BOOKING_RECEIVED', 'BOOKING_CONFIRMED'],
        options: 'Add &template=BOOKING_PENDING to test a single template',
        description: 'Queues all notification templates with sample data. Emails sent within 60s by background processor.',
      });
    }

    const tenantResult = await client.query('SELECT tenantid FROM tenants LIMIT 1');
    const tenantId = tenantResult.rows[0]?.tenantid;
    if (!tenantId) return res.json({ success: false, error: 'No tenant found' });

    // Find a staff user for invitedbyuserid (NOT NULL column)
    const staffResult = await client.query(
      "SELECT userid, firstname, lastname, email FROM users WHERE isactive = true LIMIT 1"
    );
    const staffUser = staffResult.rows[0];
    if (!staffUser) return res.json({ success: false, error: 'No active users found' });

    // Find a hostel and room
    const roomResult = await client.query(`
      SELECT r.roomid, r.roomnumber, r.hostelid, rt.defaulttariff, h.hostelname
      FROM rooms r JOIN roomtypes rt ON r.roomtypeid = rt.roomtypeid JOIN hostels h ON r.hostelid = h.hostelid
      WHERE r.status = 'Available' LIMIT 1
    `);
    const room = roomResult.rows[0];
    if (!room) return res.json({ success: false, error: 'No available rooms found' });

    await client.query('BEGIN');

    // Create test guest with the recipient email
    const guestResult = await client.query(`
      INSERT INTO guests (guestid, tenantid, firstname, lastname, email, phone, organization, designation, createdat)
      VALUES (gen_random_uuid(), $1, 'Sample', 'Guest', $2, '+919876543210', 'Indian Institute of Technology', 'Visiting Professor', NOW())
      RETURNING guestid
    `, [tenantId, recipientEmail]);
    const guestId = guestResult.rows[0].guestid;

    // Create test booking
    const bookingNumber = 'BK-TEST-' + Date.now().toString(36).toUpperCase();
    const checkIn = new Date(); checkIn.setDate(checkIn.getDate() + 7);
    const checkOut = new Date(); checkOut.setDate(checkOut.getDate() + 10);
    const checkInStr = checkIn.toISOString().split('T')[0];
    const checkOutStr = checkOut.toISOString().split('T')[0];
    const dailyRate = parseFloat(room.defaulttariff || '500') || 500;
    const totalAmount = dailyRate * 3;

    const bookingResult = await client.query(`
      INSERT INTO bookings (
        bookingid, tenantid, bookingnumber, bookingtype, guestid, bookedbyuserid, invitedbyuserid,
        checkindate, checkoutdate, purpose, numberofguests, department, invitedby,
        totalamount, status, createdat
      ) VALUES (
        gen_random_uuid(), $1, $2, 'Guest', $3, $4, $4,
        $5, $6, 'Conference on Advanced Computing', 1, 'Computer Science & Engineering',
        $7, $8, 'PendingApproval', NOW()
      ) RETURNING bookingid, bookingnumber
    `, [tenantId, bookingNumber, guestId, staffUser.userid, checkInStr, checkOutStr,
        `${staffUser.firstname || ''} ${staffUser.lastname || ''}`.trim(), totalAmount]);

    const booking = bookingResult.rows[0];

    // Reserve the room
    await client.query(`
      INSERT INTO bookingrooms (bookingroomid, bookingid, roomid, checkindate, checkoutdate, numberofbeds, dailyrate, totalamount, status)
      VALUES (gen_random_uuid(), $1, $2, $3, $4, 1, $5, $6, 'Reserved')
    `, [booking.bookingid, room.roomid, checkInStr, checkOutStr, dailyRate, totalAmount]);

    await client.query('COMMIT');

    // Fetch system configs
    const configResult = await pool.query('SELECT configkey, configvalue FROM systemconfigurations');
    const configs: Record<string, string> = {};
    for (const row of configResult.rows) configs[row.configkey] = row.configvalue || '';

    const baseUrl = `${req.protocol}://${req.headers.host}`;

    // Sample template variables
    const sampleVars: Record<string, string> = {
      BookingNumber: booking.bookingnumber,
      GuestName: 'Sample Guest',
      CheckInDate: checkIn.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
      CheckOutDate: checkOut.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
      Purpose: 'Conference on Advanced Computing',
      Organization: 'Indian Institute of Technology',
      BookingStatusUrl: `${baseUrl}/booking-status?ref=${booking.bookingnumber}`,
      ApproverName: `${staffUser.firstname || ''} ${staffUser.lastname || ''}`.trim(),
      HostelName: room.hostelname || 'Guest House',
      RoomNumber: room.roomnumber || 'G-101',
      Amount: Number(totalAmount).toLocaleString('en-IN'),
      PaymentRef: 'PAY-20260222-TEST',
      PaymentDate: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
      ApprovalLevel: '1',
      ApproverRoleName: 'Inviting Staff',
    };

    // Ensure all templates exist (in case ensureSchema() seeding failed)
    // NOTE: These must match the canonical templateSeeds in ensureSchema()
    const missingTemplates = [
      { code: 'BOOKING_PENDING', channel: 'Email', name: 'Booking Received - Guest Email', subject: 'Your booking {{BookingNumber}} has been received', body: 'Dear {{GuestName}},\n\nThank you for your booking request ({{BookingNumber}}).\n\nBooking Details:\n- Check-in: {{CheckInDate}}\n- Check-out: {{CheckOutDate}}\n- Purpose: {{Purpose}}\n- Organization: {{Organization}}\n\nYour booking is currently pending approval. You will be notified once it has been reviewed.\n\nYou can check the status of your booking at: {{BookingStatusUrl}}\n\nBest regards,\n{{InstitutionName}}' },
      { code: 'BOOKING_PENDING', channel: 'SMS', name: 'Booking Received - Guest SMS', subject: '', body: 'Booking {{BookingNumber}} received. Check-in: {{CheckInDate}}. Status: Pending Approval.' },
      { code: 'BOOKING_RECEIVED', channel: 'Email', name: 'New Booking Submitted - Admin Email', subject: 'New booking {{BookingNumber}} submitted for your hostel', body: 'A new booking has been submitted for your hostel.\n\nBooking {{BookingNumber}}:\n- Guest: {{GuestName}}\n- Organization: {{Organization}}\n- Check-in: {{CheckInDate}}\n- Check-out: {{CheckOutDate}}\n- Purpose: {{Purpose}}\n\nThis booking is currently in the approval workflow. You will be notified when it reaches your approval stage.\n\nBest regards,\n{{InstitutionName}}' },
      { code: 'BOOKING_RECEIVED', channel: 'SMS', name: 'New Booking Submitted - Admin SMS', subject: '', body: 'New booking {{BookingNumber}} by {{GuestName}} needs review. Check-in: {{CheckInDate}}.' },
      { code: 'APPROVAL_REQUIRED', channel: 'Email', name: 'Approval Required - Email', subject: 'Approval Required - Booking {{BookingNumber}}', body: 'Dear {{ApproverName}},\n\nA new booking requires your approval.\n\nBooking Details:\n- Booking Number: {{BookingNumber}}\n- Guest: {{GuestName}}\n- Organization: {{Organization}}\n- Check-in: {{CheckInDate}}\n- Check-out: {{CheckOutDate}}\n- Purpose: {{Purpose}}\n\nPlease log in to the system to approve or reject this booking.\n\nBest regards,\n{{InstitutionName}}' },
      { code: 'APPROVAL_REQUIRED', channel: 'SMS', name: 'Approval Required - SMS', subject: '', body: 'Booking {{BookingNumber}} requires your approval. Guest: {{GuestName}}, Check-in: {{CheckInDate}}.' },
      { code: 'BOOKING_CONFIRMED', channel: 'Email', name: 'Booking Confirmed + Payment Receipt', subject: 'Booking Confirmed - {{BookingNumber}}', body: 'Dear {{GuestName}},\n\nYour booking has been confirmed! Here are your booking and payment details:\n\nBOOKING DETAILS:\n- Booking Number: {{BookingNumber}}\n- Hostel: {{HostelName}}\n- Room: {{RoomNumber}}\n- Check-in: {{CheckInDate}}\n- Check-out: {{CheckOutDate}}\n- Purpose: {{Purpose}}\n- Organization: {{Organization}}\n\nPAYMENT RECEIPT:\n- Amount Paid: Rs. {{Amount}}\n- Payment Reference: {{PaymentRef}}\n- Payment Date: {{PaymentDate}}\n\nPlease keep this email as your confirmation and payment receipt.\n\nBest regards,\n{{InstitutionName}}' },
      { code: 'BOOKING_CONFIRMED', channel: 'SMS', name: 'Booking Confirmed - SMS', subject: '', body: 'Booking {{BookingNumber}} confirmed! Check-in: {{CheckInDate}}, {{HostelName}}. Payment of Rs.{{Amount}} received. Ref: {{PaymentRef}}.' },
    ];
    let seededCount = 0;
    for (const t of missingTemplates) {
      try {
        const r = await pool.query(`
          INSERT INTO notificationtemplates (templateid, tenantid, templatecode, channel, templatename, subject, body, isactive, createdat)
          SELECT gen_random_uuid(), $1, $2, $3, $4, $5, $6, true, NOW()
          WHERE NOT EXISTS (SELECT 1 FROM notificationtemplates WHERE tenantid = $1 AND templatecode = $2 AND channel = $3)
        `, [tenantId, t.code, t.channel, t.name, t.subject, t.body]);
        if (r.rowCount && r.rowCount > 0) seededCount++;
      } catch (e: any) { /* skip if exists */ }
    }

    // All templates to test
    const templateCodes = filterTemplate
      ? [filterTemplate]
      : ['APPROVAL_REQUIRED', 'APPROVAL_REQUIRED_1', 'APPROVAL_REQUIRED_2', 'BOOKING_PENDING', 'BOOKING_RECEIVED', 'BOOKING_CONFIRMED'];

    const queued: any[] = [];

    for (const code of templateCodes) {
      // Set level-specific sampleVars for APPROVAL_REQUIRED_N templates
      const levelMatch = code.match(/^APPROVAL_REQUIRED_(\d+)$/);
      const codeVars = { ...sampleVars };
      if (levelMatch) {
        const lvl = parseInt(levelMatch[1], 10);
        const levelNames: Record<number, string> = { 1: 'Inviting Staff', 2: 'Hostel Administration' };
        codeVars.ApprovalLevel = String(lvl);
        codeVars.ApproverRoleName = levelNames[lvl] || `Level ${lvl}`;
      }

      // Fetch Email template
      const emailTmpl = await pool.query(
        "SELECT templateid, subject, body FROM notificationtemplates WHERE templatecode = $1 AND channel = 'Email' AND isactive = true LIMIT 1",
        [code]
      );
      if (emailTmpl.rows.length > 0) {
        const tmpl = emailTmpl.rows[0];
        const subject = replaceTemplateVars(tmpl.subject || `${code} - ${booking.bookingnumber}`, codeVars, configs);
        const body = replaceTemplateVars(tmpl.body || `Template ${code} test.`, codeVars, configs);

        // Generate HTML email with approval buttons for all APPROVAL_REQUIRED* templates
        let htmlBody: string | null = null;
        if (code.startsWith('APPROVAL_REQUIRED')) {
  
          const testToken = crypto.randomBytes(32).toString('hex');
          await pool.query(`
            INSERT INTO approvalactiontokens (token, bookingid, approveruserid, approvername, approveremail, expirydate)
            VALUES ($1, $2, $3, $4, $5, NOW() + INTERVAL '48 hours')
          `, [testToken, booking.bookingid, staffUser.userid, codeVars.ApproverName, recipientEmail]);
          const approveUrl = `${baseUrl}/approve-booking/${testToken}?action=approve`;
          const rejectUrl = `${baseUrl}/approve-booking/${testToken}?action=reject`;
          const lvl = levelMatch ? parseInt(levelMatch[1], 10) : 0;
          const levelNames: Record<number, string> = { 1: 'Inviting Staff', 2: 'Hostel Administration' };
          const approvalLevelName = lvl ? `${levelNames[lvl] || `Level ${lvl}`} (Level ${lvl})` : undefined;
          htmlBody = generateApprovalEmailHTML(approveUrl, rejectUrl, {
            bookingNumber: booking.bookingnumber,
            guestName: 'Sample Guest',
            checkInDate: checkInStr,
            checkOutDate: checkOutStr,
            purpose: 'Conference on Advanced Computing',
            organization: 'Indian Institute of Technology',
            hostelName: room.hostelname || 'Guest House',
            approverName: codeVars.ApproverName,
          }, configs['institution_name'] || 'Guest House Management', approvalLevelName);
        }

        await insertEmailNotification(pool, tenantId, null, recipientEmail, subject, body, htmlBody, booking.bookingid);
        queued.push({ template: code, channel: 'Email', subject, hasHtml: !!htmlBody });
      }

      // Fetch SMS template
      const smsTmpl = await pool.query(
        "SELECT body FROM notificationtemplates WHERE templatecode = $1 AND channel = 'SMS' AND isactive = true LIMIT 1",
        [code]
      );
      if (smsTmpl.rows.length > 0) {
        const smsBody = replaceTemplateVars(smsTmpl.rows[0].body, codeVars, configs);
        await pool.query(`
          INSERT INTO notifications (notificationid, tenantid, channel, recipientphone, body, referencetype, referenceid, status, createdat)
          VALUES (gen_random_uuid(), $1, 'SMS', '+910000000000', $2, 'Booking', $3, 'Pending', NOW())
        `, [tenantId, smsBody, booking.bookingid]);
        queued.push({ template: code, channel: 'SMS', body: smsBody });
      }
    }

    // Also fetch all templates for reference
    const allTemplates = await pool.query(
      "SELECT templatecode, channel, subject, isactive FROM notificationtemplates ORDER BY templatecode, channel"
    );

    res.json({
      success: true,
      booking: { id: booking.bookingid, number: booking.bookingnumber, hostel: room.hostelname, room: room.roomnumber },
      recipientEmail,
      templatesSeeded: seededCount,
      sampleData: sampleVars,
      queued,
      allTemplates: allTemplates.rows,
      note: 'Email notifications with status=Pending will be sent within 60 seconds by the background processor. SMS rows stay Pending until SMS_PROVIDER is configured.',
    });
  } catch (err: any) {
    await client.query('ROLLBACK').catch(() => {});
    res.json({ success: false, error: err.message });
  } finally {
    client.release();
  }
});

// --- Token-based Approval Action endpoints (public, no auth required) ---

app.get('/api/approval-action/:token', async (req, res) => {
  try {
    const { token } = req.params;
    if (!token || token.length !== 64) {
      return res.status(400).json({ error: 'Invalid token', code: 'token_not_found' });
    }

    const result = await pool.query(
      `SELECT t.*, b.bookingnumber, b.checkindate, b.checkoutdate, b.purpose, b.currentapprovallevel,
              b.status as bookingstatus,
              g.firstname as guest_firstname, g.lastname as guest_lastname,
              h.hostelname
       FROM approvalactiontokens t
       JOIN bookings b ON t.bookingid = b.bookingid
       LEFT JOIN guests g ON b.guestid = g.guestid
       LEFT JOIN bookingrooms br ON br.bookingid = b.bookingid
       LEFT JOIN rooms r ON br.roomid = r.roomid
       LEFT JOIN hostels h ON r.hostelid = h.hostelid
       WHERE t.token = $1`,
      [token]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Token not found', code: 'token_not_found' });
    }

    const row = result.rows[0];

    if (row.used) {
      return res.status(410).json({
        error: 'This approval link has already been used',
        code: 'token_used',
        action: row.action,
      });
    }

    if (new Date(row.expirydate) < new Date()) {
      return res.status(410).json({ error: 'This approval link has expired', code: 'token_expired' });
    }

    res.json({
      bookingNumber: row.bookingnumber,
      guestName: `${row.guest_firstname || ''} ${row.guest_lastname || ''}`.trim(),
      checkInDate: row.checkindate,
      checkOutDate: row.checkoutdate,
      purpose: row.purpose,
      hostelName: row.hostelname,
      currentLevel: row.currentapprovallevel,
      approverName: row.approvername,
      bookingStatus: row.bookingstatus,
    });
  } catch (error) {
    console.error('Error fetching approval token details:', error);
    res.status(500).json({ error: 'Failed to fetch approval details' });
  }
});

app.post('/api/approval-action/:token', async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { token } = req.params;
    const { action, comments } = req.body;

    if (!token || token.length !== 64) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Invalid token', code: 'token_not_found' });
    }

    if (!action || !['approve', 'reject'].includes(action)) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Invalid action. Must be "approve" or "reject".' });
    }

    // Lock the token row to prevent race conditions
    const tokenResult = await client.query(
      `SELECT * FROM approvalactiontokens WHERE token = $1 FOR UPDATE`,
      [token]
    );

    if (tokenResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Token not found', code: 'token_not_found' });
    }

    const tokenRow = tokenResult.rows[0];

    if (tokenRow.used) {
      await client.query('ROLLBACK');
      return res.status(410).json({ error: 'This approval link has already been used', code: 'token_used', action: tokenRow.action });
    }

    if (new Date(tokenRow.expirydate) < new Date()) {
      await client.query('ROLLBACK');
      return res.status(410).json({ error: 'This approval link has expired', code: 'token_expired' });
    }

    // Mark token as used
    const actionLabel = action === 'approve' ? 'Approved' : 'Rejected';
    await client.query(
      `UPDATE approvalactiontokens SET used = true, action = $1, comments = $2 WHERE tokenid = $3`,
      [actionLabel, comments || null, tokenRow.tokenid]
    );

    // Fetch booking
    const bookingResult = await client.query('SELECT * FROM bookings WHERE bookingid = $1', [tokenRow.bookingid]);
    if (bookingResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Booking not found' });
    }

    const booking = bookingResult.rows[0];
    const currentLevel = booking.currentapprovallevel || 1;

    // Get levelid — try exact match first, then any level as fallback
    let levelResult = await client.query(
      'SELECT levelid FROM approvallevels WHERE levelorder = $1 LIMIT 1',
      [currentLevel]
    );
    if (levelResult.rows.length === 0) {
      levelResult = await client.query('SELECT levelid FROM approvallevels ORDER BY levelorder LIMIT 1');
    }
    const levelId = levelResult.rows[0]?.levelid;

    if (!levelId) {
      await client.query('ROLLBACK');
      return res.status(500).json({ error: 'No approval levels configured. Please contact the administrator.' });
    }

    // Ensure we have an approver user id — look up from token, then by email, then fallbacks
    let approverId = tokenRow.approveruserid;
    if (!approverId && tokenRow.approveremail) {
      // Look up user by the email stored in the token
      const userByEmail = await client.query(
        'SELECT userid FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1',
        [tokenRow.approveremail]
      );
      approverId = userByEmail.rows[0]?.userid;
    }
    if (!approverId) {
      const fallbackUser = await client.query(
        'SELECT approveruserid FROM approvallevels WHERE levelid = $1', [levelId]
      );
      approverId = fallbackUser.rows[0]?.approveruserid;
    }
    if (!approverId) {
      // Last resort: use any admin user
      const anyAdmin = await client.query(`
        SELECT u.userid FROM users u
        JOIN userroles ur ON u.userid = ur.userid
        JOIN roles r ON ur.roleid = r.roleid
        WHERE r.rolecode IN ('TENANT_ADMIN','SUPER_ADMIN','HOSTEL_ADMIN')
        LIMIT 1
      `);
      approverId = anyAdmin.rows[0]?.userid;
    }

    if (action === 'approve') {
      // Insert approval history
      await client.query(`
        INSERT INTO approvalhistory (approvalid, bookingid, levelid, levelorder, approveruserid, action, comments, actionat)
        VALUES (gen_random_uuid(), $1, $2, $3, $4, 'Approved', $5, NOW())
      `, [tokenRow.bookingid, levelId, currentLevel, approverId, comments || null]);

      // Dynamic level progression
      const maxLevelResult = await client.query(
        `SELECT MAX(levelorder) as maxlevel FROM approvallevels WHERE approverroleid IS NOT NULL`
      );
      const maxLevel = maxLevelResult.rows[0]?.maxlevel || 3;

      let newStatus = booking.status;
      let newLevel: number;

      if (currentLevel >= maxLevel) {
        // Final approval — move to PaymentPending
        newLevel = currentLevel;
        newStatus = 'PaymentPending';


        const paymentToken = crypto.randomBytes(32).toString('hex');
        const paymentLink = `/pay/${paymentToken}`;

        await client.query(`
          UPDATE bookings SET paymentlink = $1, paymenttoken = $2, paymentlinkexpiry = NOW() + INTERVAL '48 hours'
          WHERE bookingid = $3
        `, [paymentLink, paymentToken, tokenRow.bookingid]);

        // Send payment notification to guest
        const guestResult = await client.query(
          'SELECT g.email, g.phone, g.firstname, g.lastname FROM guests g WHERE g.guestid = $1',
          [booking.guestid]
        );
        const guest = guestResult.rows[0];
        if (guest) {
          const tenantId = await getTenantId(pool);
          const configRes = await client.query("SELECT configvalue FROM systemconfigurations WHERE configkey = 'institution_name'");
          const institutionName = configRes.rows[0]?.configvalue || 'Guest House Management';
          const origin = req.headers.origin || (req.headers.host ? `${req.protocol}://${req.headers.host}` : '');
          const fullPaymentLink = origin ? `${origin}${paymentLink}` : paymentLink;

          await client.query(`
            INSERT INTO notifications (notificationid, tenantid, channel, recipientemail, subject, body, referencetype, referenceid, status, createdat)
            VALUES (gen_random_uuid(), $1, 'Email', $2, $3, $4, 'Payment', $5, 'Pending', NOW())
          `, [
            tenantId, guest.email,
            `Payment Required - Booking ${booking.bookingnumber}`,
            `Dear ${guest.firstname || 'Guest'},\n\nYour booking ${booking.bookingnumber} has been approved!\n\nPlease complete your payment within 48 hours.\n\nTotal Amount: Rs. ${booking.totalamount}\n\nPayment Link: ${fullPaymentLink}\n\nBest regards,\n${institutionName}`,
            tokenRow.bookingid
          ]);
        }
      } else {
        // Find next configured level
        const nextLevelResult = await client.query(
          `SELECT MIN(levelorder) as nextlevel FROM approvallevels WHERE levelorder > $1 AND approverroleid IS NOT NULL`,
          [currentLevel]
        );
        newLevel = nextLevelResult.rows[0]?.nextlevel || currentLevel + 1;
      }

      await client.query(`
        UPDATE bookings SET currentapprovallevel = $1, status = $2::varchar,
          approvedat = CASE WHEN $2::varchar = 'PaymentPending' THEN NOW() ELSE approvedat END,
          updatedat = NOW()
        WHERE bookingid = $3
      `, [newLevel, newStatus, tokenRow.bookingid]);

      // Notify next-level approvers if not fully approved
      if (newStatus !== 'PaymentPending') {
        try {
          const hostelResult = await client.query(
            `SELECT r.hostelid FROM bookingrooms br JOIN rooms r ON br.roomid = r.roomid WHERE br.bookingid = $1 LIMIT 1`,
            [tokenRow.bookingid]
          );
          const bkHostelId = hostelResult.rows[0]?.hostelid;
          if (bkHostelId) {
            const guestResult = await client.query(
              'SELECT g.firstname, g.lastname, g.organization FROM guests g WHERE g.guestid = $1', [booking.guestid]
            );
            const guest = guestResult.rows[0];
            const gName = guest ? `${guest.firstname || ''} ${guest.lastname || ''}`.trim() : '';
            const origin = req.headers.origin || (req.headers.host ? `${req.protocol}://${req.headers.host}` : '');

            // TODO(normal-message): Send normal message to next-level approvers about APPROVAL_REQUIRED (token action)
            await createNotificationsForBooking(
              client, tokenRow.bookingid, booking.bookingnumber, bkHostelId,
              gName, booking.purpose || '', booking.checkindate, booking.checkoutdate,
              guest?.organization || '', origin, newLevel
            );
          }
        } catch (notifErr) {
          console.error('Non-fatal: failed to create next-level notifications from token action', notifErr);
        }
      }

      await client.query('COMMIT');
      res.json({
        success: true,
        action: 'Approved',
        message: newStatus === 'PaymentPending'
          ? 'Booking fully approved! Payment link sent to guest.'
          : `Approved at level ${currentLevel}. Pending next level approval.`,
        fullyApproved: newStatus === 'PaymentPending',
      });
    } else {
      // Reject
      await client.query(`
        INSERT INTO approvalhistory (approvalid, bookingid, levelid, levelorder, approveruserid, action, comments, actionat)
        VALUES (gen_random_uuid(), $1, $2, $3, $4, 'Rejected', $5, NOW())
      `, [tokenRow.bookingid, levelId, currentLevel, approverId, comments || null]);

      await client.query(`
        UPDATE bookings SET status = 'Rejected', cancellationreason = $1, cancelledat = NOW(), updatedat = NOW()
        WHERE bookingid = $2
      `, [comments || 'Rejected during approval process', tokenRow.bookingid]);

      await client.query('COMMIT');
      res.json({
        success: true,
        action: 'Rejected',
        message: 'Booking has been rejected.',
      });
    }
  } catch (error) {
    await client.query('ROLLBACK');
    const errMsg = error instanceof Error ? error.message : String(error);
    console.error('Error processing approval action:', errMsg, error);
    res.status(500).json({ error: 'Failed to process approval action', details: errMsg });
  } finally {
    client.release();
  }
});

app.use(authMiddleware);

// Health check endpoint - responds immediately for deployment verification
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', version: '2026-02-16a', timestamp: new Date().toISOString() });
});

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 5000,
  idleTimeoutMillis: 30000,
  max: 10,
});

// Prevent idle connection drops from Neon from crashing the process
pool.on('error', (err) => {
  console.error('[Pool] Idle client error (will reconnect):', err.message);
});

registerObjectStorageRoutes(app);

// =====================================================
// Ensure all tables and columns exist in the database
// This keeps the Replit development Neon branch in sync
// with the production schema, preventing destructive
// migration warnings during deployment.
// =====================================================
async function ensureSchema() {
  try {
    await pool.query(`
      -- Extended hostel tables (created by .NET DatabaseMigrationService)
      CREATE TABLE IF NOT EXISTS amenities (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenantid UUID REFERENCES tenants(tenantid),
          category VARCHAR(50) NOT NULL,
          name VARCHAR(100) NOT NULL,
          code VARCHAR(50) NOT NULL,
          description TEXT,
          icon VARCHAR(50),
          displayorder INTEGER DEFAULT 0,
          isactive BOOLEAN DEFAULT TRUE,
          createdat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updatedat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(code)
      );

      CREATE TABLE IF NOT EXISTS hostelamenities (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          hostelid UUID NOT NULL REFERENCES hostels(hostelid) ON DELETE CASCADE,
          amenityid UUID NOT NULL REFERENCES amenities(id) ON DELETE CASCADE,
          isavailable BOOLEAN DEFAULT TRUE,
          notes TEXT,
          createdat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updatedat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(hostelid, amenityid)
      );

      CREATE TABLE IF NOT EXISTS hostelgallery (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenantid UUID NOT NULL REFERENCES tenants(tenantid),
          hostelid UUID NOT NULL REFERENCES hostels(hostelid) ON DELETE CASCADE,
          title VARCHAR(200) NOT NULL,
          description TEXT,
          imagedata TEXT NOT NULL,
          mimetype VARCHAR(50) DEFAULT 'image/jpeg',
          filename VARCHAR(255),
          filesize BIGINT DEFAULT 0,
          displayorder INTEGER DEFAULT 0,
          isprimary BOOLEAN DEFAULT FALSE,
          isactive BOOLEAN DEFAULT TRUE,
          createdat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updatedat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          createdby UUID,
          updatedby UUID
      );

      CREATE TABLE IF NOT EXISTS hostelpolicies (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenantid UUID NOT NULL REFERENCES tenants(tenantid),
          hostelid UUID NOT NULL REFERENCES hostels(hostelid) ON DELETE CASCADE,
          title VARCHAR(500) NOT NULL,
          content TEXT NOT NULL DEFAULT '',
          type VARCHAR(50) NOT NULL DEFAULT 'General',
          isactive BOOLEAN DEFAULT TRUE,
          effectivedate TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          expirydate TIMESTAMP,
          createdat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updatedat TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS hostelnotices (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenantid UUID NOT NULL REFERENCES tenants(tenantid),
          hostelid UUID NOT NULL REFERENCES hostels(hostelid) ON DELETE CASCADE,
          title VARCHAR(500) NOT NULL,
          content TEXT NOT NULL DEFAULT '',
          type VARCHAR(50) NOT NULL DEFAULT 'General',
          ispinned BOOLEAN DEFAULT FALSE,
          publishdate TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          expirydate TIMESTAMP,
          imageurl TEXT,
          isactive BOOLEAN DEFAULT TRUE,
          createdat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updatedat TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS hostelfloors (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenantid UUID NOT NULL REFERENCES tenants(tenantid),
          hostelid UUID NOT NULL REFERENCES hostels(hostelid) ON DELETE CASCADE,
          floornumber INTEGER NOT NULL DEFAULT 0,
          floorname VARCHAR(100) NOT NULL DEFAULT '',
          displayorder INTEGER NOT NULL DEFAULT 0,
          isactive BOOLEAN DEFAULT TRUE,
          createdat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updatedat TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS buildings (
          buildingid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenantid UUID NOT NULL REFERENCES tenants(tenantid),
          hostelid UUID NOT NULL REFERENCES hostels(hostelid) ON DELETE CASCADE,
          buildingname VARCHAR(200) NOT NULL,
          buildingcode VARCHAR(50) NOT NULL,
          description TEXT,
          buildingtype VARCHAR(50) DEFAULT 'RCC Concrete',
          yearestablished INTEGER,
          totalrooms INTEGER DEFAULT 0,
          totalbeds INTEGER DEFAULT 0,
          displayorder INTEGER DEFAULT 0,
          isactive BOOLEAN DEFAULT TRUE,
          createdat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updatedat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(hostelid, buildingcode)
      );

      CREATE TABLE IF NOT EXISTS hostelwardens (
          hostelwardenid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          hostelid UUID NOT NULL REFERENCES hostels(hostelid) ON DELETE CASCADE,
          userid UUID NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
          role VARCHAR(50) NOT NULL DEFAULT 'Warden',
          isprimary BOOLEAN NOT NULL DEFAULT FALSE,
          createdat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updatedat TIMESTAMP,
          UNIQUE(hostelid, userid)
      );

      CREATE TABLE IF NOT EXISTS hostelapprovers (
          approverid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          hostelid UUID NOT NULL REFERENCES hostels(hostelid) ON DELETE CASCADE,
          userid UUID NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
          approvallevel INTEGER NOT NULL DEFAULT 1,
          isactive BOOLEAN DEFAULT TRUE,
          createdat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updatedat TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS roomactivity (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          roomid UUID NOT NULL REFERENCES rooms(roomid) ON DELETE CASCADE,
          action VARCHAR(50) NOT NULL,
          description TEXT NOT NULL,
          oldvalue TEXT,
          newvalue TEXT,
          performedby UUID REFERENCES users(userid),
          performedbyname VARCHAR(200),
          performedbyrole VARCHAR(50),
          createdat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS ix_roomactivity_roomid ON roomactivity(roomid);

      CREATE TABLE IF NOT EXISTS landingpageimages (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenantid UUID NOT NULL REFERENCES tenants(tenantid),
          section VARCHAR(50) NOT NULL,
          slotkey VARCHAR(100) NOT NULL,
          title VARCHAR(200),
          imagedata TEXT NOT NULL,
          mimetype VARCHAR(50) DEFAULT 'image/jpeg',
          displayorder INTEGER DEFAULT 0,
          isactive BOOLEAN DEFAULT TRUE,
          createdat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(tenantid, section, slotkey)
      );

      CREATE TABLE IF NOT EXISTS auditlogs (
          logid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenantid UUID NOT NULL,
          userid UUID,
          action VARCHAR(50) NOT NULL,
          entitytype VARCHAR(100) NOT NULL,
          entityid VARCHAR(100),
          oldvalue TEXT,
          newvalue TEXT,
          ipaddress VARCHAR(50),
          useragent VARCHAR(500),
          createdat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS notificationpreferences (
          preferenceid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          userid UUID NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
          notificationtype VARCHAR(100) NOT NULL,
          channel VARCHAR(20) NOT NULL,
          enabled BOOLEAN NOT NULL DEFAULT TRUE,
          createdat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updatedat TIMESTAMP,
          UNIQUE(userid, notificationtype, channel)
      );

      CREATE TABLE IF NOT EXISTS approvalactiontokens (
          tokenid UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          token VARCHAR(64) NOT NULL UNIQUE,
          bookingid UUID NOT NULL,
          approveruserid UUID,
          approvername VARCHAR(255),
          approveremail VARCHAR(255),
          expirydate TIMESTAMP NOT NULL,
          used BOOLEAN DEFAULT false,
          action VARCHAR(20),
          comments TEXT,
          createdat TIMESTAMP DEFAULT NOW()
      );
    `);

    // Fix hostelwardens table if it was created with wrong schema
    // (CREATE TABLE IF NOT EXISTS won't alter an existing table)
    await pool.query(`
      DO $$ BEGIN
        -- Add isprimary if missing
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='hostelwardens' AND column_name='isprimary') THEN
          ALTER TABLE hostelwardens ADD COLUMN isprimary BOOLEAN NOT NULL DEFAULT FALSE;
        END IF;
        -- Drop isactive if it exists (was added by mistake, production uses isprimary)
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='hostelwardens' AND column_name='isactive') THEN
          ALTER TABLE hostelwardens DROP COLUMN isactive;
        END IF;
        -- Fix role to NOT NULL
        ALTER TABLE hostelwardens ALTER COLUMN role SET NOT NULL;
        ALTER TABLE hostelwardens ALTER COLUMN role SET DEFAULT 'Warden';
        -- Fix createdat to NOT NULL
        ALTER TABLE hostelwardens ALTER COLUMN createdat SET NOT NULL;
        ALTER TABLE hostelwardens ALTER COLUMN createdat SET DEFAULT CURRENT_TIMESTAMP;
        -- Fix updatedat to nullable with no default
        ALTER TABLE hostelwardens ALTER COLUMN updatedat DROP NOT NULL;
        ALTER TABLE hostelwardens ALTER COLUMN updatedat DROP DEFAULT;
        -- Add unique constraint if missing
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.table_constraints
          WHERE table_name='hostelwardens' AND constraint_type='UNIQUE'
        ) THEN
          ALTER TABLE hostelwardens ADD CONSTRAINT hostelwardens_hostelid_userid_key UNIQUE(hostelid, userid);
        END IF;
      END $$;
    `);

    // Add columns that may be missing from base EF Core schema
    await pool.query(`
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='approvallevels' AND column_name='approverrolecode') THEN
          ALTER TABLE approvallevels ADD COLUMN approverrolecode VARCHAR(50);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='rooms' AND column_name='dailyrate') THEN
          ALTER TABLE rooms ADD COLUMN dailyrate DECIMAL(10,2);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='hostels' AND column_name='imageurl') THEN
          ALTER TABLE hostels ADD COLUMN imageurl TEXT;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='hostels' AND column_name='campus') THEN
          ALTER TABLE hostels ADD COLUMN campus INTEGER;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='users' AND column_name='campus') THEN
          ALTER TABLE users ADD COLUMN campus VARCHAR(50);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='users' AND column_name='canlogin') THEN
          ALTER TABLE users ADD COLUMN canlogin BOOLEAN DEFAULT TRUE;
        END IF;
        -- Expand profileimageurl to TEXT for base64 storage
        ALTER TABLE users ALTER COLUMN profileimageurl TYPE TEXT;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='hostels' AND column_name='convener_id') THEN
          ALTER TABLE hostels ADD COLUMN convener_id UUID REFERENCES users(userid) ON DELETE SET NULL;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='bookings' AND column_name='department') THEN
          ALTER TABLE bookings ADD COLUMN department VARCHAR(200);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='bookings' AND column_name='invitedby') THEN
          ALTER TABLE bookings ADD COLUMN invitedby VARCHAR(500);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='bookings' AND column_name='internalnotes') THEN
          ALTER TABLE bookings ADD COLUMN internalnotes TEXT;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='bookings' AND column_name='paymentlink') THEN
          ALTER TABLE bookings ADD COLUMN paymentlink TEXT;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='bookings' AND column_name='paymenttoken') THEN
          ALTER TABLE bookings ADD COLUMN paymenttoken TEXT;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='bookings' AND column_name='paymentlinkexpiry') THEN
          ALTER TABLE bookings ADD COLUMN paymentlinkexpiry TIMESTAMP;
        END IF;
        -- Tenant table columns that may be missing from initial migration
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='tenants' AND column_name='domain') THEN
          ALTER TABLE tenants ADD COLUMN domain TEXT;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='tenants' AND column_name='secondarycolor') THEN
          ALTER TABLE tenants ADD COLUMN secondarycolor TEXT;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='tenants' AND column_name='landingpageconfig') THEN
          ALTER TABLE tenants ADD COLUMN landingpageconfig JSONB DEFAULT NULL;
        END IF;
        -- Widen logourl to TEXT so base64 data URLs fit
        ALTER TABLE tenants ALTER COLUMN logourl TYPE TEXT;
        -- Add isfeatured flag to hostels
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='hostels' AND column_name='isfeatured') THEN
          ALTER TABLE hostels ADD COLUMN isfeatured BOOLEAN DEFAULT FALSE;
        END IF;

        -- Add buildingid and roomcount to hostelfloors
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='hostelfloors' AND column_name='buildingid') THEN
          ALTER TABLE hostelfloors ADD COLUMN buildingid UUID REFERENCES buildings(buildingid) ON DELETE CASCADE;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='hostelfloors' AND column_name='roomcount') THEN
          ALTER TABLE hostelfloors ADD COLUMN roomcount INTEGER DEFAULT 0;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='hostelfloors' AND column_name='bedcount') THEN
          ALTER TABLE hostelfloors ADD COLUMN bedcount INTEGER DEFAULT 0;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='rooms' AND column_name='buildingid') THEN
          ALTER TABLE rooms ADD COLUMN buildingid UUID REFERENCES buildings(buildingid) ON DELETE SET NULL;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='buildings' AND column_name='roomtypeinfo') THEN
          ALTER TABLE buildings ADD COLUMN roomtypeinfo TEXT;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='rooms' AND column_name='roomcategory') THEN
          ALTER TABLE rooms ADD COLUMN roomcategory VARCHAR(20) DEFAULT 'Bookable';
        END IF;
        -- Widen idproofdocurl to TEXT so base64 data URLs or long object paths fit
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='guests' AND column_name='idproofdocurl') THEN
          ALTER TABLE guests ALTER COLUMN idproofdocurl TYPE TEXT;
        ELSE
          ALTER TABLE guests ADD COLUMN idproofdocurl TEXT;
        END IF;
        -- Add updatedat to notifications for processor status tracking
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='notifications' AND column_name='updatedat') THEN
          ALTER TABLE notifications ADD COLUMN updatedat TIMESTAMP;
        END IF;
        -- Ensure recipientphone column exists on notifications
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='notifications' AND column_name='recipientphone') THEN
          ALTER TABLE notifications ADD COLUMN recipientphone VARCHAR(20);
        END IF;
        -- Add escalationhours to approvallevels if missing
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='approvallevels' AND column_name='escalationhours') THEN
          ALTER TABLE approvallevels ADD COLUMN escalationhours INTEGER DEFAULT 48;
        END IF;
        -- Add htmlbody to notifications for HTML email support
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='notifications' AND column_name='htmlbody') THEN
          ALTER TABLE notifications ADD COLUMN htmlbody TEXT;
        END IF;
        -- Add retrycount to notifications for failed-email retry mechanism
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='notifications' AND column_name='retrycount') THEN
          ALTER TABLE notifications ADD COLUMN retrycount INTEGER DEFAULT 0;
        END IF;
      END $$;
    `);

    // Ensure notifications has updatedat, htmlbody, retrycount — run separately
    // in case the DO block above failed partway through
    for (const col of [
      { col: 'updatedat', def: 'TIMESTAMP' },
      { col: 'htmlbody', def: 'TEXT' },
      { col: 'retrycount', def: 'INTEGER DEFAULT 0' },
      { col: 'recipientphone', def: 'VARCHAR(20)' },
    ]) {
      try {
        await pool.query(`
          DO $$ BEGIN
            IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='notifications' AND column_name='${col.col}') THEN
              ALTER TABLE notifications ADD COLUMN ${col.col} ${col.def};
            END IF;
          END $$;
        `);
      } catch (e) { console.warn(`[ensureSchema] notifications.${col.col}:`, (e as Error).message); }
    }

    // Ensure escalationhours has defaults
    await pool.query(`UPDATE approvallevels SET escalationhours = 48 WHERE escalationhours IS NULL`);

    // Create indexes that match production
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_amenities_category ON amenities(category);
      CREATE INDEX IF NOT EXISTS idx_amenities_code ON amenities(code);
      CREATE INDEX IF NOT EXISTS idx_hostelamenities_hostelid ON hostelamenities(hostelid);
      CREATE INDEX IF NOT EXISTS idx_hostelgallery_hostelid ON hostelgallery(hostelid);
      CREATE INDEX IF NOT EXISTS idx_hostelgallery_isprimary ON hostelgallery(isprimary);
      CREATE INDEX IF NOT EXISTS idx_hostelnotices_hostelid ON hostelnotices(hostelid);
      CREATE INDEX IF NOT EXISTS idx_hostelnotices_publishdate ON hostelnotices(publishdate DESC);
      DROP INDEX IF EXISTS idx_hostelfloors_hostel_floor;
      CREATE INDEX IF NOT EXISTS idx_buildings_hostelid ON buildings(hostelid);
      CREATE INDEX IF NOT EXISTS idx_hostelfloors_buildingid ON hostelfloors(buildingid);
      CREATE UNIQUE INDEX IF NOT EXISTS idx_hostelfloors_building_floor ON hostelfloors(buildingid, floornumber) WHERE buildingid IS NOT NULL;
      CREATE INDEX IF NOT EXISTS idx_auditlogs_tenantid ON auditlogs(tenantid);
      CREATE INDEX IF NOT EXISTS idx_auditlogs_userid ON auditlogs(userid);
      CREATE INDEX IF NOT EXISTS idx_auditlogs_createdat ON auditlogs(createdat DESC);
      CREATE INDEX IF NOT EXISTS idx_auditlogs_entitytype_entityid ON auditlogs(entitytype, entityid);
    `);

    // Ensure SUPER_ADMIN role exists and is assigned to superadmin user
    try {
      const tenantForRoles = await getTenantId(pool);
      if (tenantForRoles) {
        await pool.query(`
          INSERT INTO roles (roleid, tenantid, rolecode, rolename, description)
          VALUES (gen_random_uuid(), $1, 'SUPER_ADMIN', 'Super Administrator', 'Full system access across all tenants')
          ON CONFLICT (tenantid, rolecode) DO NOTHING
        `, [tenantForRoles]);

        // Assign SUPER_ADMIN role to superadmin@hostelops.in if not already assigned
        await pool.query(`
          INSERT INTO userroles (userid, roleid)
          SELECT u.userid, r.roleid
          FROM users u, roles r
          WHERE LOWER(u.email) = 'superadmin@hostelops.in'
            AND r.rolecode = 'SUPER_ADMIN'
            AND NOT EXISTS (SELECT 1 FROM userroles ur WHERE ur.userid = u.userid AND ur.roleid = r.roleid)
        `);
      }
    } catch (e) { console.warn('[ensureSchema] SUPER_ADMIN role setup:', (e as Error).message); }

    // Backfill users.campus from hostel assignments for any user missing campus
    try {
      // 1. From hostelwardens (primary assignment)
      await pool.query(`
        UPDATE users u SET campus = (
          SELECT CASE h.campus WHEN 1 THEN 'Central' WHEN 2 THEN 'West' WHEN 3 THEN 'WestLadies' ELSE h.campus::text END
          FROM hostelwardens hw JOIN hostels h ON h.hostelid = hw.hostelid
          WHERE hw.userid = u.userid ORDER BY hw.isprimary DESC LIMIT 1
        )
        WHERE (u.campus IS NULL OR u.campus = '')
          AND EXISTS (SELECT 1 FROM hostelwardens hw WHERE hw.userid = u.userid)
      `);
      // 2. From users.hostelid direct assignment
      await pool.query(`
        UPDATE users u SET campus = (
          SELECT CASE h.campus WHEN 1 THEN 'Central' WHEN 2 THEN 'West' WHEN 3 THEN 'WestLadies' ELSE h.campus::text END
          FROM hostels h WHERE h.hostelid = u.hostelid
        )
        WHERE (u.campus IS NULL OR u.campus = '')
          AND u.hostelid IS NOT NULL
      `);
      console.log('[ensureSchema] Backfilled users.campus from hostel assignments');
    } catch (e) { console.warn('[ensureSchema] campus backfill:', (e as Error).message); }

    // Deduplicate approval levels — keep the row with approverroleid set per (workflowid, levelorder)
    await pool.query(`
      DELETE FROM approvallevels a USING approvallevels b
      WHERE a.workflowid = b.workflowid
        AND a.levelorder = b.levelorder
        AND a.levelid <> b.levelid
        AND (b.approverroleid IS NOT NULL AND a.approverroleid IS NULL
             OR (a.approverroleid IS NULL) = (b.approverroleid IS NULL) AND a.createdat > b.createdat)
    `);

    // Seed notification templates for multi-channel booking notifications
    const seedTenantId = await getTenantId(pool);
    const templateSeeds = [
      {
        code: 'BOOKING_PENDING',
        channel: 'Email',
        name: 'Booking Received - Guest Email',
        subject: 'Your booking {{BookingNumber}} has been received',
        body: `Dear {{GuestName}},

Thank you for your booking request ({{BookingNumber}}).

Booking Details:
- Check-in: {{CheckInDate}}
- Check-out: {{CheckOutDate}}
- Purpose: {{Purpose}}
- Organization: {{Organization}}

Your booking is currently pending approval. You will be notified once it has been reviewed.

You can check the status of your booking at: {{BookingStatusUrl}}

Best regards,
{{InstitutionName}}`
      },
      {
        code: 'BOOKING_PENDING',
        channel: 'SMS',
        name: 'Booking Received - Guest SMS',
        subject: '',
        body: 'Booking {{BookingNumber}} received. Check-in: {{CheckInDate}}. Status: Pending Approval.'
      },
      {
        code: 'BOOKING_RECEIVED',
        channel: 'Email',
        name: 'New Booking Submitted - Admin Email',
        subject: 'New booking {{BookingNumber}} submitted for your hostel',
        body: `A new booking has been submitted for your hostel.

Booking {{BookingNumber}}:
- Guest: {{GuestName}}
- Organization: {{Organization}}
- Check-in: {{CheckInDate}}
- Check-out: {{CheckOutDate}}
- Purpose: {{Purpose}}

This booking is currently in the approval workflow. You will be notified when it reaches your approval stage.

Best regards,
{{InstitutionName}}`
      },
      {
        code: 'BOOKING_RECEIVED',
        channel: 'SMS',
        name: 'New Booking Submitted - Admin SMS',
        subject: '',
        body: 'New booking {{BookingNumber}} by {{GuestName}} needs review. Check-in: {{CheckInDate}}.'
      },
      {
        code: 'APPROVAL_REQUIRED',
        channel: 'Email',
        name: 'Approval Required - Email',
        subject: 'Approval Required - Booking {{BookingNumber}}',
        body: `Dear {{ApproverName}},

A new booking requires your approval.

Booking Details:
- Booking Number: {{BookingNumber}}
- Guest: {{GuestName}}
- Organization: {{Organization}}
- Check-in: {{CheckInDate}}
- Check-out: {{CheckOutDate}}
- Purpose: {{Purpose}}

Please log in to the system to approve or reject this booking.

Best regards,
{{InstitutionName}}`
      },
      {
        code: 'APPROVAL_REQUIRED',
        channel: 'SMS',
        name: 'Approval Required - SMS',
        subject: '',
        body: 'Booking {{BookingNumber}} requires your approval. Guest: {{GuestName}}, Check-in: {{CheckInDate}}.'
      },
      {
        code: 'APPROVAL_REQUIRED_1',
        channel: 'Email',
        name: 'Approval Required - Inviting Staff (Level 1)',
        subject: 'Approval Required (Level 1) - Booking {{BookingNumber}}',
        body: `Dear {{ApproverName}},

Booking {{BookingNumber}} requires your approval as Inviting Staff (Level 1).

Booking Details:
- Booking Number: {{BookingNumber}}
- Guest: {{GuestName}}
- Organization: {{Organization}}
- Check-in: {{CheckInDate}}
- Check-out: {{CheckOutDate}}
- Purpose: {{Purpose}}

Please review and approve or reject this booking.

Best regards,
{{InstitutionName}}`
      },
      {
        code: 'APPROVAL_REQUIRED_2',
        channel: 'Email',
        name: 'Approval Required - Hostel Administration (Level 2)',
        subject: 'Final Approval Required (Level 2) - Booking {{BookingNumber}}',
        body: `Dear {{ApproverName}},

Booking {{BookingNumber}} requires your final approval as Hostel Administration (Level 2).

Booking Details:
- Booking Number: {{BookingNumber}}
- Guest: {{GuestName}}
- Organization: {{Organization}}
- Check-in: {{CheckInDate}}
- Check-out: {{CheckOutDate}}
- Purpose: {{Purpose}}

Please review and approve or reject this booking.

Best regards,
{{InstitutionName}}`
      },
      {
        code: 'BOOKING_CONFIRMED',
        channel: 'Email',
        name: 'Booking Confirmed + Payment Receipt',
        subject: 'Booking Confirmed - {{BookingNumber}}',
        body: `Dear {{GuestName}},

Your booking has been confirmed! Here are your booking and payment details:

BOOKING DETAILS:
- Booking Number: {{BookingNumber}}
- Hostel: {{HostelName}}
- Room: {{RoomNumber}}
- Check-in: {{CheckInDate}}
- Check-out: {{CheckOutDate}}
- Purpose: {{Purpose}}
- Organization: {{Organization}}

PAYMENT RECEIPT:
- Amount Paid: Rs. {{Amount}}
- Payment Reference: {{PaymentRef}}
- Payment Date: {{PaymentDate}}

Please keep this email as your confirmation and payment receipt.

Best regards,
{{InstitutionName}}`
      },
      {
        code: 'BOOKING_CONFIRMED',
        channel: 'SMS',
        name: 'Booking Confirmed - SMS',
        subject: '',
        body: 'Booking {{BookingNumber}} confirmed! Check-in: {{CheckInDate}}, {{HostelName}}. Payment of Rs.{{Amount}} received. Ref: {{PaymentRef}}.'
      },
    ];

    // Upsert templates — ON CONFLICT uses UNIQUE(tenantid, templatecode, channel) from base schema
    for (const t of templateSeeds) {
      try {
        await pool.query(`
          INSERT INTO notificationtemplates (templateid, tenantid, templatecode, channel, templatename, subject, body, isactive, createdat)
          VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, true, NOW())
          ON CONFLICT (tenantid, templatecode, channel)
          DO UPDATE SET templatename = EXCLUDED.templatename, subject = EXCLUDED.subject, body = EXCLUDED.body
        `, [seedTenantId, t.code, t.channel, t.name, t.subject, t.body]);
      } catch (e: any) {
        console.error(`[Schema] Failed to seed template ${t.code}/${t.channel}:`, e.message);
      }
    }

    console.log('[Schema] All tables, columns, indexes and templates verified');
  } catch (error) {
    console.error('[Schema] Error ensuring schema:', error);
  }
}

// Migrate existing hostels to have at least one building
async function migrateExistingHostelsToBuildings() {
  try {
    // Find hostels that have no buildings yet
    const hostels = await pool.query(`
      SELECT h.hostelid, h.tenantid, h.hostelname, h.hostelcode
      FROM hostels h
      WHERE h.isactive = true
        AND NOT EXISTS (SELECT 1 FROM buildings b WHERE b.hostelid = h.hostelid)
    `);
    if (hostels.rows.length === 0) return;
    console.log(`[Migration] Creating default buildings for ${hostels.rows.length} hostels...`);
    for (const h of hostels.rows) {
      const result = await pool.query(
        `INSERT INTO buildings (buildingid, tenantid, hostelid, buildingname, buildingcode, displayorder, isactive, createdat)
         VALUES (gen_random_uuid(), $1, $2, $3, $4, 0, true, NOW()) RETURNING buildingid`,
        [h.tenantid, h.hostelid, h.hostelname, h.hostelcode]
      );
      const buildingId = result.rows[0].buildingid;
      // Assign existing floors to this building
      await pool.query('UPDATE hostelfloors SET buildingid = $1 WHERE hostelid = $2 AND buildingid IS NULL', [buildingId, h.hostelid]);
      // Assign existing rooms to this building
      await pool.query('UPDATE rooms SET buildingid = $1 WHERE hostelid = $2 AND buildingid IS NULL', [buildingId, h.hostelid]);
    }
    console.log(`[Migration] Default buildings created for ${hostels.rows.length} hostels`);
  } catch (error) {
    console.error('[Migration] Error migrating hostels to buildings:', error);
  }
}

// Run pending SQL migrations from server/migrations/
async function runPendingMigrations() {
  const migrationsDir = path.join(__dirname, 'migrations');
  const migrationPattern = /^\d{3}_.*\.sql$/;

  try {
    // Ensure tracking table exists
    await pool.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id SERIAL PRIMARY KEY,
        version VARCHAR(255) NOT NULL UNIQUE,
        filename VARCHAR(255) NOT NULL,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        checksum VARCHAR(64)
      );
    `);

    if (!fs.existsSync(migrationsDir)) return;

    const files = fs.readdirSync(migrationsDir)
      .filter(f => migrationPattern.test(f))
      .sort();

    if (files.length === 0) return;

    const applied = await pool.query('SELECT version FROM schema_migrations');
    const appliedSet = new Set(applied.rows.map((r: any) => r.version));

    const pending = files.filter(f => !appliedSet.has(f.replace(/\.sql$/, '')));
    if (pending.length === 0) return;

    console.log(`[migrate] ${pending.length} pending migration(s)...`);

    for (const file of pending) {
      const filePath = path.join(migrationsDir, file);
      const sql = fs.readFileSync(filePath, 'utf-8');
      const checksum = crypto.createHash('sha256').update(sql).digest('hex');
      const version = file.replace(/\.sql$/, '');

      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(sql);
        await client.query(
          'INSERT INTO schema_migrations (version, filename, checksum) VALUES ($1, $2, $3)',
          [version, file, checksum]
        );
        await client.query('COMMIT');
        console.log(`[migrate] Applied: ${file}`);
      } catch (error) {
        await client.query('ROLLBACK');
        console.error(`[migrate] FAILED: ${file}`, error);
        return; // Stop on first failure but don't crash the server
      } finally {
        client.release();
      }
    }

    console.log('[migrate] All migrations applied.');
  } catch (error) {
    console.error('[migrate] Error running migrations:', error);
  }
}

// Seed facility room types (Warden Room, Common Bath Room, etc.)
async function seedFacilityRoomTypes() {
  try {
    const tenantResult = await pool.query('SELECT tenantid FROM tenants LIMIT 1');
    if (tenantResult.rows.length === 0) return;
    const tenantId = tenantResult.rows[0].tenantid;
    const facilityTypes = [
      { code: 'WARDEN_ROOM', name: 'Warden Room', maxOcc: 1, tariff: 0 },
      { code: 'COMMON_BATH', name: 'Common Bath Room', maxOcc: 0, tariff: 0 },
      { code: 'COMMON_AREA', name: 'Common Area', maxOcc: 50, tariff: 0 },
      { code: 'TV_ROOM', name: 'TV Room', maxOcc: 30, tariff: 0 },
    ];
    for (const ft of facilityTypes) {
      await pool.query(
        `INSERT INTO roomtypes (roomtypeid, tenantid, typename, typecode, description, defaulttariff, maxoccupancy, isactive, createdat)
         SELECT gen_random_uuid(), $1, $2, $3::VARCHAR, $4, $5, $6, true, NOW()
         WHERE NOT EXISTS (SELECT 1 FROM roomtypes WHERE typecode = $3::VARCHAR)`,
        [tenantId, ft.name, ft.code, `${ft.name} (facility space)`, ft.tariff, ft.maxOcc]
      );
    }
    console.log('[Seed] Facility room types verified');
  } catch (error) {
    console.error('[Seed] Error seeding facility room types:', error);
  }
}

// Run schema sync on startup
ensureSchema()
  .then(() => migrateExistingHostelsToBuildings())
  .then(() => seedFacilityRoomTypes())
  .then(() => runPendingMigrations())
  .then(() => {
    // Start background processors
    setInterval(processPendingEmails, 60_000);
    setInterval(processPendingSMS, 60_000);
    setInterval(checkApprovalEscalations, 30 * 60_000);
    console.log('[Background] Email/SMS processors and escalation checker started');
  });

// Audit log helper — fire-and-forget, never fails the parent operation
async function logAudit(
  req: any,
  action: string,
  entityType: string,
  entityId: string,
  details?: string
): Promise<void> {
  try {
    const tenantId = await getTenantId(pool);
    const user = req.user;
    const userId = user?.userId || null;
    const username = user?.email || 'system';
    await pool.query(
      `INSERT INTO auditlogs (logid, tenantid, userid, action, entitytype, entityid, newvalue, ipaddress, useragent)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8)`,
      [tenantId, userId, action, entityType, entityId, details || null,
       req.ip || null, (req.headers['user-agent'] || '').substring(0, 500)]
    );
  } catch (err) {
    console.error('Audit log error (non-fatal):', err);
  }
}

// =====================================================
// EMAIL / SMS / SSE HELPERS (P3 Features)
// =====================================================

// Lazy-init nodemailer transport
let emailTransporter: nodemailer.Transporter | null = null;
function getEmailTransporter(): nodemailer.Transporter | null {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER) return null;
  if (!emailTransporter) {
    emailTransporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587', 10),
      secure: process.env.SMTP_PORT === '465',
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
    console.log('[Email] SMTP transport configured:', process.env.SMTP_HOST);
  }
  return emailTransporter;
}

// Fire-and-forget email send — never throws
async function sendEmail(to: string, subject: string, textBody: string, htmlBody?: string): Promise<boolean> {
  try {
    const transport = getEmailTransporter();
    if (!transport) {
      console.log('[Email] SMTP not configured, skipping email to', to);
      return false;
    }
    const fromName = process.env.SMTP_FROM_NAME || 'HostelOps';
    const fromAddr = process.env.SMTP_FROM || process.env.SMTP_USER;
    await transport.sendMail({
      from: `"${fromName}" <${fromAddr}>`,
      to,
      subject,
      text: textBody,
      html: htmlBody || undefined,
    });
    console.log('[Email] Sent to', to, ':', subject);
    return true;
  } catch (err) {
    console.error('[Email] Failed to send to', to, ':', err);
    return false;
  }
}

// Fire-and-forget SMS send — never throws
async function sendSMS(phone: string, message: string): Promise<boolean> {
  try {
    const provider = process.env.SMS_PROVIDER;
    const apiKey = process.env.SMS_API_KEY;
    const senderId = process.env.SMS_SENDER_ID || 'HOSTEL';
    if (!provider || !apiKey) {
      console.log('[SMS] Provider not configured, skipping SMS to', phone);
      return false;
    }
    if (provider === 'textlocal') {
      const params = new URLSearchParams({
        apikey: apiKey,
        numbers: phone.replace(/[^0-9]/g, ''),
        message,
        sender: senderId,
      });
      const resp = await fetch('https://api.textlocal.in/send/?' + params.toString());
      const data = await resp.json();
      if (data.status === 'success') {
        console.log('[SMS] Sent to', phone);
        return true;
      }
      console.error('[SMS] TextLocal error:', data);
      return false;
    }
    console.log('[SMS] Unknown provider:', provider, '— skipping');
    return false;
  } catch (err) {
    console.error('[SMS] Failed to send to', phone, ':', err);
    return false;
  }
}

// Notification preferences helper — opt-out model (true if no preference row)
async function isChannelEnabledForUser(userId: string, notificationType: string, channel: string): Promise<boolean> {
  // If SMTP not configured, email channel is always disabled
  if (channel === 'Email' && !getEmailTransporter()) return false;
  // If SMS not configured, SMS channel is always disabled
  if (channel === 'SMS' && !process.env.SMS_PROVIDER) return false;
  try {
    const result = await pool.query(
      `SELECT enabled FROM notificationpreferences WHERE userid = $1 AND notificationtype = $2 AND channel = $3`,
      [userId, notificationType, channel]
    );
    if (result.rows.length === 0) return true; // opt-out model: enabled by default
    return result.rows[0].enabled;
  } catch {
    return true; // fail open
  }
}

// SSE client registry: userId → Set of active response objects
const sseClients = new Map<string, Set<express.Response>>();

function broadcastToUser(userId: string, event: string, data: any) {
  const clients = sseClients.get(userId);
  if (!clients || clients.size === 0) return;
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of clients) {
    try { res.write(payload); } catch { /* client disconnected */ }
  }
}

// Background email processor — runs every 60s
// Uses atomic claim (Pending→Processing) to prevent duplicate sends on overlapping cycles
async function processPendingEmails() {
  try {
    if (!getEmailTransporter()) return;

    // Recover rows stuck in Processing for more than 5 minutes (crashed previous cycle)
    await pool.query(`
      UPDATE notifications SET status = 'Pending', updatedat = NOW()
      WHERE channel = 'Email' AND status = 'Processing'
        AND updatedat < NOW() - INTERVAL '5 minutes'
    `);

    // Retry failed emails (max 3 attempts) — wait 2 minutes between retries
    try {
      await pool.query(`
        UPDATE notifications SET status = 'Pending', updatedat = NOW()
        WHERE channel = 'Email' AND status = 'Failed'
          AND COALESCE(retrycount, 0) < 3
          AND updatedat < NOW() - INTERVAL '2 minutes'
      `);
    } catch { /* retrycount column may not exist yet */ }

    // Atomically claim rows by setting status to 'Processing' in one statement
    const result = await pool.query(`
      UPDATE notifications SET status = 'Processing', updatedat = NOW()
      WHERE notificationid IN (
        SELECT notificationid FROM notifications
        WHERE channel = 'Email' AND status = 'Pending' AND recipientemail IS NOT NULL
        ORDER BY createdat ASC
        LIMIT 10
        FOR UPDATE SKIP LOCKED
      )
      RETURNING notificationid, recipientemail, subject, body
    `);
    for (const row of result.rows) {
      try {
        // Fetch htmlbody separately — column may not exist on older schemas
        let htmlBody: string | undefined;
        try {
          const hb = await pool.query('SELECT htmlbody FROM notifications WHERE notificationid = $1', [row.notificationid]);
          htmlBody = hb.rows[0]?.htmlbody || undefined;
        } catch { /* column missing — skip HTML */ }
        const sent = await sendEmail(row.recipientemail, row.subject || 'Notification', row.body, htmlBody);
        if (sent) {
          await pool.query(
            `UPDATE notifications SET status = 'Sent', updatedat = NOW(), sentat = NOW() WHERE notificationid = $1`,
            [row.notificationid]
          );
        } else {
          await pool.query(
            `UPDATE notifications SET status = 'Failed', updatedat = NOW(), retrycount = COALESCE(retrycount, 0) + 1 WHERE notificationid = $1`,
            [row.notificationid]
          );
          console.log(`[EmailProcessor] Send failed for ${row.recipientemail} (will retry if retrycount < 3)`);
        }
      } catch (rowErr) {
        console.error(`[EmailProcessor] Failed row ${row.notificationid}:`, rowErr);
        await pool.query(
          `UPDATE notifications SET status = 'Failed', updatedat = NOW(), retrycount = COALESCE(retrycount, 0) + 1 WHERE notificationid = $1`,
          [row.notificationid]
        ).catch(() => {});
      }
    }
    if (result.rows.length > 0) console.log(`[EmailProcessor] Processed ${result.rows.length} emails`);
  } catch (err) {
    console.error('[EmailProcessor] Error:', err);
  }
}

// Background SMS processor — runs every 60s
async function processPendingSMS() {
  try {
    if (!process.env.SMS_PROVIDER) return;
    const result = await pool.query(`
      UPDATE notifications SET status = 'Processing', updatedat = NOW()
      WHERE notificationid IN (
        SELECT notificationid FROM notifications
        WHERE channel = 'SMS' AND status = 'Pending' AND recipientphone IS NOT NULL
        ORDER BY createdat ASC
        LIMIT 10
        FOR UPDATE SKIP LOCKED
      )
      RETURNING notificationid, recipientphone, body
    `);
    for (const row of result.rows) {
      const sent = await sendSMS(row.recipientphone, row.body);
      await pool.query(
        `UPDATE notifications SET status = $1, updatedat = NOW(), sentat = CASE WHEN $1 = 'Sent' THEN NOW() ELSE sentat END WHERE notificationid = $2`,
        [sent ? 'Sent' : 'Failed', row.notificationid]
      );
    }
    if (result.rows.length > 0) console.log(`[SMSProcessor] Processed ${result.rows.length} messages`);
  } catch (err) {
    console.error('[SMSProcessor] Error:', err);
  }
}

// Approval escalation checker — runs every 30 min
async function checkApprovalEscalations() {
  try {
    const tenantId = await getTenantId(pool);
    // Find stale bookings that exceed their escalation window
    const staleBookings = await pool.query(`
      SELECT b.bookingid, b.bookingnumber, b.currentapprovallevel, b.status,
             COALESCE(b.updatedat, b.createdat) as lastactivity,
             al.escalationhours,
             g.firstname, g.lastname
      FROM bookings b
      LEFT JOIN guests g ON b.guestid = g.guestid
      LEFT JOIN approvallevels al ON al.levelorder = b.currentapprovallevel
      WHERE b.status IN ('Pending', 'PendingApproval')
        AND al.escalationhours IS NOT NULL
        AND COALESCE(b.updatedat, b.createdat) < NOW() - (al.escalationhours || ' hours')::INTERVAL
    `);

    for (const bk of staleBookings.rows) {
      // Skip if escalation notification was sent in last 24h
      const recentEscalation = await pool.query(`
        SELECT 1 FROM notifications
        WHERE referenceid = $1 AND referencetype = 'Escalation'
          AND createdat > NOW() - INTERVAL '24 hours'
        LIMIT 1
      `, [bk.bookingid]);
      if (recentEscalation.rows.length > 0) continue;

      // Find approvers at current level
      const levelResult = await pool.query(`
        SELECT al.approverroleid, r.rolecode
        FROM approvallevels al
        JOIN roles r ON al.approverroleid = r.roleid
        WHERE al.levelorder = $1
        LIMIT 1
      `, [bk.currentapprovallevel]);

      if (levelResult.rows.length === 0) continue;
      const { approverroleid, rolecode } = levelResult.rows[0];

      // HOSTEL_ADMIN is system-wide (hostelid=NULL), not hostel-specific
      const hostelSpecificRoles = ['WARDEN', 'CARETAKER'];
      let approversResult;
      // Get hostelId for hostel-specific roles
      const hostelResult = await pool.query(
        `SELECT r.hostelid FROM bookingrooms br JOIN rooms r ON br.roomid = r.roomid WHERE br.bookingid = $1 LIMIT 1`,
        [bk.bookingid]
      );
      const hostelId = hostelResult.rows[0]?.hostelid;

      if (hostelSpecificRoles.includes(rolecode) && hostelId) {
        approversResult = await pool.query(
          `SELECT DISTINCT u.userid, u.email FROM users u JOIN userroles ur ON u.userid = ur.userid WHERE u.isactive = true AND ur.roleid = $1 AND u.hostelid = $2`,
          [approverroleid, hostelId]
        );
      } else {
        approversResult = await pool.query(
          `SELECT DISTINCT u.userid, u.email FROM users u JOIN userroles ur ON u.userid = ur.userid WHERE u.isactive = true AND ur.roleid = $1`,
          [approverroleid]
        );
      }

      const guestName = `${bk.firstname || ''} ${bk.lastname || ''}`.trim() || 'Guest';
      const subject = `Reminder: Booking ${bk.bookingnumber} awaiting your approval`;
      const body = `Booking ${bk.bookingnumber} for ${guestName} has been pending approval at level ${bk.currentapprovallevel} for over ${bk.escalationhours} hours. Please review and take action.`;

      for (const approver of approversResult.rows) {
        // Insert InApp notification
        await pool.query(`
          INSERT INTO notifications (notificationid, tenantid, channel, recipientuserid, subject, body, referencetype, referenceid, status, createdat)
          VALUES (gen_random_uuid(), $1, 'InApp', $2, $3, $4, 'Escalation', $5, 'Sent', NOW())
        `, [tenantId, approver.userid, subject, body, bk.bookingid]);

        // Broadcast via SSE
        // TODO(normal-message): Send normal message to approver about escalation reminder
        broadcastToUser(approver.userid, 'notification', { type: 'escalation', bookingId: bk.bookingid, subject, body });

        // Send email if user has escalation emails enabled
        if (approver.email && await isChannelEnabledForUser(approver.userid, 'ESCALATION', 'Email')) {
          await pool.query(`
            INSERT INTO notifications (notificationid, tenantid, channel, recipientemail, recipientuserid, subject, body, referencetype, referenceid, status, createdat)
            VALUES (gen_random_uuid(), $1, 'Email', $2, $3, $4, $5, 'Escalation', $6, 'Pending', NOW())
          `, [tenantId, approver.email, approver.userid, subject, body, bk.bookingid]);
        }
      }

      // Update booking updatedat to reset escalation window
      await pool.query('UPDATE bookings SET updatedat = NOW() WHERE bookingid = $1', [bk.bookingid]);
      console.log(`[Escalation] Sent reminders for booking ${bk.bookingnumber} (${approversResult.rows.length} approvers)`);
    }
  } catch (err) {
    console.error('[Escalation] Error:', err);
  }
}

// Debug endpoint to check table schema - development only
if (process.env.NODE_ENV === 'development') {
  app.get('/debug/schema/:table', async (req, res) => {
    try {
      const result = await pool.query(`
        SELECT column_name, data_type
        FROM information_schema.columns
        WHERE table_name = $1
        ORDER BY ordinal_position
      `, [req.params.table]);
      res.json(result.rows);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });
}

app.get('/api/excel-template', (req, res) => {
  const wb = XLSX.utils.book_new();
  const wsData = [
    ['Name', 'Email', 'Phone', 'ID Type', 'ID Number'],
    ['Prof. John Doe', 'john.doe@example.com', '+91 9876543210', 'Aadhaar', '1234 5678 9012'],
    ['Dr. Jane Smith', 'jane.smith@example.com', '+91 9876543211', 'Passport', 'A12345678'],
  ];
  const ws = XLSX.utils.aoa_to_sheet(wsData);
  ws['!cols'] = [{ wch: 25 }, { wch: 30 }, { wch: 18 }, { wch: 15 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Guest List');
  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="guest_list_template.xlsx"');
  res.send(buffer);
});

app.post('/api/parse-excel', upload.single('file'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const jsonData = XLSX.utils.sheet_to_json(sheet, { defval: '' });

    if (jsonData.length === 0) {
      return res.status(400).json({ error: 'Excel file is empty' });
    }

    const guests = jsonData.map((row: any) => {
      const name = row['Name'] || row['name'] || row['Full Name'] || row['Guest Name'] || '';
      const email = row['Email'] || row['email'] || row['E-mail'] || '';
      const phone = row['Phone'] || row['phone'] || row['Mobile'] || row['Contact'] || '';
      const idType = row['ID Type'] || row['Id Type'] || row['ID Proof Type'] || 'Aadhaar';
      const idNumber = row['ID Number'] || row['Id Number'] || row['ID Proof Number'] || '';

      return { name, email, phone, idType, idNumber };
    }).filter((g: any) => g.name && g.email);

    if (guests.length === 0) {
      return res.status(400).json({ 
        error: 'No valid guest data found. Ensure columns: Name, Email, Phone, ID Type, ID Number' 
      });
    }

    res.json({ guests, count: guests.length });
  } catch (error) {
    console.error('Error parsing Excel file:', error);
    res.status(500).json({ error: 'Failed to parse Excel file' });
  }
});

// Campus enum: DB stores integer, frontend expects string
const CAMPUS_MAP: Record<number, string> = { 1: 'Central', 2: 'West', 3: 'WestLadies' };
const HOSTEL_TYPE_MAP: Record<number, string> = { 1: 'Boys', 2: 'Girls', 3: 'Guest', 4: 'Mixed' };

app.get('/api/hostels', async (req, res) => {
  try {
    // Fetch hostels with warden, caretaker, convener user details
    const result = await pool.query(`
      SELECT
        h.*,
        w.userid AS w_id, w.email AS w_email, w.firstname AS w_first, w.lastname AS w_last,
        c.userid AS c_id, c.email AS c_email, c.firstname AS c_first, c.lastname AS c_last,
        cv.userid AS cv_id, cv.email AS cv_email, cv.firstname AS cv_first, cv.lastname AS cv_last,
        (SELECT COUNT(*) FROM buildings b WHERE b.hostelid = h.hostelid AND b.isactive = true) AS buildingcount,
        COALESCE((SELECT COUNT(*) FROM rooms r WHERE r.hostelid = h.hostelid AND r.isactive = true), 0) AS actual_totalrooms,
        COALESCE((SELECT SUM(r.bedcount) FROM rooms r WHERE r.hostelid = h.hostelid AND r.isactive = true), 0) AS actual_totalbeds
      FROM hostels h
      LEFT JOIN users w ON h.wardenid = w.userid
      LEFT JOIN users c ON h.caretakerid = c.userid
      LEFT JOIN users cv ON h.convener_id = cv.userid
      WHERE h.isactive = true
      ORDER BY h.hostelname
    `);

    // Fetch all warden assignments from junction table
    const wardensResult = await pool.query(`
      SELECT hw.hostelid, hw.isprimary, hw.role,
             u.userid AS id, u.email, u.firstname, u.lastname
      FROM hostelwardens hw
      JOIN users u ON hw.userid = u.userid
      WHERE hw.isprimary IS NOT NULL OR hw.role IS NOT NULL
      ORDER BY hw.hostelid, hw.isprimary DESC
    `);

    // Group wardens by hostelid
    const wardensByHostel: Record<string, any[]> = {};
    for (const w of wardensResult.rows) {
      const hid = w.hostelid;
      if (!wardensByHostel[hid]) wardensByHostel[hid] = [];
      wardensByHostel[hid].push({
        id: w.id,
        email: w.email,
        fullName: `${w.firstname || ''} ${w.lastname || ''}`.trim(),
        role: w.role || 'Warden',
        isPrimary: w.isprimary || false,
      });
    }

    // Map to DTO format expected by frontend
    const hostels = result.rows.map((h: any) => ({
      id: h.hostelid,
      tenantId: h.tenantid,
      name: h.hostelname,
      code: h.hostelcode,
      type: h.hosteltype != null ? (HOSTEL_TYPE_MAP[h.hosteltype] || String(h.hosteltype)) : 'Guest',
      campus: h.campus != null ? (CAMPUS_MAP[h.campus] || String(h.campus)) : undefined,
      description: h.description,
      address: h.address,
      imageUrl: h.imageurl,
      contactPhone: h.contactphone,
      contactEmail: h.contactemail,
      totalRooms: Number(h.actual_totalrooms) || 0,
      totalBeds: Number(h.actual_totalbeds) || 0,
      isActive: h.isactive,
      wardenId: h.wardenid,
      caretakerId: h.caretakerid,
      convenerId: h.convener_id,
      warden: h.w_id ? { id: h.w_id, email: h.w_email, fullName: `${h.w_first || ''} ${h.w_last || ''}`.trim() } : undefined,
      caretaker: h.c_id ? { id: h.c_id, email: h.c_email, fullName: `${h.c_first || ''} ${h.c_last || ''}`.trim() } : undefined,
      convener: h.cv_id ? { id: h.cv_id, email: h.cv_email, fullName: `${h.cv_first || ''} ${h.cv_last || ''}`.trim() } : undefined,
      buildingCount: parseInt(h.buildingcount) || 0,
      isFeatured: h.isfeatured || false,
      wardens: wardensByHostel[h.hostelid] || [],
    }));

    res.json({ success: true, data: hostels, pagination: { totalItems: hostels.length, currentPage: 1, pageSize: hostels.length, totalPages: 1 } });
  } catch (error) {
    console.error('Error fetching hostels:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch hostels' });
  }
});

app.get('/api/hostels/:id', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT h.*,
        w.userid AS w_id, w.email AS w_email, w.firstname AS w_first, w.lastname AS w_last, w.phone AS w_phone, w.designation AS w_designation, w.profileimageurl AS w_photo,
        c.userid AS c_id, c.email AS c_email, c.firstname AS c_first, c.lastname AS c_last, c.phone AS c_phone, c.designation AS c_designation, c.profileimageurl AS c_photo,
        cv.userid AS cv_id, cv.email AS cv_email, cv.firstname AS cv_first, cv.lastname AS cv_last, cv.phone AS cv_phone, cv.designation AS cv_designation, cv.profileimageurl AS cv_photo,
        (SELECT COUNT(*) FROM buildings b WHERE b.hostelid = h.hostelid AND b.isactive = true) AS buildingcount,
        COALESCE((SELECT COUNT(*) FROM rooms r WHERE r.hostelid = h.hostelid AND r.isactive = true), 0) AS actual_totalrooms,
        COALESCE((SELECT SUM(r.bedcount) FROM rooms r WHERE r.hostelid = h.hostelid AND r.isactive = true), 0) AS actual_totalbeds
      FROM hostels h
      LEFT JOIN users w ON h.wardenid = w.userid
      LEFT JOIN users c ON h.caretakerid = c.userid
      LEFT JOIN users cv ON h.convener_id = cv.userid
      WHERE h.hostelid = $1
    `, [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Hostel not found' });
    }
    const h = result.rows[0];

    // Fetch wardens from junction table
    const wardensResult = await pool.query(`
      SELECT hw.isprimary, hw.role, u.userid AS id, u.email, u.firstname, u.lastname, u.phone, u.designation, u.profileimageurl
      FROM hostelwardens hw JOIN users u ON hw.userid = u.userid
      WHERE hw.hostelid = $1
      ORDER BY hw.isprimary DESC
    `, [req.params.id]);

    res.json({
      id: h.hostelid, tenantId: h.tenantid, name: h.hostelname, code: h.hostelcode,
      type: h.hosteltype != null ? (HOSTEL_TYPE_MAP[h.hosteltype] || String(h.hosteltype)) : 'Guest',
      campus: h.campus != null ? (CAMPUS_MAP[h.campus] || String(h.campus)) : undefined,
      description: h.description, address: h.address, imageUrl: h.imageurl,
      contactPhone: h.contactphone, contactEmail: h.contactemail,
      totalRooms: Number(h.actual_totalrooms) || 0,
      totalBeds: Number(h.actual_totalbeds) || 0, isActive: h.isactive,
      buildingCount: parseInt(h.buildingcount) || 0,
      isFeatured: h.isfeatured || false,
      wardenId: h.wardenid, caretakerId: h.caretakerid, convenerId: h.convener_id,
      warden: h.w_id ? { id: h.w_id, email: h.w_email, fullName: `${h.w_first || ''} ${h.w_last || ''}`.trim(), phone: h.w_phone, designation: h.w_designation, profileImageUrl: h.w_photo } : undefined,
      caretaker: h.c_id ? { id: h.c_id, email: h.c_email, fullName: `${h.c_first || ''} ${h.c_last || ''}`.trim(), phone: h.c_phone, designation: h.c_designation, profileImageUrl: h.c_photo } : undefined,
      convener: h.cv_id ? { id: h.cv_id, email: h.cv_email, fullName: `${h.cv_first || ''} ${h.cv_last || ''}`.trim(), phone: h.cv_phone, designation: h.cv_designation, profileImageUrl: h.cv_photo } : undefined,
      wardens: wardensResult.rows.map((w: any) => ({
        id: w.id, email: w.email, fullName: `${w.firstname || ''} ${w.lastname || ''}`.trim(),
        role: w.role || 'Warden', isPrimary: w.isprimary || false,
        phone: w.phone, designation: w.designation, profileImageUrl: w.profileimageurl,
      })),
    });
  } catch (error) {
    console.error('Error fetching hostel:', error);
    res.status(500).json({ error: 'Failed to fetch hostel' });
  }
});

app.get('/api/hostels/:id/gallery', async (req, res) => {
  try {
    const hostelId = req.params.id;
    // Query both tables: hostelgallery (base64) and galleryimages (URL-based, legacy)
    const [base64Result, urlResult] = await Promise.all([
      pool.query(
        'SELECT id, title, description, imagedata, mimetype, filename, filesize, displayorder, isprimary, createdat FROM hostelgallery WHERE hostelid = $1 AND isactive = true ORDER BY displayorder',
        [hostelId]
      ),
      pool.query(
        'SELECT imageid, title, category, imageurl, thumbnailurl, displayorder, isactive, createdat FROM galleryimages WHERE hostelid = $1 AND isactive = true ORDER BY displayorder',
        [hostelId]
      ).catch(() => ({ rows: [] })), // table may not exist
    ]);
    // Deduplicate by title (prefer base64 version if same title exists in both)
    const base64Titles = new Set(base64Result.rows.map((r: any) => (r.title || '').toLowerCase()));
    const base64Images = base64Result.rows.map((r: any) => ({
      id: r.id,
      title: r.title || '',
      caption: r.title || '',
      imageUrl: r.imagedata ? `data:${r.mimetype || 'image/jpeg'};base64,${r.imagedata}` : '',
      displayOrder: r.displayorder || 0,
      isPrimary: r.isprimary || false,
      createdAt: r.createdat,
    }));
    const urlImages = urlResult.rows
      .filter((r: any) => !base64Titles.has((r.title || '').toLowerCase()))
      .map((r: any) => ({
        id: r.imageid,
        title: r.title || '',
        caption: r.title || '',
        imageUrl: r.imageurl || '',
        displayOrder: r.displayorder || 0,
        isPrimary: false,
        createdAt: r.createdat,
      }));
    const allImages = [...base64Images, ...urlImages].sort((a, b) => a.displayOrder - b.displayOrder);
    res.json({ success: true, data: allImages });
  } catch (error) {
    console.error('Error fetching gallery:', error);
    res.status(500).json({ error: 'Failed to fetch gallery' });
  }
});

app.post('/api/hostels/:id/gallery', requireRole(...HOSTEL_MGMT), async (req, res) => {
  try {
    const { imageData, title, mimeType, fileName, isPrimary } = req.body;
    const tenantId = await getTenantId(pool);

    if (!imageData) {
      return res.status(400).json({ error: 'imageData (base64) is required' });
    }

    // Strip data URL prefix if present (e.g. "data:image/jpeg;base64,...")
    const base64Content = imageData.includes(',') ? imageData.split(',')[1] : imageData;
    const mime = mimeType || (imageData.match(/^data:([^;]+);/) || [])[1] || 'image/jpeg';
    const size = Math.ceil(base64Content.length * 3 / 4);

    const result = await pool.query(
      `INSERT INTO hostelgallery (id, tenantid, hostelid, title, imagedata, mimetype, filename, filesize, displayorder, isprimary, isactive, createdat)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7,
         (SELECT COALESCE(MAX(displayorder), 0) + 1 FROM hostelgallery WHERE hostelid = $2),
         $8, true, NOW())
       RETURNING id, title, mimetype, imagedata, isprimary`,
      [tenantId, req.params.id, title || 'Untitled', base64Content, mime, fileName || 'image.jpg', size, isPrimary || false]
    );
    const r = result.rows[0];
    res.json({
      success: true,
      data: {
        id: r.id,
        title: r.title,
        imageUrl: `data:${r.mimetype};base64,${r.imagedata}`,
        isPrimary: r.isprimary,
      }
    });
  } catch (error) {
    console.error('Error adding gallery image:', error);
    res.status(500).json({ error: 'Failed to add gallery image' });
  }
});

app.delete(['/api/gallery/:imageId', '/api/hostels/:hostelId/gallery/:imageId'], async (req, res) => {
  try {
    const imageId = req.params.imageId;
    // Try both tables
    await pool.query('UPDATE hostelgallery SET isactive = false WHERE id = $1', [imageId]);
    await pool.query('UPDATE galleryimages SET isactive = false WHERE imageid = $1', [imageId]).catch(() => {});
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting gallery image:', error);
    res.status(500).json({ error: 'Failed to delete gallery image' });
  }
});

// Hostel Approvers API
app.get('/api/hostels/:id/approvers', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        ha.approverid,
        ha.hostelid,
        ha.userid,
        ha.approvallevel,
        ha.isactive,
        ha.createdat,
        u.firstname,
        u.lastname,
        u.email,
        CONCAT(u.firstname, ' ', u.lastname) as fullname
      FROM hostelapprovers ha
      JOIN users u ON ha.userid = u.userid
      WHERE ha.hostelid = $1 AND ha.isactive = true
      ORDER BY ha.approvallevel, u.firstname
    `, [req.params.id]);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching hostel approvers:', error);
    res.status(500).json({ error: 'Failed to fetch approvers' });
  }
});

app.post('/api/hostels/:id/approvers', requireRole(...HOSTEL_MGMT), async (req, res) => {
  try {
    const { userId, approvalLevel } = req.body;
    const hostelId = req.params.id;
    
    // Check if approver already exists
    const existing = await pool.query(
      'SELECT * FROM hostelapprovers WHERE hostelid = $1 AND userid = $2 AND approvallevel = $3 AND isactive = true',
      [hostelId, userId, approvalLevel]
    );
    
    if (existing.rows.length > 0) {
      return res.status(400).json({ error: 'Approver already exists at this level' });
    }
    
    const result = await pool.query(`
      INSERT INTO hostelapprovers (hostelid, userid, approvallevel, isactive, createdat, updatedat)
      VALUES ($1, $2, $3, true, NOW(), NOW())
      RETURNING *
    `, [hostelId, userId, approvalLevel]);
    
    // Fetch user details for response
    const userResult = await pool.query(
      'SELECT firstname, lastname, email FROM users WHERE userid = $1',
      [userId]
    );
    
    res.json({
      ...result.rows[0],
      ...userResult.rows[0],
      fullname: `${userResult.rows[0].firstname} ${userResult.rows[0].lastname}`
    });
  } catch (error) {
    console.error('Error adding hostel approver:', error);
    res.status(500).json({ error: 'Failed to add approver' });
  }
});

app.delete('/api/hostels/:id/approvers/:approverId', requireRole(...HOSTEL_MGMT), async (req, res) => {
  try {
    const { id: hostelId, approverId } = req.params;
    
    // Check how many active approvers remain at this level
    const approverInfo = await pool.query(
      'SELECT approvallevel FROM hostelapprovers WHERE approverid = $1',
      [approverId]
    );
    
    if (approverInfo.rows.length === 0) {
      return res.status(404).json({ error: 'Approver not found' });
    }
    
    const level = approverInfo.rows[0].approvallevel;
    const countResult = await pool.query(
      'SELECT COUNT(*) FROM hostelapprovers WHERE hostelid = $1 AND approvallevel = $2 AND isactive = true',
      [hostelId, level]
    );
    
    if (parseInt(countResult.rows[0].count) <= 1) {
      return res.status(400).json({ error: 'Cannot remove the last approver at this level' });
    }
    
    await pool.query(
      'UPDATE hostelapprovers SET isactive = false, updatedat = NOW() WHERE approverid = $1',
      [approverId]
    );
    
    res.json({ success: true });
  } catch (error) {
    console.error('Error removing hostel approver:', error);
    res.status(500).json({ error: 'Failed to remove approver' });
  }
});

// Get available users for approver selection
app.get('/api/users/available-approvers', requireRole(...HOSTEL_MGMT), async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        u.userid,
        u.firstname,
        u.lastname,
        u.email,
        CONCAT(u.firstname, ' ', u.lastname) as fullname
      FROM users u
      WHERE u.isactive = true
      ORDER BY u.firstname, u.lastname
    `);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching available approvers:', error);
    res.status(500).json({ error: 'Failed to fetch available approvers' });
  }
});

// Helper: extract user info from JWT for activity logging
async function getActivityUser(req: any): Promise<{ userId: string | null; name: string; role: string }> {
  const NIL_UUID = '00000000-0000-0000-0000-000000000000';
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return { userId: null, name: 'System', role: '' };
    const decoded: any = verifyToken(authHeader.replace('Bearer ', ''));
    if (!decoded) return { userId: null, name: 'System', role: '' };
    const role = decoded.roles?.[0] || decoded.role || '';
    const userId = (decoded.sub && decoded.sub !== NIL_UUID) ? decoded.sub : null;
    // Look up user by ID, or fall back to email if sub is nil UUID
    let u: any = null;
    if (userId) {
      const res = await pool.query('SELECT firstname, lastname FROM users WHERE userid = $1', [userId]);
      u = res.rows[0];
    } else if (decoded.email) {
      const res = await pool.query('SELECT userid, firstname, lastname FROM users WHERE LOWER(email) = LOWER($1)', [decoded.email]);
      u = res.rows[0];
    }
    if (!u) {
      // Last resort: use email prefix as name
      const fallbackName = decoded.email ? decoded.email.split('@')[0] : 'Unknown';
      return { userId: null, name: fallbackName, role };
    }
    const name = `${u.firstname || ''} ${u.lastname || ''}`.trim() || 'Unknown';
    return { userId: u.userid || userId, name, role };
  } catch { return { userId: null, name: 'System', role: '' }; }
}

app.get(['/api/room-types', '/api/rooms/types'], async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM roomtypes WHERE isactive = true ORDER BY defaulttariff');
    const FACILITY_CODES = ['WARDEN_ROOM', 'COMMON_BATH', 'COMMON_AREA', 'TV_ROOM'];
    const mapped = result.rows.map((r: any) => ({
      id: r.roomtypeid,
      code: r.typecode,
      name: r.typename,
      maxOccupancy: r.maxoccupancy,
      basePrice: parseFloat(r.defaulttariff) || 0,
      isFacilityType: FACILITY_CODES.includes(r.typecode),
    }));
    res.json({ success: true, data: mapped });
  } catch (error) {
    console.error('Error fetching room types:', error);
    res.status(500).json({ error: 'Failed to fetch room types' });
  }
});

app.get('/api/rooms', async (req, res) => {
  try {
    const { hostelId, floorNumber, buildingId, checkInDate, checkOutDate } = req.query;
    let query = `
      SELECT r.*, h.hostelname, h.hostelcode, rt.typename as roomtypename, rt.defaulttariff
      FROM rooms r
      LEFT JOIN hostels h ON r.hostelid = h.hostelid
      LEFT JOIN roomtypes rt ON r.roomtypeid = rt.roomtypeid
      WHERE r.isactive = true
    `;
    const params: string[] = [];

    if (hostelId) {
      params.push(hostelId as string);
      query += ` AND r.hostelid = $${params.length}`;
    } else {
      // Auto-scope: non-super/tenant users only see their hostel's rooms
      const rmUserRoles = req.user?.roles || [];
      const rmIsSuperOrTenant = rmUserRoles.some((r: string) => ['SUPER_ADMIN', 'TENANT_ADMIN'].includes(r));
      if (!rmIsSuperOrTenant && req.user?.hostelId) {
        params.push(req.user.hostelId);
        query += ` AND r.hostelid = $${params.length}`;
      }
    }
    if (buildingId) {
      params.push(buildingId as string);
      query += ` AND r.buildingid = $${params.length}`;
    }
    if (floorNumber !== undefined && floorNumber !== '') {
      params.push(floorNumber as string);
      query += ` AND r.floornumber = $${params.length}`;
    }

    query += ' ORDER BY r.roomnumber';

    const result = await pool.query(query, params);

    // If date range provided, find rooms with overlapping bookings
    let bookedRoomIds = new Set<string>();
    if (checkInDate && checkOutDate) {
      const overlapResult = await pool.query(
        `SELECT DISTINCT br.roomid FROM bookingrooms br
         JOIN bookings b ON b.bookingid = br.bookingid
         WHERE b.status IN ('Pending', 'Confirmed', 'PendingApproval', 'CheckedIn', 'Checked In')
           AND br.checkindate < $2 AND br.checkoutdate > $1`,
        [checkInDate as string, checkOutDate as string]
      );
      bookedRoomIds = new Set(overlapResult.rows.map((r: any) => r.roomid));
    }

    const rooms = result.rows.map((r: any) => ({
      id: r.roomid, hostelId: r.hostelid, roomTypeId: r.roomtypeid,
      roomNumber: r.roomnumber, floorNumber: r.floornumber, blockName: r.blockname,
      bedCount: r.bedcount, currentOccupancy: r.currentoccupancy,
      status: bookedRoomIds.has(r.roomid) ? 'Reserved' : r.status,
      amenities: r.amenities, notes: r.notes, description: r.notes, isReservedForWarden: r.isreservedforwarden,
      isActive: r.isactive, dailyRate: r.dailyrate, createdAt: r.createdat,
      hostelName: r.hostelname, hostelCode: r.hostelcode, roomTypeName: r.roomtypename, defaultTariff: r.defaulttariff,
      buildingId: r.buildingid,
      roomCategory: r.roomcategory || 'Bookable',
    }));
    res.json({ success: true, data: rooms, pagination: { totalItems: rooms.length, currentPage: 1, pageSize: rooms.length, totalPages: 1 } });
  } catch (error) {
    console.error('Error fetching rooms:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch rooms' });
  }
});

app.get('/api/rooms/stats', requireRole(...STAFF), async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        h.hostelid,
        h.hostelname,
        COUNT(*) as total,
        COUNT(*) FILTER (WHERE r.status = 'Available') as available,
        COUNT(*) FILTER (WHERE r.status = 'Occupied') as occupied,
        COUNT(*) FILTER (WHERE r.status IN ('Maintenance', 'Blocked')) as other
      FROM rooms r
      JOIN hostels h ON r.hostelid = h.hostelid
      WHERE r.isactive = true AND COALESCE(r.roomcategory, 'Bookable') != 'Facility'
      GROUP BY h.hostelid, h.hostelname
      ORDER BY h.hostelname
    `);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching room stats:', error);
    res.status(500).json({ error: 'Failed to fetch room stats' });
  }
});

app.get('/api/bookings', async (req, res) => {
  try {
    const { status, hostelId } = req.query;
    let query = `
      SELECT DISTINCT ON (b.bookingid)
        b.*,
        g.firstname as guest_firstname,
        g.lastname as guest_lastname,
        g.email as guest_email,
        g.phone as guest_phone,
        h.hostelname,
        h.hostelcode,
        h.hostelid as booking_hostelid
      FROM bookings b
      LEFT JOIN guests g ON b.guestid = g.guestid
      LEFT JOIN bookingrooms br ON b.bookingid = br.bookingid
      LEFT JOIN rooms r ON br.roomid = r.roomid
      LEFT JOIN hostels h ON r.hostelid = h.hostelid
    `;
    const params: string[] = [];
    const conditions: string[] = [];
    
    if (status && status !== 'all') {
      const statuses = (status as string).split(',').map(s => s.trim());
      if (statuses.length === 1) {
        params.push(statuses[0]);
        conditions.push(`b.status = $${params.length}`);
      } else {
        const placeholders = statuses.map((s, i) => { params.push(s); return `$${params.length}`; });
        conditions.push(`b.status IN (${placeholders.join(',')})`);
      }
    }

    if (hostelId) {
      params.push(hostelId as string);
      conditions.push(`r.hostelid = $${params.length}`);
    } else {
      // Auto-scope: non-super/tenant users only see their hostel's bookings
      const bkUserRoles = req.user?.roles || [];
      const bkIsSuperOrTenant = bkUserRoles.some((r: string) => ['SUPER_ADMIN', 'TENANT_ADMIN'].includes(r));
      if (!bkIsSuperOrTenant && req.user?.hostelId) {
        params.push(req.user.hostelId);
        conditions.push(`r.hostelid = $${params.length}`);
      }
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    query += ' ORDER BY b.bookingid, b.createdat DESC';

    const result = await pool.query(query, params);
    // Return raw column names — frontend BookingsPage expects lowercase (bookingnumber, guest_firstname, hostelname, etc.)
    res.json({ success: true, data: result.rows, pagination: { totalItems: result.rows.length, currentPage: 1, pageSize: result.rows.length, totalPages: 1 } });
  } catch (error) {
    console.error('Error fetching bookings:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch bookings' });
  }
});

app.get('/api/bookings/my', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ success: false, message: 'Not authenticated' });
    let decoded: any;
    try { decoded = verifyToken(authHeader.replace('Bearer ', '')); } catch { return res.status(401).json({ success: false, message: 'Invalid or expired token' }); }
    if (!decoded?.sub) return res.status(401).json({ success: false, message: 'Invalid token' });
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 20;
    const offset = (page - 1) * pageSize;
    const countResult = await pool.query('SELECT COUNT(*) as total FROM bookings WHERE bookedbyuserid = $1', [decoded.sub]);
    const result = await pool.query(
      `SELECT b.*, h.hostelname, h.hostelid as _hostelid FROM bookings b
       LEFT JOIN bookingrooms br ON br.bookingid = b.bookingid
       LEFT JOIN rooms rm ON rm.roomid = br.roomid
       LEFT JOIN hostels h ON h.hostelid = rm.hostelid
       WHERE b.bookedbyuserid = $1 ORDER BY b.createdat DESC LIMIT $2 OFFSET $3`,
      [decoded.sub, pageSize, offset]
    );
    res.json({ success: true, data: result.rows.map((b: any) => ({
      id: b.bookingid, bookingNumber: b.bookingnumber, status: b.status,
      checkInDate: b.checkindate, checkOutDate: b.checkoutdate,
      purpose: b.purpose, totalAmount: b.totalamount,
      hostelId: b._hostelid || null, hostelName: b.hostelname || null, createdAt: b.createdat,
    })), pagination: { totalItems: parseInt(countResult.rows[0].total), pageNumber: page, pageSize, totalPages: Math.ceil(parseInt(countResult.rows[0].total) / pageSize) } });
  } catch (error) { console.error('Error fetching my bookings:', error); res.status(500).json({ success: false, message: 'Failed to fetch bookings' }); }
});

app.get('/api/bookings/:id', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        b.*,
        g.firstname as guest_firstname,
        g.lastname as guest_lastname,
        g.email as guest_email,
        g.phone as guest_phone,
        g.organization as guest_organization,
        g.address as guest_address,
        g.idprooftype as guest_idtype,
        g.idproofnumber as guest_idnumber,
        g.idproofdocurl as guest_idproofdocurl,
        h.hostelname,
        h.hostelcode,
        h.hostelid as booking_hostelid,
        u.firstname as invitedby_name,
        u.email as invitedby_email,
        u.department as invitedbydepartment,
        COALESCE(
          (SELECT string_agg(r.roomnumber, ', ' ORDER BY r.roomnumber)
           FROM bookingrooms br
           JOIN rooms r ON br.roomid = r.roomid
           WHERE br.bookingid = b.bookingid),
          'To be assigned'
        ) as roomnumbers
      FROM bookings b
      LEFT JOIN guests g ON b.guestid = g.guestid
      LEFT JOIN bookingrooms br ON b.bookingid = br.bookingid
      LEFT JOIN rooms r ON br.roomid = r.roomid
      LEFT JOIN hostels h ON r.hostelid = h.hostelid
      LEFT JOIN users u ON b.invitedbyuserid = u.userid
      WHERE b.bookingid = $1
      LIMIT 1
    `, [req.params.id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Booking not found' });
    }
    
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error fetching booking:', error);
    res.status(500).json({ error: 'Failed to fetch booking' });
  }
});

app.get('/api/guests/:id/bookings', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT DISTINCT ON (b.bookingid)
        b.bookingid, b.bookingnumber, b.status, b.checkindate, b.checkoutdate,
        b.purpose, b.totalamount, b.paymentstatus, b.createdat,
        h.hostelname
      FROM bookings b
      LEFT JOIN bookingrooms br ON b.bookingid = br.bookingid
      LEFT JOIN rooms r ON br.roomid = r.roomid
      LEFT JOIN hostels h ON r.hostelid = h.hostelid
      WHERE b.guestid = $1
      ORDER BY b.bookingid, b.createdat DESC
    `, [req.params.id]);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching guest bookings:', error);
    res.status(500).json({ error: 'Failed to fetch guest bookings' });
  }
});

app.get('/api/guests', async (req, res) => {
  try {
    const { hostelId } = req.query;
    
    let query: string;
    const params: string[] = [];
    
    if (hostelId) {
      params.push(hostelId as string);
      query = `
        SELECT DISTINCT g.*, 
          (SELECT COUNT(*) FROM bookings b WHERE b.guestid = g.guestid) as total_bookings
        FROM guests g 
        JOIN bookings b ON g.guestid = b.guestid
        JOIN bookingrooms br ON b.bookingid = br.bookingid
        JOIN rooms r ON br.roomid = r.roomid
        WHERE r.hostelid = $1
        ORDER BY g.createdat DESC
      `;
    } else {
      query = `
        SELECT g.*, 
          (SELECT COUNT(*) FROM bookings b WHERE b.guestid = g.guestid) as total_bookings
        FROM guests g 
        ORDER BY g.createdat DESC
      `;
    }
    
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching guests:', error);
    res.status(500).json({ error: 'Failed to fetch guests' });
  }
});

app.get('/api/users/:id', requireRole(...HOSTEL_MGMT), async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT u.userid, u.email, u.firstname, u.lastname, u.phone,
             u.department, u.designation, u.employeeid, u.profileimageurl, u.isactive, u.lastloginat, u.campus as user_campus,
             COALESCE(json_agg(json_build_object('id', ur.userroleid, 'code', r.rolecode, 'name', r.rolename)) FILTER (WHERE r.roleid IS NOT NULL), '[]') as roles
      FROM users u
      LEFT JOIN userroles ur ON u.userid = ur.userid
      LEFT JOIN roles r ON ur.roleid = r.roleid
      WHERE u.userid = $1
      GROUP BY u.userid
    `, [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    const u = result.rows[0];
    const roles = typeof u.roles === 'string' ? JSON.parse(u.roles) : (u.roles || []);

    // Fetch all hostel assignments from hostelwardens junction table
    const hostelsResult = await pool.query(`
      SELECT hw.hostelid, h.hostelname, h.campus, hw.isprimary, hw.role
      FROM hostelwardens hw
      JOIN hostels h ON h.hostelid = hw.hostelid
      WHERE hw.userid = $1
      ORDER BY hw.isprimary DESC, h.hostelname
    `, [req.params.id]);

    let hostelAssignments = hostelsResult.rows.map((hw: any) => ({
      id: hw.hostelid,
      name: hw.hostelname,
      campus: hw.campus != null ? (CAMPUS_MAP[hw.campus] || String(hw.campus)) : null,
      isPrimary: hw.isprimary,
      role: hw.role,
    }));

    // Fallback: if no hostelwardens entry, check users.hostelid direct assignment
    if (hostelAssignments.length === 0) {
      const directHostel = await pool.query(`
        SELECT h.hostelid, h.hostelname, h.campus FROM hostels h
        JOIN users u ON u.hostelid = h.hostelid WHERE u.userid = $1
      `, [req.params.id]);
      if (directHostel.rows.length > 0) {
        const dh = directHostel.rows[0];
        hostelAssignments = [{
          id: dh.hostelid,
          name: dh.hostelname,
          campus: dh.campus != null ? (CAMPUS_MAP[dh.campus] || String(dh.campus)) : null,
          isPrimary: true,
          role: 'Staff',
        }];
      }
    }

    const primaryHostel = hostelAssignments.find((h: any) => h.isPrimary) || hostelAssignments[0] || null;

    res.json({
      success: true,
      data: {
        id: u.userid,
        email: u.email,
        firstName: u.firstname,
        lastName: u.lastname,
        fullName: `${u.firstname || ''} ${u.lastname || ''}`.trim(),
        phone: u.phone,
        department: u.department,
        designation: u.designation,
        employeeId: u.employeeid,
        profileImageUrl: u.profileimageurl,
        isActive: u.isactive,
        lastLoginAt: u.lastloginat,
        roles,
        assignedHostel: primaryHostel ? { id: primaryHostel.id, name: primaryHostel.name } : null,
        assignedHostelName: primaryHostel?.name || null,
        campus: primaryHostel?.campus || u.user_campus || null,
        hostelAssignments,
      },
    });
  } catch (error) {
    console.error('Error fetching user:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch user' });
  }
});

app.get('/api/users', requireRole(...HOSTEL_MGMT), async (req, res) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 50;
    const offset = (page - 1) * pageSize;
    const search = req.query.search as string || '';
    const role = req.query.role as string || '';
    const isActiveFilter = req.query.isActive as string || '';

    // Build WHERE clause
    const conditions: string[] = [];
    const params: any[] = [];

    // Exclude SUPER_ADMIN users from employee listing
    conditions.push(`NOT EXISTS (SELECT 1 FROM userroles ur_sa INNER JOIN roles r_sa ON ur_sa.roleid = r_sa.roleid WHERE ur_sa.userid = u.userid AND r_sa.rolecode = 'SUPER_ADMIN')`);

    // Hostel scoping: HOSTEL_ADMIN/WARDEN/CARETAKER only see users assigned to their hostel
    const userRoles = req.user?.roles || [];
    const isSuperOrTenant = userRoles.some((r: string) => ['SUPER_ADMIN', 'TENANT_ADMIN'].includes(r));
    if (!isSuperOrTenant && req.user?.hostelId) {
      params.push(req.user.hostelId);
      conditions.push(`(u.hostelid = $${params.length} OR EXISTS (SELECT 1 FROM hostelwardens hw WHERE hw.userid = u.userid AND hw.hostelid = $${params.length}))`);
    }

    if (search && search.length >= 3) {
      params.push(`%${search}%`);
      conditions.push(`(u.firstname ILIKE $${params.length} OR u.lastname ILIKE $${params.length} OR u.email ILIKE $${params.length} OR u.employeeid ILIKE $${params.length})`);
    }
    if (role) {
      params.push(role);
      conditions.push(`EXISTS (SELECT 1 FROM userroles ur2 INNER JOIN roles r2 ON ur2.roleid = r2.roleid WHERE ur2.userid = u.userid AND r2.rolecode = $${params.length})`);
    }
    if (isActiveFilter === 'true' || isActiveFilter === 'false') {
      params.push(isActiveFilter === 'true');
      conditions.push(`u.isactive = $${params.length}`);
    }
    const whereClause = conditions.length > 0 ? 'WHERE ' + conditions.join(' AND ') : '';

    // Count query
    const countResult = await pool.query(`SELECT COUNT(DISTINCT u.userid) as total FROM users u ${whereClause}`, params);
    const total = parseInt(countResult.rows[0].total);

    // Data query with roles as JSON array
    // Use a subquery for hostel assignment to avoid duplicates when a user is warden of multiple hostels
    const dataParams = [...params, pageSize, offset];
    const result = await pool.query(`
      SELECT u.userid, u.email, u.firstname, u.lastname, u.phone, u.department, u.designation,
             u.employeeid, u.isactive, u.lastloginat, u.createdat, u.profileimageurl,
             COALESCE(json_agg(json_build_object('id', ur.userroleid, 'code', r.rolecode, 'name', r.rolename)) FILTER (WHERE r.roleid IS NOT NULL), '[]') as roles,
             COALESCE(
               (SELECT hw.hostelid FROM hostelwardens hw WHERE hw.userid = u.userid AND hw.isprimary = true LIMIT 1),
               u.hostelid
             ) as assigned_hostelid,
             COALESCE(
               (SELECT h.hostelname FROM hostelwardens hw JOIN hostels h ON h.hostelid = hw.hostelid WHERE hw.userid = u.userid AND hw.isprimary = true LIMIT 1),
               (SELECT h.hostelname FROM hostels h WHERE h.hostelid = u.hostelid)
             ) as assigned_hostelname,
             COALESCE(
               (SELECT h.campus FROM hostelwardens hw JOIN hostels h ON h.hostelid = hw.hostelid WHERE hw.userid = u.userid AND hw.isprimary = true LIMIT 1),
               (SELECT h.campus FROM hostels h WHERE h.hostelid = u.hostelid)
             ) as assigned_campus,
             u.campus as user_campus
      FROM users u
      LEFT JOIN userroles ur ON u.userid = ur.userid
      LEFT JOIN roles r ON ur.roleid = r.roleid
      ${whereClause}
      GROUP BY u.userid
      ORDER BY u.createdat DESC
      LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}
    `, dataParams);

    // Stats
    const statsResult = await pool.query(`
      SELECT
        COUNT(DISTINCT u.userid) as total,
        COUNT(DISTINCT u.userid) FILTER (WHERE u.isactive = true) as active,
        COUNT(DISTINCT u.userid) FILTER (WHERE EXISTS (SELECT 1 FROM userroles ur3 INNER JOIN roles r3 ON ur3.roleid = r3.roleid WHERE ur3.userid = u.userid AND r3.rolecode IN ('TENANT_ADMIN', 'HOSTEL_ADMIN'))) as admins,
        COUNT(DISTINCT u.userid) FILTER (WHERE EXISTS (SELECT 1 FROM userroles ur4 INNER JOIN roles r4 ON ur4.roleid = r4.roleid WHERE ur4.userid = u.userid AND r4.rolecode IN ('WARDEN', 'CARETAKER'))) as hostelstaff
      FROM users u
    `);
    const s = statsResult.rows[0];

    res.json({
      success: true,
      data: result.rows.map((u: any) => ({
        id: u.userid,
        email: u.email,
        firstName: u.firstname,
        lastName: u.lastname,
        fullName: `${u.firstname || ''} ${u.lastname || ''}`.trim(),
        phone: u.phone,
        department: u.department,
        designation: u.designation,
        employeeId: u.employeeid,
        isActive: u.isactive,
        lastLoginAt: u.lastloginat,
        profileImageUrl: u.profileimageurl,
        createdAt: u.createdat,
        roles: typeof u.roles === 'string' ? JSON.parse(u.roles) : (u.roles || []),
        assignedHostel: u.assigned_hostelid ? { id: u.assigned_hostelid, name: u.assigned_hostelname } : null,
        assignedHostelName: u.assigned_hostelname || null,
        campus: u.assigned_campus != null
          ? (CAMPUS_MAP[Number(u.assigned_campus)] || CAMPUS_MAP[u.assigned_campus] || String(u.assigned_campus))
          : (u.user_campus || null),
      })),
      pagination: {
        currentPage: page,
        pageSize,
        totalItems: total,
        totalPages: Math.ceil(total / pageSize),
      },
      stats: {
        total: parseInt(s.total),
        active: parseInt(s.active),
        admins: parseInt(s.admins),
        hostelStaff: parseInt(s.hostelstaff),
      },
    });
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch users' });
  }
});

app.post('/api/users', requireRole(...HOSTEL_MGMT), async (req, res) => {
  const client = await pool.connect();
  try {
    const { email, firstname, lastname, phone, department, designation, hostelid, password, roleId } = req.body;

    if (!email || !firstname) {
      client.release();
      return res.status(400).json({ error: 'Email and First Name are required' });
    }

    const existingUser = await client.query('SELECT userid FROM users WHERE email = $1', [email]);
    if (existingUser.rows.length > 0) {
      client.release();
      return res.status(400).json({ error: 'A user with this email already exists' });
    }

    const tenantId = await getTenantId(pool);
    const hashedPassword = await bcrypt.hash(password || 'Welcome@123', 10);

    await client.query('BEGIN');

    const result = await client.query(`
      INSERT INTO users (tenantid, email, passwordhash, firstname, lastname, phone, department, designation, hostelid, isactive, createdat, updatedat)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, true, NOW(), NOW())
      RETURNING userid, tenantid, email, firstname, lastname, phone, department, designation, hostelid, isactive, createdat, updatedat
    `, [tenantId, email, hashedPassword, firstname, lastname || '', phone || '', department || '', designation || '', hostelid || null]);

    const newUser = result.rows[0];

    // Assign role if provided
    if (roleId) {
      await client.query(
        'INSERT INTO userroles (userid, roleid) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [newUser.userid, roleId]
      );
    }

    // Create hostelwardens entry if hostelid is provided
    if (hostelid) {
      await client.query(
        `INSERT INTO hostelwardens (hostelwardenid, hostelid, userid, role, isprimary, createdat)
         VALUES (gen_random_uuid(), $1, $2, 'Warden', true, NOW())
         ON CONFLICT (hostelid, userid) DO NOTHING`,
        [hostelid, newUser.userid]
      );
    }

    await client.query('COMMIT');

    logAudit(req, 'CREATE', 'User', newUser.userid, `Created user ${email}`);
    res.status(201).json(newUser);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error creating user:', error);
    res.status(500).json({ error: 'Failed to create user' });
  } finally {
    client.release();
  }
});

app.put('/api/users/:id', requireRole(...HOSTEL_MGMT), async (req, res) => {
  const client = await pool.connect();
  try {
    const { firstname, lastname, phone, department, designation, isactive, hostelid, assignedHostelId, campus } = req.body;
    const userId = req.params.id;
    const effectiveHostelId = assignedHostelId !== undefined ? assignedHostelId : hostelid;

    await client.query('BEGIN');

    const result = await client.query(`
      UPDATE users
      SET firstname = COALESCE($1, firstname),
          lastname = COALESCE($2, lastname),
          phone = COALESCE($3, phone),
          department = COALESCE($4, department),
          designation = COALESCE($5, designation),
          isactive = COALESCE($6, isactive),
          hostelid = $7,
          campus = COALESCE($8, campus),
          updatedat = NOW()
      WHERE userid = $9
      RETURNING *
    `, [firstname, lastname, phone, department, designation, isactive,
        effectiveHostelId && effectiveHostelId !== '00000000-0000-0000-0000-000000000000' ? effectiveHostelId : null,
        campus !== undefined ? campus : null,
        userId]);

    if (result.rows.length === 0) {
      await client.query('ROLLBACK');
      client.release();
      return res.status(404).json({ error: 'User not found' });
    }

    // Update hostelwardens (the source of truth for assigned hostel)
    if (effectiveHostelId !== undefined) {
      // Remove existing primary assignment
      await client.query('DELETE FROM hostelwardens WHERE userid = $1 AND isprimary = true', [userId]);

      // Insert new assignment if a valid hostel was provided
      if (effectiveHostelId && effectiveHostelId !== '00000000-0000-0000-0000-000000000000') {
        await client.query(
          `INSERT INTO hostelwardens (hostelwardenid, hostelid, userid, role, isprimary, createdat)
           VALUES (gen_random_uuid(), $1, $2, 'Warden', true, NOW())
           ON CONFLICT (hostelid, userid) DO UPDATE SET isprimary = true, updatedat = NOW()`,
          [effectiveHostelId, userId]
        );
        // Auto-set campus from hostel if not explicitly provided
        if (!campus) {
          await client.query(`
            UPDATE users SET campus = (
              SELECT CASE h.campus WHEN 1 THEN 'Central' WHEN 2 THEN 'West' WHEN 3 THEN 'WestLadies' ELSE h.campus::text END
              FROM hostels h WHERE h.hostelid = $1
            ) WHERE userid = $2
          `, [effectiveHostelId, userId]);
        }
      }
    }

    await client.query('COMMIT');

    logAudit(req, 'UPDATE', 'User', userId, `Updated user ${result.rows[0].email}`);
    res.json(result.rows[0]);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error updating user:', error);
    res.status(500).json({ error: 'Failed to update user' });
  } finally {
    client.release();
  }
});

const APPROVAL_LEVELS = [
  { level: 1, name: 'Inviting Staff' },
  { level: 2, name: 'Reporting Authority' },
  { level: 3, name: 'Hostel Administration' }
];

app.get('/api/approvals', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        b.*,
        g.firstname as guest_firstname,
        g.lastname as guest_lastname,
        g.email as guest_email,
        g.phone as guest_phone,
        g.organization as guest_organization,
        h.hostelname,
        CONCAT(u.firstname, ' ', u.lastname) as invitedby_name,
        u.email as invitedby_email
      FROM bookings b
      LEFT JOIN guests g ON b.guestid = g.guestid
      LEFT JOIN bookingrooms br ON b.bookingid = br.bookingid
      LEFT JOIN rooms r ON br.roomid = r.roomid
      LEFT JOIN hostels h ON r.hostelid = h.hostelid
      LEFT JOIN users u ON b.invitedbyuserid = u.userid
      WHERE b.status IN ('Pending', 'PendingApproval')
      ORDER BY b.currentapprovallevel ASC, b.createdat DESC
    `);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching approvals:', error);
    res.status(500).json({ error: 'Failed to fetch approvals' });
  }
});

// Profile image upload
app.put('/api/users/:id/profile-image', requireRole(...STAFF), async (req, res) => {
  try {
    const { imageData } = req.body;

    // Store base64 data URL or null to remove
    const result = await pool.query(
      'UPDATE users SET profileimageurl = $1, updatedat = NOW() WHERE userid = $2 RETURNING userid',
      [imageData || null, req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'User not found' });

    res.json({ success: true, profileImageUrl: imageData || null });
  } catch (error) {
    console.error('Error uploading profile image:', error);
    res.status(500).json({ error: 'Failed to upload profile image' });
  }
});

app.get('/api/bookings/:id/approval-history', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        ah.approvalid,
        ah.bookingid,
        ah.levelorder as approvallevel,
        ah.action,
        ah.comments,
        ah.actionat as createdat,
        CONCAT(u.firstname, ' ', u.lastname) as approvername,
        COALESCE(al.levelname, 'Level ' || ah.levelorder) as approverlevelname
      FROM approvalhistory ah
      LEFT JOIN users u ON ah.approveruserid = u.userid
      LEFT JOIN approvallevels al ON ah.levelid = al.levelid
      WHERE ah.bookingid = $1
      ORDER BY ah.levelorder ASC, ah.actionat ASC
    `, [req.params.id]);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching approval history:', error);
    res.status(500).json({ error: 'Failed to fetch approval history' });
  }
});

app.post('/api/bookings/:id/approve', async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    
    const { approverId, approverName, comments } = req.body;
    const bookingId = req.params.id;
    
    const bookingResult = await client.query(
      'SELECT * FROM bookings WHERE bookingid = $1',
      [bookingId]
    );
    
    if (bookingResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Booking not found' });
    }
    
    const booking = bookingResult.rows[0];
    const currentLevel = booking.currentapprovallevel || 1;
    const levelInfo = APPROVAL_LEVELS.find(l => l.level === currentLevel) || APPROVAL_LEVELS[0];
    
    // Get the levelid from approvallevels table
    const levelResult = await client.query(
      'SELECT levelid FROM approvallevels WHERE levelorder = $1 LIMIT 1',
      [currentLevel]
    );
    const levelId = levelResult.rows[0]?.levelid;
    
    if (!levelId) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Approval level not configured' });
    }
    
    await client.query(`
      INSERT INTO approvalhistory (approvalid, bookingid, levelid, levelorder, approveruserid, action, comments, actionat)
      VALUES (gen_random_uuid(), $1, $2, $3, $4, 'Approved', $5, NOW())
    `, [bookingId, levelId, currentLevel, approverId, comments || null]);
    
    let newStatus = booking.status;
    let paymentLink: string | null = null;

    // Dynamic level progression: find max configured level and next configured level
    const maxLevelResult = await client.query(
      `SELECT MAX(levelorder) as maxlevel FROM approvallevels WHERE approverroleid IS NOT NULL`
    );
    const maxLevel = maxLevelResult.rows[0]?.maxlevel || 3;

    let newLevel: number;
    if (currentLevel >= maxLevel) {
      // Final approval — move to PaymentPending
      newLevel = currentLevel;
      newStatus = 'PaymentPending';

      const crypto = require('crypto');
      const paymentToken = crypto.randomBytes(32).toString('hex');
      paymentLink = `/pay/${paymentToken}`;

      await client.query(`
        UPDATE bookings
        SET paymentlink = $1,
            paymenttoken = $2,
            paymentlinkexpiry = NOW() + INTERVAL '48 hours'
        WHERE bookingid = $3
      `, [paymentLink, paymentToken, bookingId]);

      const guestResult = await client.query(
        'SELECT g.email, g.phone, g.firstname, g.lastname FROM guests g WHERE g.guestid = $1',
        [booking.guestid]
      );
      const guest = guestResult.rows[0];

      if (guest) {
        const tenantId = await getTenantId(pool);

        // Fetch institution name from config
        const configRes = await client.query("SELECT configvalue FROM systemconfigurations WHERE configkey = 'institution_name'");
        const institutionName = configRes.rows[0]?.configvalue || 'Guest House Management';

        await client.query(`
          INSERT INTO notifications (
            notificationid, tenantid, channel, recipientemail,
            subject, body, referencetype, referenceid, status, createdat
          ) VALUES (
            gen_random_uuid(), $1, 'Email', $2,
            $3, $4, 'Payment', $5, 'Pending', NOW()
          )
        `, [
          tenantId,
          guest.email,
          `Payment Required - Booking ${booking.bookingnumber}`,
          `Dear ${guest.firstname || 'Guest'},\n\nYour booking ${booking.bookingnumber} has been approved!\n\nPlease complete your payment within 48 hours to confirm your reservation.\n\nTotal Amount: Rs. ${booking.totalamount}\n\nPayment Link: ${paymentLink}\n\nBest regards,\n${institutionName}`,
          bookingId
        ]);

        // Also send SMS to guest with payment link
        if (guest.phone) {
          await client.query(`
            INSERT INTO notifications (
              notificationid, tenantid, channel, recipientphone,
              body, referencetype, referenceid, status, createdat
            ) VALUES (
              gen_random_uuid(), $1, 'SMS', $2,
              $3, 'Payment', $4, 'Pending', NOW()
            )
          `, [
            tenantId,
            guest.phone,
            `Booking ${booking.bookingnumber} approved! Pay Rs.${booking.totalamount} within 48hrs: ${paymentLink}`,
            bookingId
          ]);
        }
      }
    } else {
      // Find next configured level (skip levels with no approverroleid)
      const nextLevelResult = await client.query(
        `SELECT MIN(levelorder) as nextlevel FROM approvallevels WHERE levelorder > $1 AND approverroleid IS NOT NULL`,
        [currentLevel]
      );
      newLevel = nextLevelResult.rows[0]?.nextlevel || currentLevel + 1;
    }

    await client.query(`
      UPDATE bookings
      SET currentapprovallevel = $1,
          status = $2::varchar,
          approvedat = CASE WHEN $2::varchar = 'PaymentPending' THEN NOW() ELSE approvedat END,
          updatedat = NOW()
      WHERE bookingid = $3
    `, [newLevel, newStatus, bookingId]);

    // Notify next-level approvers if booking is not fully approved yet
    if (newStatus !== 'PaymentPending') {
      try {
        const hostelResult = await client.query(
          `SELECT r.hostelid FROM bookingrooms br JOIN rooms r ON br.roomid = r.roomid WHERE br.bookingid = $1 LIMIT 1`,
          [bookingId]
        );
        const bkHostelId = hostelResult.rows[0]?.hostelid;
        if (bkHostelId) {
          const guestResult = await client.query(
            'SELECT g.firstname, g.lastname, g.organization FROM guests g WHERE g.guestid = $1', [booking.guestid]
          );
          const guest = guestResult.rows[0];
          const gName = guest ? `${guest.firstname || ''} ${guest.lastname || ''}`.trim() : '';
          const origin = req.headers.origin || (req.headers.host ? `${req.protocol}://${req.headers.host}` : '');

          // TODO(normal-message): Send normal message to next-level approvers about APPROVAL_REQUIRED (approval action)
          await createNotificationsForBooking(
            client, bookingId, booking.bookingnumber, bkHostelId,
            gName, booking.purpose || '', booking.checkindate, booking.checkoutdate,
            guest?.organization || '', origin, newLevel
          );
        }
      } catch (notifErr) {
        console.error('Non-fatal: failed to create next-level notifications', notifErr);
      }
    }

    await client.query('COMMIT');

    logAudit(req, 'APPROVE', 'Booking', bookingId, `Approved booking at level ${currentLevel}`);

    const updatedBooking = await pool.query('SELECT * FROM bookings WHERE bookingid = $1', [bookingId]);
    res.json({
      booking: updatedBooking.rows[0],
      message: newStatus === 'PaymentPending'
        ? 'Booking fully approved! Payment link sent to guest.'
        : `Approved at level ${currentLevel}. Pending level ${newLevel} approval.`,
      fullyApproved: newStatus === 'PaymentPending',
      paymentLink: paymentLink
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error approving booking:', error);
    res.status(500).json({ error: 'Failed to approve booking' });
  } finally {
    client.release();
  }
});

app.post('/api/bookings/:id/reject', async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    
    const { approverId, approverName, comments } = req.body;
    const bookingId = req.params.id;
    
    const bookingResult = await client.query(
      'SELECT * FROM bookings WHERE bookingid = $1',
      [bookingId]
    );
    
    if (bookingResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Booking not found' });
    }
    
    const booking = bookingResult.rows[0];
    const currentLevel = booking.currentapprovallevel || 1;
    const levelInfo = APPROVAL_LEVELS.find(l => l.level === currentLevel) || APPROVAL_LEVELS[0];
    
    // Get the levelid from approvallevels table
    const levelResult = await client.query(
      'SELECT levelid FROM approvallevels WHERE levelorder = $1 LIMIT 1',
      [currentLevel]
    );
    const levelId = levelResult.rows[0]?.levelid;
    
    if (!levelId) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Approval level not configured' });
    }
    
    await client.query(`
      INSERT INTO approvalhistory (approvalid, bookingid, levelid, levelorder, approveruserid, action, comments, actionat)
      VALUES (gen_random_uuid(), $1, $2, $3, $4, 'Rejected', $5, NOW())
    `, [bookingId, levelId, currentLevel, approverId, comments || null]);
    
    await client.query(`
      UPDATE bookings 
      SET status = 'Rejected', 
          cancellationreason = $1,
          cancelledat = NOW(),
          updatedat = NOW()
      WHERE bookingid = $2
    `, [comments || 'Rejected during approval process', bookingId]);
    
    await client.query('COMMIT');
    
    logAudit(req, 'REJECT', 'Booking', bookingId, `Rejected booking: ${comments || 'no reason'}`);

    // InApp notification to booking creator about rejection
    try {
      const tenantId = await getTenantId(pool);
      const bookedByUser = booking.bookedbyuserid;
      if (bookedByUser) {
        const subject = `Booking ${booking.bookingnumber || ''} Rejected`;
        const body = `Your booking ${booking.bookingnumber || ''} has been rejected.${comments ? ` Reason: ${comments}` : ''}`;
        await insertInAppNotification(pool, tenantId, bookedByUser, subject, body, bookingId);
      }

      // Email to guest
      const guestResult = await pool.query('SELECT email, firstname, lastname FROM guests WHERE guestid = $1', [booking.guestid]);
      const guest = guestResult.rows[0];
      if (guest?.email) {
        const guestName = `${guest.firstname || ''} ${guest.lastname || ''}`.trim();
        const emailSubject = `Booking ${booking.bookingnumber || ''} - Rejected`;
        const emailBody = `Dear ${guestName || 'Guest'},\n\nYour booking ${booking.bookingnumber || ''} has been rejected.${comments ? `\n\nReason: ${comments}` : ''}\n\nPlease contact us if you have any questions.`;
        await insertEmailNotification(pool, tenantId, null, guest.email, emailSubject, emailBody, null, bookingId);
      }
      // TODO(normal-message): Send normal message to booking creator about rejection
    } catch (notifErr) {
      console.error('Non-fatal: failed to send rejection notifications', notifErr);
    }

    const updatedBooking = await pool.query('SELECT * FROM bookings WHERE bookingid = $1', [bookingId]);
    res.json({
      booking: updatedBooking.rows[0],
      message: 'Booking rejected'
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error rejecting booking:', error);
    res.status(500).json({ error: 'Failed to reject booking' });
  } finally {
    client.release();
  }
});

// Lightweight sidebar badge counts - single query instead of 5 full-entity fetches
app.get('/api/sidebar-counts', async (req, res) => {
  try {
    const tenantId = await getTenantId(pool);
    const { hostelId } = req.query;

    const params: string[] = [tenantId];
    const hostelFilter = hostelId ? (params.push(hostelId as string), ` AND hostelid = $${params.length}`) : '';

    const result = await pool.query(`
      SELECT
        (SELECT COUNT(*) FROM bookings WHERE tenantid = $1${hostelFilter}) AS bookings,
        (SELECT COUNT(*) FROM bookings WHERE tenantid = $1 AND status IN ('PENDING_APPROVAL','SUBMITTED')${hostelFilter}) AS pending_approvals,
        (SELECT COUNT(*) FROM rooms WHERE tenantid = $1${hostelFilter}) AS rooms,
        (SELECT COUNT(*) FROM guests WHERE tenantid = $1) AS guests,
        (SELECT COUNT(*) FROM hostels WHERE tenantid = $1) AS hostels
    `, params);

    const row = result.rows[0] || {};
    res.json({
      bookings: parseInt(row.bookings) || 0,
      pendingApprovals: parseInt(row.pending_approvals) || 0,
      rooms: parseInt(row.rooms) || 0,
      guests: parseInt(row.guests) || 0,
      hostels: parseInt(row.hostels) || 0,
    });
  } catch (error: any) {
    console.error('Error fetching sidebar counts:', error);
    res.status(500).json({ error: 'Failed to fetch counts' });
  }
});

app.get('/api/dashboard/stats', async (req, res) => {
  try {
    const { hostelId } = req.query;
    
    let bookingsQuery: string;
    let roomsQuery: string;
    let guestsQuery: string;
    let revenueQuery: string;
    const params = hostelId ? [hostelId] : [];
    
    if (hostelId) {
      bookingsQuery = `
        SELECT 
          COUNT(DISTINCT b.bookingid) as total,
          COUNT(DISTINCT b.bookingid) FILTER (WHERE b.status = 'Pending') as pending,
          COUNT(DISTINCT b.bookingid) FILTER (WHERE b.status = 'PaymentPending') as payment_pending,
          COUNT(DISTINCT b.bookingid) FILTER (WHERE b.status = 'Confirmed') as confirmed,
          COUNT(DISTINCT b.bookingid) FILTER (WHERE b.status = 'Checked In') as checked_in,
          COUNT(DISTINCT b.bookingid) FILTER (WHERE b.status = 'Completed') as completed
        FROM bookings b
        JOIN bookingrooms br ON b.bookingid = br.bookingid
        JOIN rooms r ON br.roomid = r.roomid
        WHERE r.hostelid = $1
      `;
      roomsQuery = `
        SELECT 
          COUNT(*) as total,
          COUNT(*) FILTER (WHERE status = 'Available') as available,
          COUNT(*) FILTER (WHERE status = 'Occupied') as occupied
        FROM rooms WHERE isactive = true AND hostelid = $1
      `;
      guestsQuery = `
        SELECT COUNT(DISTINCT g.guestid) as total 
        FROM guests g
        JOIN bookings b ON g.guestid = b.guestid
        JOIN bookingrooms br ON b.bookingid = br.bookingid
        JOIN rooms r ON br.roomid = r.roomid
        WHERE r.hostelid = $1
      `;
      revenueQuery = `
        SELECT COALESCE(SUM(b.paidamount), 0) as total 
        FROM bookings b
        JOIN bookingrooms br ON b.bookingid = br.bookingid
        JOIN rooms r ON br.roomid = r.roomid
        WHERE r.hostelid = $1
      `;
    } else {
      bookingsQuery = `
        SELECT 
          COUNT(*) as total,
          COUNT(*) FILTER (WHERE status = 'Pending') as pending,
          COUNT(*) FILTER (WHERE status = 'PaymentPending') as payment_pending,
          COUNT(*) FILTER (WHERE status = 'Confirmed') as confirmed,
          COUNT(*) FILTER (WHERE status = 'Checked In') as checked_in,
          COUNT(*) FILTER (WHERE status = 'Completed') as completed
        FROM bookings
      `;
      roomsQuery = `
        SELECT 
          COUNT(*) as total,
          COUNT(*) FILTER (WHERE status = 'Available') as available,
          COUNT(*) FILTER (WHERE status = 'Occupied') as occupied
        FROM rooms WHERE isactive = true
      `;
      guestsQuery = 'SELECT COUNT(*) as total FROM guests';
      revenueQuery = 'SELECT COALESCE(SUM(paidamount), 0) as total FROM bookings';
    }
    
    const [bookings, rooms, guests, revenue] = await Promise.all([
      pool.query(bookingsQuery, params),
      pool.query(roomsQuery, params),
      pool.query(guestsQuery, params),
      pool.query(revenueQuery, params)
    ]);
    
    res.json({
      bookings: bookings.rows[0],
      rooms: rooms.rows[0],
      guests: guests.rows[0],
      revenue: revenue.rows[0]
    });
  } catch (error) {
    console.error('Error fetching dashboard stats:', error);
    res.status(500).json({ error: 'Failed to fetch dashboard stats' });
  }
});

app.get('/api/dashboard/recent-bookings', async (req, res) => {
  try {
    const { hostelId } = req.query;
    let query = `
      SELECT DISTINCT ON (b.bookingid)
        b.bookingid, b.bookingnumber, b.status, b.checkindate, b.checkoutdate, 
        b.totalamount, b.createdat,
        g.firstname as guest_firstname, g.lastname as guest_lastname,
        h.hostelname
      FROM bookings b
      LEFT JOIN guests g ON b.guestid = g.guestid
      LEFT JOIN bookingrooms br ON b.bookingid = br.bookingid
      LEFT JOIN rooms r ON br.roomid = r.roomid
      LEFT JOIN hostels h ON r.hostelid = h.hostelid
    `;
    const params: string[] = [];
    
    if (hostelId) {
      params.push(hostelId as string);
      query += ` WHERE r.hostelid = $1`;
    }
    
    query += ` ORDER BY b.bookingid, b.createdat DESC LIMIT 10`;
    
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching recent bookings:', error);
    res.status(500).json({ error: 'Failed to fetch recent bookings' });
  }
});

app.patch('/api/bookings/:id/status', requireRole(...STAFF), async (req, res) => {
  try {
    const { status } = req.body;
    const result = await pool.query(
      'UPDATE bookings SET status = $1, updatedat = NOW() WHERE bookingid = $2 RETURNING *',
      [status, req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Booking not found' });
    }
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating booking status:', error);
    res.status(500).json({ error: 'Failed to update booking status' });
  }
});

app.post('/api/bookings', async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    
    const {
      hostelId,
      roomTypeId,
      checkInDate,
      checkOutDate,
      guestDetails,
      bookingDetails,
      totalAmount,
      nights,
    } = req.body;
    
    const tenantId = await getTenantId(pool);

    const defaultUserResult = await client.query(
      "SELECT userid FROM users WHERE email = 'admin@nitc.ac.in' LIMIT 1"
    );
    const defaultUserId = defaultUserResult.rows[0]?.userid;

    const nameParts = guestDetails.fullName.trim().split(' ');
    const firstName = nameParts[0] || '';
    const lastName = nameParts.slice(1).join(' ') || '';
    const fullPhone = `${guestDetails.phoneCountryCode} ${guestDetails.phoneNumber}`;
    
    const guestResult = await client.query(
      `INSERT INTO guests (
        guestid, tenantid, firstname, lastname, email, phone, 
        idprooftype, idproofnumber, address, organization, designation, createdat
      ) VALUES (
        gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW()
      ) RETURNING guestid`,
      [
        tenantId,
        firstName,
        lastName,
        guestDetails.email,
        fullPhone,
        guestDetails.idProofType,
        guestDetails.idProofNumber,
        guestDetails.address || null,
        guestDetails.organization || null,
        guestDetails.designation || null,
      ]
    );
    const guestId = guestResult.rows[0].guestid;
    
    const bookingNumber = `BK${Date.now().toString(36).toUpperCase()}`;

    // Resolve faculty email to user ID if provided
    let resolvedInvitedByUserId = defaultUserId;
    const invitedByEmail = bookingDetails.invitedByEmail;
    if (invitedByEmail) {
      const facultyResult = await client.query(
        'SELECT userid FROM users WHERE LOWER(email) = LOWER($1) AND isactive = true LIMIT 1',
        [invitedByEmail]
      );
      if (facultyResult.rows.length > 0) {
        resolvedInvitedByUserId = facultyResult.rows[0].userid;
      }
    }

    const bookingResult = await client.query(
      `INSERT INTO bookings (
        bookingid, tenantid, bookingnumber, bookingtype, guestid,
        bookedbyuserid, invitedbyuserid, invitedbydepartment,
        checkindate, checkoutdate, purpose, numberofguests,
        specialrequests, status, totalamount, paymentstatus, createdat
      ) VALUES (
        gen_random_uuid(), $1, $2, 'Guest', $3, $4, $5, $6,
        $7, $8, $9, $10, $11, 'Pending', $12, 'Pending', NOW()
      ) RETURNING bookingid, bookingnumber`,
      [
        tenantId,
        bookingNumber,
        guestId,
        defaultUserId,
        resolvedInvitedByUserId,
        bookingDetails.department,
        checkInDate,
        checkOutDate,
        bookingDetails.purpose,
        bookingDetails.numberOfGuests || 1,
        `Invited by: ${bookingDetails.invitedBy}${bookingDetails.invitedByDesignation ? ' (' + bookingDetails.invitedByDesignation + ')' : ''}${bookingDetails.invitedByEmail ? ' Email: ' + bookingDetails.invitedByEmail : ''}${bookingDetails.specialRequests ? '. ' + bookingDetails.specialRequests : ''}`,
        totalAmount || 0,
      ]
    );
    
    const bookingId = bookingResult.rows[0].bookingid;
    const returnedBookingNumber = bookingResult.rows[0].bookingnumber;
    
    const roomResult = await client.query(
      `SELECT roomid FROM rooms 
       WHERE hostelid = $1 AND roomtypeid = $2 AND status = 'Available' 
       LIMIT 1`,
      [hostelId, roomTypeId]
    );
    
    if (roomResult.rows.length > 0) {
      const roomId = roomResult.rows[0].roomid;
      await client.query(
        `INSERT INTO bookingrooms (
          bookingroomid, bookingid, roomid, checkindate, checkoutdate,
          dailyrate, totalamount, status, createdat
        ) VALUES (
          gen_random_uuid(), $1, $2, $3, $4, $5, $6, 'Reserved', NOW()
        )`,
        [bookingId, roomId, checkInDate, checkOutDate, totalAmount / (nights || 1), totalAmount]
      );
    }
    
    const origin = req.headers.origin || (req.headers.host ? `${req.protocol}://${req.headers.host}` : '');
    const bkGuestName = `${firstName} ${lastName}`.trim();
    // TODO(normal-message): Send normal message to approvers about APPROVAL_REQUIRED
    await createNotificationsForBooking(
      client,
      bookingId,
      returnedBookingNumber,
      hostelId,
      bkGuestName,
      bookingDetails.purpose || '',
      checkInDate,
      checkOutDate,
      guestDetails.organization || '',
      origin
    );

    // Send token-based approval email to non-system inviting staff
    if (invitedByEmail && resolvedInvitedByUserId === defaultUserId) {
      try {

        const approvalToken = crypto.randomBytes(32).toString('hex');
        const inviterName = bookingDetails.invitedBy || '';
        await client.query(`
          INSERT INTO approvalactiontokens (token, bookingid, approveruserid, approvername, approveremail, expirydate)
          VALUES ($1, $2, NULL, $3, $4, NOW() + INTERVAL '48 hours')
        `, [approvalToken, bookingId, inviterName, invitedByEmail]);

        const approveUrl = origin ? `${origin}/approve-booking/${approvalToken}?action=approve` : `/approve-booking/${approvalToken}?action=approve`;
        const rejectUrl = origin ? `${origin}/approve-booking/${approvalToken}?action=reject` : `/approve-booking/${approvalToken}?action=reject`;

        const hostelNameRes = await client.query('SELECT hostelname FROM hostels WHERE hostelid = $1', [hostelId]);
        const hostelNameVal = hostelNameRes.rows[0]?.hostelname || '';
        const configRes = await client.query('SELECT configkey, configvalue FROM systemconfigurations');
        const cfgs: Record<string, string> = {};
        for (const r of configRes.rows) cfgs[r.configkey] = r.configvalue || '';
        const instName = cfgs['institution_name'] || 'Guest House Management';

        const htmlBody = generateApprovalEmailHTML(approveUrl, rejectUrl, {
          bookingNumber: returnedBookingNumber, guestName: bkGuestName,
          checkInDate, checkOutDate,
          purpose: bookingDetails.purpose || 'Not specified',
          organization: guestDetails.organization || 'Not specified',
          hostelName: hostelNameVal, approverName: inviterName,
        }, instName);

        const tenId = await getTenantId(pool);
        // TODO(normal-message): Send normal message to non-system inviter about approval request
        await insertEmailNotification(
          client, tenId, null, invitedByEmail,
          `Approval Required - Booking ${returnedBookingNumber}`,
          `A new booking ${returnedBookingNumber} for ${bkGuestName} requires your approval. Please click the link in the HTML version of this email to approve or reject.`,
          htmlBody, bookingId
        );
        console.log(`[ApprovalToken] Queued token-based approval email to non-system inviter: ${invitedByEmail}`);
      } catch (tokenErr) {
        console.error('Non-fatal: failed to send token-based approval email to inviter', tokenErr);
      }
    }

    await client.query('COMMIT');

    // Post-commit notifications (non-critical — booking already saved)
    const notifVars = {
      BookingNumber: returnedBookingNumber,
      GuestName: bkGuestName,
      Purpose: bookingDetails.purpose || '',
      CheckInDate: checkInDate ? new Date(checkInDate).toLocaleDateString() : '',
      CheckOutDate: checkOutDate ? new Date(checkOutDate).toLocaleDateString() : '',
      Organization: guestDetails.organization || '',
      BookingStatusUrl: origin ? `${origin}/booking-status?ref=${returnedBookingNumber}` : '',
    };
    try {
      // Guest confirmation (Email + SMS)
      // TODO(normal-message): Send normal message to guest about BOOKING_PENDING
      const guestEmail = guestDetails.email;
      const guestPhone = `${guestDetails.phoneCountryCode || ''} ${guestDetails.phoneNumber || ''}`.trim();
      if (guestEmail || guestPhone) {
        await sendGuestNotification(pool, 'BOOKING_PENDING', { email: guestEmail, phone: guestPhone || undefined }, bookingId, notifVars);
      }
      // Admin FYI (InApp + Email + SMS)
      // TODO(normal-message): Send normal message to admins about BOOKING_RECEIVED
      await sendAdminFYINotification(pool, bookingId, returnedBookingNumber, hostelId, notifVars);
    } catch (notifErr) {
      console.error('Non-fatal: failed to send guest/admin notifications', notifErr);
    }

    res.json({
      success: true,
      bookingId,
      bookingNumber: returnedBookingNumber,
      message: 'Booking request submitted successfully',
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error creating booking:', error);
    res.status(500).json({ error: 'Failed to create booking' });
  } finally {
    client.release();
  }
});

app.post('/api/bookings/bulk', requireRole(...HOSTEL_MGMT), async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    
    const { hostelId, checkIn, checkOut, purpose, invitedBy, guests } = req.body;
    
    if (!hostelId || !checkIn || !checkOut || !purpose || !invitedBy || !guests || guests.length === 0) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    
    const tenantId = await getTenantId(pool);

    const defaultUserResult = await client.query(
      "SELECT userid FROM users WHERE email = 'admin@nitc.ac.in' LIMIT 1"
    );
    const defaultUserId = defaultUserResult.rows[0]?.userid;

    const createdBookings = [];
    
    for (const guest of guests) {
      const nameParts = guest.name.trim().split(' ');
      const firstName = nameParts[0] || '';
      const lastName = nameParts.slice(1).join(' ') || '';
      
      const guestResult = await client.query(
        `INSERT INTO guests (
          guestid, tenantid, firstname, lastname, email, phone, 
          idprooftype, idproofnumber, createdat
        ) VALUES (
          gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, NOW()
        ) RETURNING guestid`,
        [tenantId, firstName, lastName, guest.email, guest.phone, guest.idType, guest.idNumber]
      );
      const guestId = guestResult.rows[0].guestid;
      
      const bookingNumber = `BKB${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).substring(2, 5).toUpperCase()}`;
      
      const bookingResult = await client.query(
        `INSERT INTO bookings (
          bookingid, tenantid, bookingnumber, bookingtype, guestid,
          bookedbyuserid, invitedbyuserid, checkindate, checkoutdate, 
          purpose, numberofguests, status, paymentstatus, createdat,
          specialrequests
        ) VALUES (
          gen_random_uuid(), $1, $2, 'Guest', $3, $4, $4, $5, $6, $7, 1, 'Pending', 'Pending', NOW(), $8
        ) RETURNING bookingid, bookingnumber`,
        [tenantId, bookingNumber, guestId, defaultUserId, checkIn, checkOut, purpose, `Bulk booking - Invited by: ${invitedBy}`]
      );
      
      const bookingId = bookingResult.rows[0].bookingid;
      const returnedBookingNumber = bookingResult.rows[0].bookingnumber;
      
      const bulkOrigin = req.headers.origin || (req.headers.host ? `${req.protocol}://${req.headers.host}` : '');
      // TODO(normal-message): Send normal message to approvers about APPROVAL_REQUIRED (bulk booking)
      await createNotificationsForBooking(
        client,
        bookingId,
        returnedBookingNumber,
        hostelId,
        `${firstName} ${lastName}`.trim(),
        purpose,
        checkIn,
        checkOut,
        '',
        bulkOrigin
      );
      
      createdBookings.push({
        guestName: guest.name,
        email: guest.email,
        bookingNumber: returnedBookingNumber
      });
    }
    
    await client.query('COMMIT');
    
    res.json({
      success: true,
      message: `Successfully created ${createdBookings.length} booking(s)`,
      bookings: createdBookings
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error creating bulk booking:', error);
    res.status(500).json({ error: 'Failed to create bulk booking' });
  } finally {
    client.release();
  }
});

// Test users fallback (mirrors .NET backend) — checked before DB lookup
const TEST_USERS: Record<string, { password: string; firstName: string; lastName: string; roles: string[] }> = {
  'admin@nitc.ac.in': { password: 'Admin@123', firstName: 'Admin', lastName: 'User', roles: ['TENANT_ADMIN'] },
  'superadmin@hostelops.in': { password: 'SuperAdmin@123', firstName: 'Super', lastName: 'Admin', roles: ['SUPER_ADMIN'] },
  'hosteladmin@nitc.ac.in': { password: 'Admin@123', firstName: 'Hostel', lastName: 'Admin', roles: ['HOSTEL_ADMIN'] },
  'warden@nitc.ac.in': { password: 'Warden@123', firstName: 'Dr. Suresh', lastName: 'Kumar', roles: ['WARDEN'] },
  'caretaker@nitc.ac.in': { password: 'Caretaker@123', firstName: 'Ravi', lastName: 'Sharma', roles: ['CARETAKER'] },
  'faculty@nitc.ac.in': { password: 'Faculty@123', firstName: 'Dr. Priya', lastName: 'Nair', roles: ['DEPT_HEAD'] },
};

app.post(['/api/auth/login', '/api/v1/auth/login'], async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    // Check test users first (for development/bootstrap convenience)
    const testUser = TEST_USERS[email.toLowerCase()];
    if (testUser && password === testUser.password) {
      // Try to find the real user in DB to get their actual ID
      let dbUser = await pool.query(
        'SELECT userid, tenantid, hostelid FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1',
        [email]
      );

      // Auto-create test user in DB if they don't exist (avoids NIL UUID)
      if (dbUser.rows.length === 0) {
        const tenantResult = await pool.query('SELECT tenantid FROM tenants LIMIT 1');
        const tid = tenantResult.rows[0]?.tenantid;
        if (tid) {
          const hashedPw = await bcrypt.hash(testUser.password, 10);
          dbUser = await pool.query(
            `INSERT INTO users (tenantid, email, passwordhash, firstname, lastname, phone, isactive, createdat, updatedat)
             VALUES ($1, $2, $3, $4, $5, '', true, NOW(), NOW())
             RETURNING userid, tenantid, hostelid`,
            [tid, email.toLowerCase(), hashedPw, testUser.firstName, testUser.lastName]
          );
          // Assign role
          const roleName = testUser.roles[0]?.replace(/_/g, ' ');
          const roleResult = await pool.query('SELECT roleid FROM roles WHERE UPPER(REPLACE(rolename, \' \', \'_\')) = $1 LIMIT 1', [testUser.roles[0]]);
          if (roleResult.rows[0]) {
            await pool.query('INSERT INTO userroles (userid, roleid) VALUES ($1, $2) ON CONFLICT DO NOTHING', [dbUser.rows[0].userid, roleResult.rows[0].roleid]);
          }
          console.log(`Auto-created test user: ${email} with ID ${dbUser.rows[0].userid}`);
        }
      }

      const userId = dbUser.rows[0]?.userid || '00000000-0000-0000-0000-000000000000';
      const tenantId = dbUser.rows[0]?.tenantid || null;
      const hostelId = dbUser.rows[0]?.hostelid || null;

      const hostelResult = hostelId ? await pool.query('SELECT hostelname FROM hostels WHERE hostelid = $1', [hostelId]) : null;

      const jwtPayload = {
        sub: userId,
        email: email.toLowerCase(),
        roles: testUser.roles,
        tenant_id: tenantId,
        hostel_id: hostelId || undefined,
        org_code: 'nitc',
      };

      return res.json({
        success: true,
        data: {
          accessToken: signAccessToken(jwtPayload),
          refreshToken: signRefreshToken(jwtPayload),
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
          user: {
            id: userId,
            email: email.toLowerCase(),
            firstName: testUser.firstName,
            lastName: testUser.lastName,
            displayName: `${testUser.firstName} ${testUser.lastName}`,
            department: '',
            designation: '',
            hostelId,
            hostelName: hostelResult?.rows[0]?.hostelname || null,
            isActive: true,
            roles: testUser.roles,
          },
        },
      });
    }

    const userResult = await pool.query(
      `SELECT u.userid, u.email, u.firstname, u.lastname, u.phone,
              u.department, u.designation, u.isactive, u.hostelid,
              u.passwordhash, u.tenantid, u.profileimageurl,
              u.canlogin,
              h.hostelname,
              t.tenantcode
       FROM users u
       LEFT JOIN hostels h ON u.hostelid = h.hostelid
       LEFT JOIN tenants t ON u.tenantid = t.tenantid
       WHERE LOWER(u.email) = LOWER($1)`,
      [email]
    );

    if (userResult.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = userResult.rows[0];

    if (!user.isactive) {
      return res.status(401).json({ error: 'Account is inactive. Please contact administrator.' });
    }

    if (user.canlogin === false) {
      return res.status(401).json({ error: 'Account not enabled for login' });
    }

    // Password validation with legacy plaintext migration
    const storedHash = user.passwordhash || '';
    if (storedHash.startsWith('$2')) {
      // Proper bcrypt hash
      const valid = await bcrypt.compare(password, storedHash);
      if (!valid) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }
    } else if (storedHash === 'dev-mode-no-password' || storedHash === '') {
      // Dev-mode or empty password — accept any password and hash it
      const newHash = await bcrypt.hash(password, 10);
      await pool.query('UPDATE users SET passwordhash = $1 WHERE userid = $2', [newHash, user.userid]);
    } else {
      // Legacy plaintext password
      if (password !== storedHash) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }
      // Re-hash for future logins
      const newHash = await bcrypt.hash(password, 10);
      await pool.query('UPDATE users SET passwordhash = $1 WHERE userid = $2', [newHash, user.userid]);
    }

    const rolesResult = await pool.query(
      `SELECT r.rolecode
       FROM userroles ur
       JOIN roles r ON ur.roleid = r.roleid
       WHERE ur.userid = $1`,
      [user.userid]
    );

    const roles = rolesResult.rows.map(r => r.rolecode);
    const finalRoles = roles.length > 0 ? roles : ['STAFF'];

    const jwtPayload = {
      sub: user.userid,
      email: user.email,
      roles: finalRoles,
      tenant_id: user.tenantid,
      hostel_id: user.hostelid || undefined,
      org_code: (user.tenantcode || 'nitc').toLowerCase(),
    };

    const accessToken = signAccessToken(jwtPayload);
    const refreshToken = signRefreshToken(jwtPayload);

    const userData = {
      id: user.userid,
      email: user.email,
      firstName: user.firstname,
      lastName: user.lastname,
      displayName: `${user.firstname || ''} ${user.lastname || ''}`.trim(),
      phone: user.phone,
      department: user.department,
      designation: user.designation,
      hostelId: user.hostelid,
      hostelName: user.hostelname,
      isActive: user.isactive,
      profileImage: user.profileimageurl || null,
      roles: finalRoles,
    };

    res.json({
      success: true,
      data: {
        accessToken,
        refreshToken,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        user: userData,
      },
    });
  } catch (error) {
    console.error('Error during login:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

// =============================================================================
// AUTH ENDPOINTS (logout, refresh, change-password, profile, forgot/reset)
// =============================================================================

app.post('/api/auth/logout', (_req, res) => {
  res.json({ success: true, data: true });
});

app.post('/api/auth/refresh', async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(401).json({ success: false, message: 'No refresh token' });
    let decoded: any;
    try { decoded = verifyRefreshToken(refreshToken); } catch { return res.status(401).json({ success: false, message: 'Invalid or expired refresh token' }); }
    if (!decoded?.sub) return res.status(401).json({ success: false, message: 'Invalid token' });
    const user = await pool.query('SELECT userid, email, tenantid, hostelid FROM users WHERE userid = $1', [decoded.sub]);
    if (user.rows.length === 0) return res.status(401).json({ success: false, message: 'User not found' });
    const u = user.rows[0];
    const rolesResult = await pool.query(
      `SELECT r.rolecode FROM userroles ur JOIN roles r ON ur.roleid = r.roleid WHERE ur.userid = $1`, [u.userid]
    );
    const roles = rolesResult.rows.map((r: any) => r.rolecode);
    const payload = { sub: u.userid, email: u.email, roles: roles.length ? roles : ['STAFF'], tenant_id: u.tenantid, hostel_id: u.hostelid || undefined, org_code: 'nitc' };
    res.json({ success: true, data: { accessToken: signAccessToken(payload), refreshToken: signRefreshToken(payload), expiresAt: new Date(Date.now() + 24*60*60*1000).toISOString() } });
  } catch (error) { console.error('Token refresh error:', error); res.status(500).json({ success: false, message: 'Token refresh failed' }); }
});

app.post('/api/auth/change-password', async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ success: false, message: 'Not authenticated' });
    let decoded: any;
    try { decoded = verifyToken(authHeader.replace('Bearer ', '')); } catch { return res.status(401).json({ success: false, message: 'Invalid or expired token' }); }
    if (!decoded?.sub) return res.status(401).json({ success: false, message: 'Invalid token' });
    const userRes = await pool.query('SELECT userid, passwordhash FROM users WHERE userid = $1', [decoded.sub]);
    if (userRes.rows.length === 0) return res.status(404).json({ success: false, message: 'User not found' });
    const user = userRes.rows[0];
    const storedHash = user.passwordhash || '';
    if (storedHash.startsWith('$2')) {
      const valid = await bcrypt.compare(currentPassword, storedHash);
      if (!valid) return res.status(400).json({ success: false, message: 'Current password is incorrect' });
    }
    const newHash = await bcrypt.hash(newPassword, 10);
    await pool.query('UPDATE users SET passwordhash = $1, passwordchangedat = NOW() WHERE userid = $2', [newHash, decoded.sub]);
    res.json({ success: true, data: { message: 'Password changed successfully' } });
  } catch (error) { console.error('Change password error:', error); res.status(500).json({ success: false, message: 'Failed to change password' }); }
});

app.get('/api/auth/profile', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ success: false, message: 'Not authenticated' });
    let decoded: any;
    try { decoded = verifyToken(authHeader.replace('Bearer ', '')); } catch { return res.status(401).json({ success: false, message: 'Invalid or expired token' }); }
    if (!decoded?.sub) return res.status(401).json({ success: false, message: 'Invalid token' });
    const result = await pool.query(
      `SELECT u.userid, u.email, u.firstname, u.lastname, u.phone, u.department, u.designation,
              u.profileimageurl, u.hostelid, u.isactive, u.createdat, h.hostelname
       FROM users u LEFT JOIN hostels h ON u.hostelid = h.hostelid WHERE u.userid = $1`, [decoded.sub]
    );
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'User not found' });
    const u = result.rows[0];
    const rolesResult = await pool.query('SELECT r.rolecode FROM userroles ur JOIN roles r ON ur.roleid = r.roleid WHERE ur.userid = $1', [u.userid]);
    res.json({ success: true, data: {
      id: u.userid, email: u.email, firstName: u.firstname, lastName: u.lastname,
      displayName: `${u.firstname || ''} ${u.lastname || ''}`.trim(), phone: u.phone,
      department: u.department, designation: u.designation, profileImageUrl: u.profileimageurl,
      hostelId: u.hostelid, hostelName: u.hostelname, isActive: u.isactive, createdAt: u.createdat,
      roles: rolesResult.rows.map((r: any) => r.rolecode),
    }});
  } catch (error) { console.error('Get profile error:', error); res.status(500).json({ success: false, message: 'Failed to get profile' }); }
});

app.put('/api/auth/profile', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ success: false, message: 'Not authenticated' });
    let decoded: any;
    try { decoded = verifyToken(authHeader.replace('Bearer ', '')); } catch { return res.status(401).json({ success: false, message: 'Invalid or expired token' }); }
    if (!decoded?.sub) return res.status(401).json({ success: false, message: 'Invalid token' });
    const { firstName, lastName, phone, department, designation } = req.body;
    const sets: string[] = []; const params: any[] = []; let idx = 1;
    if (firstName !== undefined) { sets.push(`firstname = $${idx++}`); params.push(firstName); }
    if (lastName !== undefined) { sets.push(`lastname = $${idx++}`); params.push(lastName); }
    if (phone !== undefined) { sets.push(`phone = $${idx++}`); params.push(phone); }
    if (department !== undefined) { sets.push(`department = $${idx++}`); params.push(department); }
    if (designation !== undefined) { sets.push(`designation = $${idx++}`); params.push(designation); }
    if (sets.length === 0) return res.status(400).json({ success: false, message: 'No fields to update' });
    sets.push(`updatedat = NOW()`); params.push(decoded.sub);
    await pool.query(`UPDATE users SET ${sets.join(', ')} WHERE userid = $${idx}`, params);
    // Return updated profile
    const result = await pool.query(
      `SELECT u.userid, u.email, u.firstname, u.lastname, u.phone, u.department, u.designation, u.profileimageurl, u.hostelid, u.isactive, h.hostelname
       FROM users u LEFT JOIN hostels h ON u.hostelid = h.hostelid WHERE u.userid = $1`, [decoded.sub]
    );
    const u = result.rows[0];
    res.json({ success: true, data: {
      id: u.userid, email: u.email, firstName: u.firstname, lastName: u.lastname,
      displayName: `${u.firstname || ''} ${u.lastname || ''}`.trim(), phone: u.phone,
      department: u.department, designation: u.designation, profileImageUrl: u.profileimageurl,
      hostelId: u.hostelid, hostelName: u.hostelname, isActive: u.isactive,
    }});
  } catch (error) { console.error('Update profile error:', error); res.status(500).json({ success: false, message: 'Failed to update profile' }); }
});

app.post('/api/auth/forgot-password', async (req, res) => {
  // Stub: In production, sends a reset email. For now, just acknowledge.
  res.json({ success: true, data: { message: 'If the email exists, a reset link has been sent.' } });
});

app.post('/api/auth/reset-password', async (req, res) => {
  try {
    const { token, password } = req.body;
    if (!token || !password) return res.status(400).json({ success: false, message: 'Token and password are required' });
    // Stub: token validation would happen here. For now, return success.
    res.json({ success: true, data: { message: 'Password has been reset.' } });
  } catch (error) { res.status(500).json({ success: false, message: 'Failed to reset password' }); }
});

// =============================================================================
// APPROVAL ENDPOINTS (approvals/pending, approve, reject, history)
// =============================================================================

app.get('/api/approvals/pending', async (req, res) => {
  try {
    const tenantId = await getTenantId(pool);
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 20;
    const offset = (page - 1) * pageSize;
    const countResult = await pool.query(
      `SELECT COUNT(*) as total FROM bookings WHERE tenantid = $1 AND status IN ('PendingApproval', 'Pending')`, [tenantId]
    );
    const total = parseInt(countResult.rows[0].total);
    const result = await pool.query(
      `SELECT b.*, u.firstname, u.lastname, u.email as useremail, h.hostelname, h.hostelid as _hostelid
       FROM bookings b
       LEFT JOIN users u ON b.bookedbyuserid = u.userid
       LEFT JOIN bookingrooms br ON br.bookingid = b.bookingid
       LEFT JOIN rooms rm ON rm.roomid = br.roomid
       LEFT JOIN hostels h ON h.hostelid = rm.hostelid
       WHERE b.tenantid = $1 AND b.status IN ('PendingApproval', 'Pending')
       ORDER BY b.createdat DESC LIMIT $2 OFFSET $3`, [tenantId, pageSize, offset]
    );
    res.json({ success: true, data: result.rows.map((b: any) => ({
      id: b.bookingid, bookingNumber: b.bookingnumber, status: b.status,
      checkInDate: b.checkindate, checkOutDate: b.checkoutdate, purpose: b.purpose,
      totalAmount: b.totalamount, hostelId: b._hostelid || null, hostelName: b.hostelname || null,
      bookedBy: b.firstname ? { id: b.bookedbyuserid, name: `${b.firstname} ${b.lastname}`.trim(), email: b.useremail } : null,
      createdAt: b.createdat,
    })), pagination: { totalItems: total, pageNumber: page, pageSize, totalPages: Math.ceil(total / pageSize) } });
  } catch (error) { console.error('Error fetching pending approvals:', error); res.status(500).json({ success: false, message: 'Failed to fetch pending approvals' }); }
});

app.post('/api/approvals/:bookingId/approve', async (req, res) => {
  try {
    const { bookingId } = req.params;
    const { comments } = req.body;
    const bookingCheck = await pool.query('SELECT bookingid, currentapprovallevel FROM bookings WHERE bookingid = $1', [bookingId]);
    if (bookingCheck.rows.length === 0) return res.status(404).json({ success: false, message: 'Booking not found' });
    await pool.query(`UPDATE bookings SET status = 'Confirmed', updatedat = NOW() WHERE bookingid = $1`, [bookingId]);
    if (comments) {
      // Find a levelid from approvallevels, or skip history insert if none
      const level = await pool.query('SELECT levelid FROM approvallevels LIMIT 1');
      if (level.rows.length > 0) {
        await pool.query(
          `INSERT INTO approvalhistory (approvalid, bookingid, levelid, levelorder, action, comments, actionat)
           VALUES (gen_random_uuid(), $1, $2, 1, 'Approved', $3, NOW())`, [bookingId, level.rows[0].levelid, comments]
        );
      }
    }
    const booking = await pool.query('SELECT * FROM bookings WHERE bookingid = $1', [bookingId]);
    res.json({ success: true, data: booking.rows[0] ? { id: booking.rows[0].bookingid, status: 'Confirmed' } : null });
  } catch (error) { console.error('Error approving booking:', error); res.status(500).json({ success: false, message: 'Failed to approve booking' }); }
});

app.post('/api/approvals/:bookingId/reject', async (req, res) => {
  try {
    const { bookingId } = req.params;
    const { reason } = req.body;
    const bookingCheck = await pool.query('SELECT bookingid FROM bookings WHERE bookingid = $1', [bookingId]);
    if (bookingCheck.rows.length === 0) return res.status(404).json({ success: false, message: 'Booking not found' });
    await pool.query(`UPDATE bookings SET status = 'Rejected', updatedat = NOW() WHERE bookingid = $1`, [bookingId]);
    if (reason) {
      const level = await pool.query('SELECT levelid FROM approvallevels LIMIT 1');
      if (level.rows.length > 0) {
        await pool.query(
          `INSERT INTO approvalhistory (approvalid, bookingid, levelid, levelorder, action, comments, actionat)
           VALUES (gen_random_uuid(), $1, $2, 1, 'Rejected', $3, NOW())`, [bookingId, level.rows[0].levelid, reason]
        );
      }
    }
    // InApp notification to booking creator about rejection
    try {
      const tenantId = await getTenantId(pool);
      const bookingInfo = await pool.query('SELECT bookedbyuserid, bookingnumber, guestid FROM bookings WHERE bookingid = $1', [bookingId]);
      const bk = bookingInfo.rows[0];
      if (bk?.bookedbyuserid) {
        const subject = `Booking ${bk.bookingnumber || ''} Rejected`;
        const body = `Your booking ${bk.bookingnumber || ''} has been rejected.${reason ? ` Reason: ${reason}` : ''}`;
        await insertInAppNotification(pool, tenantId, bk.bookedbyuserid, subject, body, bookingId);
      }

      // Email to guest
      if (bk?.guestid) {
        const guestResult = await pool.query('SELECT email, firstname, lastname FROM guests WHERE guestid = $1', [bk.guestid]);
        const guest = guestResult.rows[0];
        if (guest?.email) {
          const guestName = `${guest.firstname || ''} ${guest.lastname || ''}`.trim();
          const emailSubject = `Booking ${bk.bookingnumber || ''} - Rejected`;
          const emailBody = `Dear ${guestName || 'Guest'},\n\nYour booking ${bk.bookingnumber || ''} has been rejected.${reason ? `\n\nReason: ${reason}` : ''}\n\nPlease contact us if you have any questions.`;
          await insertEmailNotification(pool, tenantId, null, guest.email, emailSubject, emailBody, null, bookingId);
        }
      }
      // TODO(normal-message): Send normal message to booking creator about rejection via approvals
    } catch (notifErr) {
      console.error('Non-fatal: failed to send rejection notifications', notifErr);
    }

    res.json({ success: true, data: { id: bookingId, status: 'Rejected' } });
  } catch (error) { console.error('Error rejecting booking:', error); res.status(500).json({ success: false, message: 'Failed to reject booking' }); }
});

app.get('/api/approvals/history/:bookingId', async (req, res) => {
  try {
    const { bookingId } = req.params;
    const result = await pool.query(
      `SELECT ah.*, u.firstname, u.lastname, u.email
       FROM approvalhistory ah
       LEFT JOIN users u ON ah.approveruserid = u.userid
       WHERE ah.bookingid = $1 ORDER BY ah.actionat ASC`, [bookingId]
    );
    res.json({ success: true, data: result.rows.map((h: any) => ({
      id: h.approvalid, bookingId: h.bookingid, action: h.action, comments: h.comments,
      actionBy: h.firstname ? { id: h.approveruserid, name: `${h.firstname} ${h.lastname}`.trim(), email: h.email } : null,
      createdAt: h.actionat,
    })) });
  } catch (error) { console.error('Error fetching approval history:', error); res.status(500).json({ success: false, message: 'Failed to fetch approval history' }); }
});

// Full booking timeline: approval actions + notifications + level config
app.get('/api/approvals/timeline/:bookingId', async (req, res) => {
  try {
    const { bookingId } = req.params;

    // Fetch approval history
    const approvals = await pool.query(
      `SELECT ah.approvalid, ah.levelorder, ah.action, ah.comments, ah.actionat,
              COALESCE(al.levelname, 'Level ' || ah.levelorder) as levelname,
              CONCAT(u.firstname, ' ', u.lastname) as approvername, u.email as approveremail
       FROM approvalhistory ah
       LEFT JOIN users u ON ah.approveruserid = u.userid
       LEFT JOIN approvallevels al ON ah.levelid = al.levelid
       WHERE ah.bookingid = $1
       ORDER BY ah.levelorder ASC, ah.actionat ASC`, [bookingId]
    );

    // Fetch notifications for this booking
    const notifications = await pool.query(
      `SELECT n.notificationid, n.channel, n.subject, n.status, n.sentat, n.deliveredat,
              n.readat, n.failurereason, n.createdat, n.recipientemail,
              CONCAT(u.firstname, ' ', u.lastname) as recipientname,
              r.rolename as recipientrole
       FROM notifications n
       LEFT JOIN users u ON n.recipientuserid = u.userid
       LEFT JOIN userroles ur ON u.userid = ur.userid
       LEFT JOIN roles r ON ur.roleid = r.roleid
       WHERE n.referenceid = $1
       ORDER BY n.createdat ASC`, [bookingId]
    );

    // Fetch approval levels config
    const levels = await pool.query(
      `SELECT DISTINCT ON (al.levelorder) al.levelorder, al.levelname, al.isrequired,
              r.rolename as approverrolename
       FROM approvallevels al
       LEFT JOIN roles r ON al.approverroleid = r.roleid
       WHERE al.approverroleid IS NOT NULL
       ORDER BY al.levelorder, al.createdat ASC`
    );

    // Fetch booking current state
    const booking = await pool.query(
      'SELECT currentapprovallevel, status FROM bookings WHERE bookingid = $1', [bookingId]
    );

    const currentLevel = booking.rows[0]?.currentapprovallevel || 1;
    const bookingStatus = booking.rows[0]?.status || 'Pending';

    // Build level status map
    const approvalsByLevel: Record<number, any> = {};
    for (const a of approvals.rows) {
      approvalsByLevel[a.levelorder] = a;
    }

    const levelStatuses = levels.rows.map((l: any) => {
      const approval = approvalsByLevel[l.levelorder];
      let status = 'pending';
      if (approval) {
        status = approval.action.toLowerCase(); // 'approved' or 'rejected'
      } else if (l.levelorder === currentLevel && (bookingStatus === 'Pending' || bookingStatus === 'PendingApproval')) {
        status = 'awaiting';
      } else if (l.levelorder < currentLevel) {
        status = 'approved';
      }

      return {
        level: l.levelorder,
        name: l.levelname,
        requiredRole: l.approverrolename,
        isRequired: l.isrequired,
        status,
        approval: approval ? {
          action: approval.action,
          approverName: approval.approvername,
          approverEmail: approval.approveremail,
          comments: approval.comments,
          actionAt: approval.actionat,
        } : null,
      };
    });

    res.json({
      success: true,
      data: {
        currentLevel,
        bookingStatus,
        levels: levelStatuses,
        notifications: notifications.rows.map((n: any) => ({
          id: n.notificationid,
          channel: n.channel,
          subject: n.subject,
          status: n.status,
          recipientName: n.recipientname?.trim() || n.recipientemail,
          recipientEmail: n.recipientemail,
          recipientRole: n.recipientrole,
          sentAt: n.sentat,
          deliveredAt: n.deliveredat,
          readAt: n.readat,
          failureReason: n.failurereason,
          createdAt: n.createdat,
        })),
      },
    });
  } catch (error) {
    console.error('Error fetching approval timeline:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch timeline' });
  }
});

// =============================================================================
// HOSTEL SUB-RESOURCES (floors, notices, statistics, create hostel)
// =============================================================================

app.post('/api/hostels', requireRole(...HOSTEL_MGMT), async (req, res) => {
  try {
    const tenantId = await getTenantId(pool);
    const { code, name, type, campus, description, address, imageUrl, wardenId, caretakerId, convenerId, contactPhone, contactEmail } = req.body;
    const existing = await pool.query('SELECT hostelid FROM hostels WHERE hostelcode = $1', [code]);
    if (existing.rows.length > 0) return res.status(400).json({ success: false, message: 'Hostel with this code already exists' });
    const result = await pool.query(
      `INSERT INTO hostels (hostelid, tenantid, hostelcode, hostelname, hosteltype, campus, description, address, imageurl, wardenid, caretakerid, convener_id, contactphone, contactemail, isactive, createdat)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, true, NOW())
       RETURNING *`,
      [tenantId, code, name, type || 'Boys', campus, description, address, imageUrl, wardenId, caretakerId, convenerId, contactPhone, contactEmail]
    );
    const h = result.rows[0];
    logAudit(req, 'CREATE', 'Hostel', h.hostelid, `Created hostel ${name} (${code})`);
    res.status(201).json({ success: true, data: { id: h.hostelid, code: h.hostelcode, name: h.hostelname, type: h.hosteltype } });
  } catch (error) { console.error('Error creating hostel:', error); res.status(500).json({ success: false, message: 'Failed to create hostel' }); }
});

app.put('/api/hostels/:id', requireRole(...HOSTEL_MGMT), async (req, res) => {
  try {
    const { id } = req.params;
    const { name, code, type, campus, description, address, imageUrl, wardenId, caretakerId, convenerId, contactPhone, contactEmail, isActive, isFeatured, latitude, longitude } = req.body;

    const hostel = await pool.query('SELECT * FROM hostels WHERE hostelid = $1', [id]);
    if (hostel.rows.length === 0) return res.status(404).json({ success: false, message: 'Hostel not found' });

    const sets: string[] = [];
    const params: any[] = [];
    let idx = 1;

    const addField = (col: string, val: any) => {
      if (val !== undefined) { sets.push(`${col} = $${idx++}`); params.push(val); }
    };

    addField('hostelname', name);
    addField('hostelcode', code);
    addField('hosteltype', type);
    addField('campus', campus);
    addField('description', description);
    addField('address', address);
    if (imageUrl !== undefined) { sets.push(`imageurl = $${idx++}`); params.push(imageUrl); }
    addField('wardenid', wardenId);
    addField('caretakerid', caretakerId);
    addField('convener_id', convenerId);
    addField('contactphone', contactPhone);
    addField('contactemail', contactEmail);
    addField('isactive', isActive);
    addField('isfeatured', isFeatured);
    addField('latitude', latitude);
    addField('longitude', longitude);

    if (sets.length === 0) return res.json({ success: true, data: hostel.rows[0] });

    sets.push(`updatedat = NOW()`);
    params.push(id);

    const result = await pool.query(
      `UPDATE hostels SET ${sets.join(', ')} WHERE hostelid = $${idx} RETURNING *`, params
    );
    const h = result.rows[0];
    logAudit(req, 'UPDATE', 'Hostel', id, `Updated hostel ${h.hostelname}`);
    res.json({ success: true, data: { id: h.hostelid, code: h.hostelcode, name: h.hostelname, type: h.hosteltype, description: h.description, address: h.address, imageUrl: h.imageurl, contactPhone: h.contactphone, contactEmail: h.contactemail, isActive: h.isactive, isFeatured: h.isfeatured || false } });
  } catch (error) { console.error('Error updating hostel:', error); res.status(500).json({ success: false, message: 'Failed to update hostel' }); }
});

app.delete('/api/hostels/:id', requireRole(...HOSTEL_MGMT), async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const hostel = await client.query('SELECT hostelid, hostelname, hostelcode FROM hostels WHERE hostelid = $1', [id]);
    if (hostel.rows.length === 0) { client.release(); return res.status(404).json({ success: false, message: 'Hostel not found' }); }

    await client.query('BEGIN');

    // Find rooms to cascade through bookings
    const rooms = await client.query('SELECT roomid FROM rooms WHERE hostelid = $1', [id]);
    const roomIds = rooms.rows.map((r: any) => r.roomid);

    if (roomIds.length > 0) {
      // Find bookings linked via these rooms
      const br = await client.query('SELECT DISTINCT bookingid FROM bookingrooms WHERE roomid = ANY($1)', [roomIds]);
      const bookingIds = br.rows.map((r: any) => r.bookingid);

      if (bookingIds.length > 0) {
        await client.query('DELETE FROM approvalhistory WHERE bookingid = ANY($1)', [bookingIds]);
        await client.query('DELETE FROM notifications WHERE referenceid = ANY($1)', [bookingIds]);
        await client.query('DELETE FROM bookingrooms WHERE roomid = ANY($1)', [roomIds]);
        // Delete orphaned bookings (no remaining room assignments)
        for (const bkId of bookingIds) {
          const remaining = await client.query('SELECT count(*) as cnt FROM bookingrooms WHERE bookingid = $1', [bkId]);
          if (parseInt(remaining.rows[0].cnt) === 0) {
            await client.query('DELETE FROM bookings WHERE bookingid = $1', [bkId]);
          }
        }
      }

      await client.query('DELETE FROM rooms WHERE hostelid = $1', [id]);
    }

    await client.query('DELETE FROM hostelfloors WHERE hostelid = $1', [id]);
    await client.query('DELETE FROM buildings WHERE hostelid = $1', [id]);
    await client.query('DELETE FROM hostelwardens WHERE hostelid = $1', [id]);
    await client.query('DELETE FROM hostels WHERE hostelid = $1', [id]);

    await client.query('COMMIT');
    client.release();

    console.log(`Deleted hostel: ${hostel.rows[0].hostelname} (${hostel.rows[0].hostelcode})`);
    logAudit(req, 'DELETE', 'Hostel', id, `Deleted hostel ${hostel.rows[0].hostelname} (${hostel.rows[0].hostelcode})`);
    res.json({ success: true, message: `Hostel "${hostel.rows[0].hostelname}" deleted` });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    client.release();
    console.error('Error deleting hostel:', error);
    res.status(500).json({ success: false, message: 'Failed to delete hostel' });
  }
});

app.get('/api/hostels/:id/floors', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, hostelid, buildingid, floornumber, floorname, displayorder, isactive
       FROM hostelfloors WHERE hostelid = $1 AND isactive = true
       ORDER BY displayorder, floornumber`, [req.params.id]
    );
    res.json({ success: true, data: result.rows.map((f: any) => ({
      id: f.id, hostelId: f.hostelid, buildingId: f.buildingid,
      floorNumber: f.floornumber, floorName: f.floorname,
      displayOrder: f.displayorder, isActive: f.isactive,
    })) });
  } catch (error) { console.error('Error fetching floors:', error); res.status(500).json({ success: false, message: 'Failed to fetch floors' }); }
});

app.post('/api/hostels/:id/floors', requireRole(...HOSTEL_MGMT), async (req, res) => {
  try {
    const hostelId = req.params.id;
    const tenantId = await getTenantId(pool);
    const { floors } = req.body;
    if (!floors || !Array.isArray(floors)) return res.status(400).json({ success: false, message: 'floors array required' });

    // Get existing floors
    const existing = await pool.query('SELECT id FROM hostelfloors WHERE hostelid = $1', [hostelId]);
    const existingIds = new Set(existing.rows.map((r: any) => r.id));
    const incomingIds = new Set(floors.filter((f: any) => f.id).map((f: any) => f.id));

    // Delete floors not in incoming
    for (const row of existing.rows) {
      if (!incomingIds.has(row.id)) {
        await pool.query('DELETE FROM hostelfloors WHERE id = $1', [row.id]);
      }
    }

    // If no buildingid provided, use hostel's first building
    let defaultBuildingId: string | null = null;
    if (floors.length > 0 && !floors[0].buildingId) {
      const bRes = await pool.query('SELECT buildingid FROM buildings WHERE hostelid = $1 AND isactive = true ORDER BY displayorder LIMIT 1', [hostelId]);
      if (bRes.rows.length > 0) defaultBuildingId = bRes.rows[0].buildingid;
    }

    // Upsert floors
    for (let i = 0; i < floors.length; i++) {
      const f = floors[i];
      const bid = f.buildingId || defaultBuildingId;
      if (f.id && existingIds.has(f.id)) {
        await pool.query('UPDATE hostelfloors SET floornumber = $1, floorname = $2, displayorder = $3, buildingid = COALESCE($4, buildingid), updatedat = NOW() WHERE id = $5',
          [f.floorNumber, f.floorName, i, bid, f.id]);
      } else {
        await pool.query(
          `INSERT INTO hostelfloors (id, tenantid, hostelid, buildingid, floornumber, floorname, displayorder, isactive, createdat)
           VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, true, NOW())`,
          [tenantId, hostelId, bid, f.floorNumber, f.floorName, i]);
      }
    }

    // Return saved floors
    const result = await pool.query(
      `SELECT id, hostelid, buildingid, floornumber, floorname, displayorder, isactive
       FROM hostelfloors WHERE hostelid = $1 AND isactive = true ORDER BY displayorder`, [hostelId]
    );
    res.json({ success: true, data: result.rows.map((f: any) => ({
      id: f.id, hostelId: f.hostelid, buildingId: f.buildingid,
      floorNumber: f.floornumber, floorName: f.floorname,
      displayOrder: f.displayorder, isActive: f.isactive,
    })) });
  } catch (error) { console.error('Error saving floors:', error); res.status(500).json({ success: false, message: 'Failed to save floors' }); }
});

// =============================================================================
// BUILDINGS ENDPOINTS
// =============================================================================

// GET /api/hostels/:id/buildings — List buildings with floor counts
app.get('/api/hostels/:id/buildings', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT b.*,
        (SELECT COUNT(*) FROM hostelfloors f WHERE f.buildingid = b.buildingid AND f.isactive = true) AS floorcount,
        COALESCE((SELECT COUNT(*) FROM rooms r WHERE r.buildingid = b.buildingid AND r.isactive = true), 0) AS totalrooms,
        COALESCE((SELECT SUM(r.bedcount) FROM rooms r WHERE r.buildingid = b.buildingid AND r.isactive = true), 0) AS totalbeds
      FROM buildings b
      WHERE b.hostelid = $1 AND b.isactive = true
      ORDER BY b.displayorder, b.buildingname
    `, [req.params.id]);
    res.json({ success: true, data: result.rows.map((b: any) => ({
      id: b.buildingid, hostelId: b.hostelid, buildingName: b.buildingname,
      buildingCode: b.buildingcode, description: b.description,
      buildingType: b.buildingtype, yearEstablished: b.yearestablished,
      totalRooms: Number(b.totalrooms) || 0, totalBeds: Number(b.totalbeds) || 0,
      floorCount: parseInt(b.floorcount) || 0, displayOrder: b.displayorder,
      isActive: b.isactive,
    })) });
  } catch (error) { console.error('Error fetching buildings:', error); res.status(500).json({ success: false, message: 'Failed to fetch buildings' }); }
});

// GET /api/hostels/:id/buildings-with-floors — Buildings + nested floors
app.get('/api/hostels/:id/buildings-with-floors', async (req, res) => {
  try {
    const buildingsResult = await pool.query(`
      SELECT b.*,
        COALESCE((SELECT COUNT(*) FROM rooms r WHERE r.buildingid = b.buildingid AND r.isactive = true), 0) AS totalrooms,
        COALESCE((SELECT SUM(r.bedcount) FROM rooms r WHERE r.buildingid = b.buildingid AND r.isactive = true), 0) AS totalbeds
      FROM buildings b
      WHERE b.hostelid = $1 AND b.isactive = true
      ORDER BY b.displayorder, b.buildingname
    `, [req.params.id]);

    const floorsResult = await pool.query(`
      SELECT f.*,
        COALESCE((SELECT COUNT(*) FROM rooms r WHERE r.buildingid = f.buildingid AND r.floornumber = f.floornumber AND r.isactive = true), 0) AS actual_roomcount,
        COALESCE((SELECT SUM(r.bedcount) FROM rooms r WHERE r.buildingid = f.buildingid AND r.floornumber = f.floornumber AND r.isactive = true), 0) AS actual_bedcount
      FROM hostelfloors f
      JOIN buildings b ON f.buildingid = b.buildingid
      WHERE f.hostelid = $1 AND f.isactive = true
      ORDER BY f.displayorder, f.floornumber
    `, [req.params.id]);

    const floorsByBuilding: Record<string, any[]> = {};
    for (const f of floorsResult.rows) {
      const bid = f.buildingid;
      if (!floorsByBuilding[bid]) floorsByBuilding[bid] = [];
      floorsByBuilding[bid].push({
        id: f.id, buildingId: f.buildingid, floorNumber: f.floornumber,
        floorName: f.floorname, roomCount: Number(f.actual_roomcount) || 0, bedCount: Number(f.actual_bedcount) || 0,
        displayOrder: f.displayorder, isActive: f.isactive,
      });
    }

    res.json({ success: true, data: buildingsResult.rows.map((b: any) => ({
      id: b.buildingid, hostelId: b.hostelid, buildingName: b.buildingname,
      buildingCode: b.buildingcode, description: b.description,
      buildingType: b.buildingtype, yearEstablished: b.yearestablished,
      totalRooms: b.totalrooms || 0, totalBeds: b.totalbeds || 0,
      roomTypeInfo: b.roomtypeinfo || '',
      floorCount: (floorsByBuilding[b.buildingid] || []).length,
      displayOrder: b.displayorder, isActive: b.isactive,
      floors: floorsByBuilding[b.buildingid] || [],
    })) });
  } catch (error) { console.error('Error fetching buildings with floors:', error); res.status(500).json({ success: false, message: 'Failed to fetch buildings with floors' }); }
});

// POST /api/hostels/:id/buildings-and-floors — Bulk save buildings + floors
app.post('/api/hostels/:id/buildings-and-floors', requireRole(...HOSTEL_MGMT), async (req, res) => {
  try {
    const hostelId = req.params.id;
    const tenantId = await getTenantId(pool);
    const { buildings } = req.body;
    if (!buildings || !Array.isArray(buildings)) return res.status(400).json({ success: false, message: 'buildings array required' });

    // Get existing buildings for hostel
    const existing = await pool.query('SELECT buildingid FROM buildings WHERE hostelid = $1', [hostelId]);
    const existingIds = new Set(existing.rows.map((r: any) => r.buildingid));
    const incomingIds = new Set(buildings.filter((b: any) => b.id).map((b: any) => b.id));

    // Delete buildings NOT in incoming array (CASCADE deletes their floors)
    for (const row of existing.rows) {
      if (!incomingIds.has(row.buildingid)) {
        // Delete associated floors first
        await pool.query('DELETE FROM hostelfloors WHERE buildingid = $1', [row.buildingid]);
        await pool.query('DELETE FROM buildings WHERE buildingid = $1', [row.buildingid]);
      }
    }

    // Upsert buildings and their floors
    for (let bi = 0; bi < buildings.length; bi++) {
      const b = buildings[bi];
      let buildingId: string;

      if (b.id && existingIds.has(b.id)) {
        // Update existing building
        await pool.query(
          `UPDATE buildings SET buildingname = $1, buildingcode = $2, description = $3,
           buildingtype = $4, yearestablished = $5, displayorder = $6, updatedat = NOW()
           WHERE buildingid = $7`,
          [b.buildingName, b.buildingCode, b.description || null,
           b.buildingType || 'RCC Concrete', b.yearEstablished || null, bi, b.id]
        );
        buildingId = b.id;
      } else {
        // Insert new building
        const result = await pool.query(
          `INSERT INTO buildings (buildingid, tenantid, hostelid, buildingname, buildingcode, description, buildingtype, yearestablished, displayorder, isactive, createdat)
           VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, true, NOW()) RETURNING buildingid`,
          [tenantId, hostelId, b.buildingName, b.buildingCode, b.description || null,
           b.buildingType || 'RCC Concrete', b.yearEstablished || null, bi]
        );
        buildingId = result.rows[0].buildingid;
      }

      // Handle floors for this building
      const floors = b.floors || [];
      const existingFloors = await pool.query('SELECT id FROM hostelfloors WHERE buildingid = $1', [buildingId]);
      const existingFloorIds = new Set(existingFloors.rows.map((r: any) => r.id));
      const incomingFloorIds = new Set(floors.filter((f: any) => f.id).map((f: any) => f.id));

      // Delete floors not in incoming
      for (const row of existingFloors.rows) {
        if (!incomingFloorIds.has(row.id)) {
          await pool.query('DELETE FROM hostelfloors WHERE id = $1', [row.id]);
        }
      }

      // Upsert floors
      for (let fi = 0; fi < floors.length; fi++) {
        const f = floors[fi];
        if (f.id && existingFloorIds.has(f.id)) {
          await pool.query(
            'UPDATE hostelfloors SET floornumber = $1, floorname = $2, roomcount = $3, bedcount = $4, displayorder = $5, buildingid = $6, updatedat = NOW() WHERE id = $7',
            [f.floorNumber, f.floorName, f.roomCount || 0, f.bedCount || 0, fi, buildingId, f.id]
          );
        } else {
          await pool.query(
            `INSERT INTO hostelfloors (id, tenantid, hostelid, buildingid, floornumber, floorname, roomcount, bedcount, displayorder, isactive, createdat)
             VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, true, NOW())`,
            [tenantId, hostelId, buildingId, f.floorNumber, f.floorName, f.roomCount || 0, f.bedCount || 0, fi]
          );
        }
      }
    }

    // Return saved state — count from rooms table for accuracy
    const buildingsResult = await pool.query(`
      SELECT b.*,
        COALESCE((SELECT COUNT(*) FROM rooms r WHERE r.buildingid = b.buildingid AND r.isactive = true), 0) AS totalrooms,
        COALESCE((SELECT SUM(r.bedcount) FROM rooms r WHERE r.buildingid = b.buildingid AND r.isactive = true), 0) AS totalbeds
      FROM buildings b
      WHERE b.hostelid = $1 AND b.isactive = true
      ORDER BY b.displayorder
    `, [hostelId]);
    const floorsResult = await pool.query(`
      SELECT f.*,
        COALESCE((SELECT COUNT(*) FROM rooms r WHERE r.buildingid = f.buildingid AND r.floornumber = f.floornumber AND r.isactive = true), 0) AS actual_roomcount,
        COALESCE((SELECT SUM(r.bedcount) FROM rooms r WHERE r.buildingid = f.buildingid AND r.floornumber = f.floornumber AND r.isactive = true), 0) AS actual_bedcount
      FROM hostelfloors f WHERE f.hostelid = $1 AND f.isactive = true ORDER BY f.displayorder, f.floornumber
    `, [hostelId]);
    const floorsByBuilding: Record<string, any[]> = {};
    for (const f of floorsResult.rows) {
      const bid = f.buildingid;
      if (!floorsByBuilding[bid]) floorsByBuilding[bid] = [];
      floorsByBuilding[bid].push({
        id: f.id, buildingId: f.buildingid, floorNumber: f.floornumber,
        floorName: f.floorname, roomCount: Number(f.actual_roomcount) || 0, bedCount: Number(f.actual_bedcount) || 0,
        displayOrder: f.displayorder, isActive: f.isactive,
      });
    }
    res.json({ success: true, data: buildingsResult.rows.map((b: any) => ({
      id: b.buildingid, hostelId: b.hostelid, buildingName: b.buildingname,
      buildingCode: b.buildingcode, description: b.description,
      buildingType: b.buildingtype, yearEstablished: b.yearestablished,
      totalRooms: Number(b.totalrooms) || 0, totalBeds: Number(b.totalbeds) || 0,
      floorCount: (floorsByBuilding[b.buildingid] || []).length,
      displayOrder: b.displayorder, isActive: b.isactive,
      floors: floorsByBuilding[b.buildingid] || [],
    })) });
  } catch (error) { console.error('Error saving buildings and floors:', error); res.status(500).json({ success: false, message: 'Failed to save buildings and floors' }); }
});

// DELETE /api/hostels/:hostelId/buildings/:buildingId — Soft delete
app.delete('/api/hostels/:hostelId/buildings/:buildingId', requireRole(...HOSTEL_MGMT), async (req, res) => {
  try {
    const { hostelId, buildingId } = req.params;
    // Check if this would leave 0 active buildings
    const countResult = await pool.query(
      'SELECT COUNT(*) AS cnt FROM buildings WHERE hostelid = $1 AND isactive = true AND buildingid != $2',
      [hostelId, buildingId]
    );
    if (parseInt(countResult.rows[0].cnt) === 0) {
      return res.status(400).json({ success: false, message: 'Cannot delete the last building of a hostel' });
    }
    await pool.query('UPDATE buildings SET isactive = false, updatedat = NOW() WHERE buildingid = $1', [buildingId]);
    res.json({ success: true });
  } catch (error) { console.error('Error deleting building:', error); res.status(500).json({ success: false, message: 'Failed to delete building' }); }
});

app.get('/api/hostels/:id/notices', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, hostelid, title, content, type, ispinned, publishdate, expirydate, imageurl, createdat
       FROM hostelnotices WHERE hostelid = $1 AND isactive = true
       ORDER BY ispinned DESC, publishdate DESC`, [req.params.id]
    );
    res.json({ success: true, data: result.rows.map((n: any) => ({
      id: n.id, hostelId: n.hostelid, title: n.title, content: n.content, type: n.type,
      isPinned: n.ispinned, publishDate: n.publishdate, expiryDate: n.expirydate,
      imageUrl: n.imageurl, createdAt: n.createdat,
    })) });
  } catch (error) { console.error('Error fetching notices:', error); res.status(500).json({ success: false, message: 'Failed to fetch notices' }); }
});

app.post('/api/hostels/:id/notices', requireRole(...HOSTEL_MGMT), async (req, res) => {
  try {
    const hostelId = req.params.id;
    const tenantId = await getTenantId(pool);
    const { title, content, type, isPinned, publishDate, expiryDate, imageUrl } = req.body;
    const result = await pool.query(
      `INSERT INTO hostelnotices (id, tenantid, hostelid, title, content, type, ispinned, publishdate, expirydate, imageurl, isactive, createdat)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, $9, true, NOW()) RETURNING *`,
      [tenantId, hostelId, title, content || '', type || 'General', isPinned || false, publishDate || new Date().toISOString(), expiryDate || null, imageUrl || null]
    );
    const n = result.rows[0];
    res.status(201).json({ success: true, data: {
      id: n.id, hostelId: n.hostelid, title: n.title, content: n.content, type: n.type,
      isPinned: n.ispinned, publishDate: n.publishdate, expiryDate: n.expirydate,
      imageUrl: n.imageurl, createdAt: n.createdat,
    }});
  } catch (error) { console.error('Error creating notice:', error); res.status(500).json({ success: false, message: 'Failed to create notice' }); }
});

app.put('/api/hostels/:hostelId/notices/:noticeId', requireRole(...HOSTEL_MGMT), async (req, res) => {
  try {
    const { hostelId, noticeId } = req.params;
    const { title, content, type, isPinned, publishDate, expiryDate, imageUrl } = req.body;
    const sets: string[] = []; const params: any[] = []; let idx = 1;
    if (title !== undefined) { sets.push(`title = $${idx++}`); params.push(title); }
    if (content !== undefined) { sets.push(`content = $${idx++}`); params.push(content); }
    if (type !== undefined) { sets.push(`type = $${idx++}`); params.push(type); }
    if (isPinned !== undefined) { sets.push(`ispinned = $${idx++}`); params.push(isPinned); }
    if (publishDate !== undefined) { sets.push(`publishdate = $${idx++}`); params.push(publishDate); }
    if (expiryDate !== undefined) { sets.push(`expirydate = $${idx++}`); params.push(expiryDate || null); }
    if (imageUrl !== undefined) { sets.push(`imageurl = $${idx++}`); params.push(imageUrl || null); }
    if (sets.length === 0) return res.status(400).json({ success: false, message: 'No fields to update' });
    sets.push(`updatedat = NOW()`);
    params.push(noticeId, hostelId);
    const result = await pool.query(
      `UPDATE hostelnotices SET ${sets.join(', ')} WHERE id = $${idx} AND hostelid = $${idx + 1} RETURNING *`, params
    );
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Notice not found' });
    const n = result.rows[0];
    res.json({ success: true, data: {
      id: n.id, hostelId: n.hostelid, title: n.title, content: n.content, type: n.type,
      isPinned: n.ispinned, publishDate: n.publishdate, expiryDate: n.expirydate,
      imageUrl: n.imageurl, createdAt: n.createdat,
    }});
  } catch (error) { console.error('Error updating notice:', error); res.status(500).json({ success: false, message: 'Failed to update notice' }); }
});

app.delete('/api/hostels/:hostelId/notices/:noticeId', requireRole(...HOSTEL_MGMT), async (req, res) => {
  try {
    const { hostelId, noticeId } = req.params;
    const result = await pool.query('DELETE FROM hostelnotices WHERE id = $1 AND hostelid = $2 RETURNING id', [noticeId, hostelId]);
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Notice not found' });
    res.json({ success: true, data: 'Notice deleted' });
  } catch (error) { console.error('Error deleting notice:', error); res.status(500).json({ success: false, message: 'Failed to delete notice' }); }
});

// ─── Hostel Policies CRUD ───

app.get('/api/hostels/:id/policies', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, hostelid, title, content, type, isactive, effectivedate, expirydate, createdat
       FROM hostelpolicies WHERE hostelid = $1 AND isactive = true
       ORDER BY type, effectivedate DESC`, [req.params.id]
    );
    res.json({ success: true, data: result.rows.map((p: any) => ({
      id: p.id, hostelId: p.hostelid, title: p.title, content: p.content, type: p.type,
      isActive: p.isactive, effectiveDate: p.effectivedate, expiryDate: p.expirydate, createdAt: p.createdat,
    })) });
  } catch (error) { console.error('Error fetching policies:', error); res.status(500).json({ success: false, message: 'Failed to fetch policies' }); }
});

app.post('/api/hostels/:id/policies', requireRole(...HOSTEL_MGMT), async (req, res) => {
  try {
    const hostelId = req.params.id;
    const tenantId = await getTenantId(pool);
    const { title, content, type, effectiveDate, expiryDate } = req.body;
    const result = await pool.query(
      `INSERT INTO hostelpolicies (id, tenantid, hostelid, title, content, type, isactive, effectivedate, expirydate, createdat)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, true, $6, $7, NOW()) RETURNING *`,
      [tenantId, hostelId, title || 'New Policy', content || '', type || 'General', effectiveDate || new Date().toISOString(), expiryDate || null]
    );
    const p = result.rows[0];
    res.status(201).json({ success: true, data: {
      id: p.id, hostelId: p.hostelid, title: p.title, content: p.content, type: p.type,
      isActive: p.isactive, effectiveDate: p.effectivedate, expiryDate: p.expirydate, createdAt: p.createdat,
    }});
  } catch (error) { console.error('Error creating policy:', error); res.status(500).json({ success: false, message: 'Failed to create policy' }); }
});

app.put('/api/hostels/:hostelId/policies/:policyId', requireRole(...HOSTEL_MGMT), async (req, res) => {
  try {
    const { hostelId, policyId } = req.params;
    const { title, content, type, effectiveDate, expiryDate } = req.body;
    const sets: string[] = []; const params: any[] = []; let idx = 1;
    if (title !== undefined) { sets.push(`title = $${idx++}`); params.push(title); }
    if (content !== undefined) { sets.push(`content = $${idx++}`); params.push(content); }
    if (type !== undefined) { sets.push(`type = $${idx++}`); params.push(type); }
    if (effectiveDate !== undefined) { sets.push(`effectivedate = $${idx++}`); params.push(effectiveDate); }
    if (expiryDate !== undefined) { sets.push(`expirydate = $${idx++}`); params.push(expiryDate || null); }
    if (sets.length === 0) return res.status(400).json({ success: false, message: 'No fields to update' });
    sets.push(`updatedat = NOW()`);
    params.push(policyId, hostelId);
    const result = await pool.query(
      `UPDATE hostelpolicies SET ${sets.join(', ')} WHERE id = $${idx} AND hostelid = $${idx + 1} RETURNING *`, params
    );
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Policy not found' });
    const p = result.rows[0];
    res.json({ success: true, data: {
      id: p.id, hostelId: p.hostelid, title: p.title, content: p.content, type: p.type,
      isActive: p.isactive, effectiveDate: p.effectivedate, expiryDate: p.expirydate, createdAt: p.createdat,
    }});
  } catch (error) { console.error('Error updating policy:', error); res.status(500).json({ success: false, message: 'Failed to update policy' }); }
});

app.delete('/api/hostels/:hostelId/policies/:policyId', requireRole(...HOSTEL_MGMT), async (req, res) => {
  try {
    const { hostelId, policyId } = req.params;
    const result = await pool.query('DELETE FROM hostelpolicies WHERE id = $1 AND hostelid = $2 RETURNING id', [policyId, hostelId]);
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Policy not found' });
    res.json({ success: true, data: 'Policy deleted' });
  } catch (error) { console.error('Error deleting policy:', error); res.status(500).json({ success: false, message: 'Failed to delete policy' }); }
});

app.get('/api/hostels/:id/statistics', async (req, res) => {
  try {
    const hostelId = req.params.id;
    const hostel = await pool.query('SELECT hostelid, hostelname FROM hostels WHERE hostelid = $1', [hostelId]);
    if (hostel.rows.length === 0) return res.status(404).json({ success: false, message: 'Hostel not found' });
    const rooms = await pool.query('SELECT status, bedcount, currentoccupancy FROM rooms WHERE hostelid = $1', [hostelId]);
    const bookings = await pool.query(
      `SELECT DISTINCT b.status FROM bookings b
       INNER JOIN bookingrooms br ON br.bookingid = b.bookingid
       INNER JOIN rooms rm ON rm.roomid = br.roomid
       WHERE rm.hostelid = $1`, [hostelId]);
    const r = rooms.rows;
    const totalBeds = r.reduce((s: number, x: any) => s + (parseInt(x.bedcount) || 0), 0);
    const occupiedBeds = r.reduce((s: number, x: any) => s + (parseInt(x.currentoccupancy) || 0), 0);
    res.json({ success: true, data: {
      hostelId, hostelName: hostel.rows[0].hostelname,
      totalRooms: r.length,
      availableRooms: r.filter((x: any) => x.status === 'Available').length,
      occupiedRooms: r.filter((x: any) => x.status === 'Occupied').length,
      maintenanceRooms: r.filter((x: any) => x.status === 'Maintenance').length,
      totalBeds, occupiedBeds,
      occupancyRate: totalBeds > 0 ? Math.round(occupiedBeds / totalBeds * 10000) / 100 : 0,
      activeBookings: bookings.rows.filter((b: any) => ['Confirmed', 'CheckedIn'].includes(b.status)).length,
      pendingBookings: bookings.rows.filter((b: any) => ['Pending', 'PendingApproval'].includes(b.status)).length,
    }});
  } catch (error) { console.error('Error fetching hostel statistics:', error); res.status(500).json({ success: false, message: 'Failed to fetch statistics' }); }
});

// =============================================================================
// AMENITIES ENDPOINTS
// =============================================================================

app.get('/api/amenities', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, category, name, code, description, icon, displayorder, isactive
       FROM amenities WHERE isactive = true ORDER BY category, displayorder, name`
    );
    // Group by category
    const grouped: Record<string, any[]> = {};
    for (const a of result.rows) {
      if (!grouped[a.category]) grouped[a.category] = [];
      grouped[a.category].push({ id: a.id, code: a.code, name: a.name, description: a.description, icon: a.icon, displayOrder: a.displayorder, isActive: a.isactive });
    }
    const data = Object.entries(grouped).map(([category, amenities]) => ({ category, amenities }));
    res.json({ success: true, data });
  } catch (error) { console.error('Error fetching amenities:', error); res.status(500).json({ success: false, message: 'Failed to fetch amenities' }); }
});

app.post('/api/amenities', requireRole(...HOSTEL_MGMT), async (req, res) => {
  try {
    const tenantId = await getTenantId(pool);
    const { category, name, code, description, icon, displayOrder } = req.body;
    const existing = await pool.query('SELECT id FROM amenities WHERE code = $1', [code]);
    if (existing.rows.length > 0) return res.status(400).json({ success: false, message: 'Amenity with this code already exists' });
    const result = await pool.query(
      `INSERT INTO amenities (id, tenantid, category, name, code, description, icon, displayorder, isactive, createdat)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, true, NOW()) RETURNING *`,
      [tenantId, category, name, code, description, icon, displayOrder || 0]
    );
    const a = result.rows[0];
    res.status(201).json({ success: true, data: { id: a.id, category: a.category, name: a.name, code: a.code, description: a.description, icon: a.icon, displayOrder: a.displayorder, isActive: a.isactive } });
  } catch (error) { console.error('Error creating amenity:', error); res.status(500).json({ success: false, message: 'Failed to create amenity' }); }
});

app.put('/api/amenities/:id', requireRole(...HOSTEL_MGMT), async (req, res) => {
  try {
    const { id } = req.params;
    const { category, name, code, description, icon, displayOrder, isActive } = req.body;
    const sets: string[] = []; const params: any[] = []; let idx = 1;
    if (category !== undefined) { sets.push(`category = $${idx++}`); params.push(category); }
    if (name !== undefined) { sets.push(`name = $${idx++}`); params.push(name); }
    if (code !== undefined) { sets.push(`code = $${idx++}`); params.push(code); }
    if (description !== undefined) { sets.push(`description = $${idx++}`); params.push(description); }
    if (icon !== undefined) { sets.push(`icon = $${idx++}`); params.push(icon); }
    if (displayOrder !== undefined) { sets.push(`displayorder = $${idx++}`); params.push(displayOrder); }
    if (isActive !== undefined) { sets.push(`isactive = $${idx++}`); params.push(isActive); }
    if (sets.length === 0) return res.status(400).json({ success: false, message: 'No fields to update' });
    sets.push(`updatedat = NOW()`); params.push(id);
    const result = await pool.query(`UPDATE amenities SET ${sets.join(', ')} WHERE id = $${idx} RETURNING *`, params);
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Amenity not found' });
    const a = result.rows[0];
    res.json({ success: true, data: { id: a.id, category: a.category, name: a.name, code: a.code, description: a.description, icon: a.icon, displayOrder: a.displayorder, isActive: a.isactive } });
  } catch (error) { console.error('Error updating amenity:', error); res.status(500).json({ success: false, message: 'Failed to update amenity' }); }
});

app.get('/api/amenities/hostel/:hostelId', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT a.id, a.category, a.name, a.code, a.description, a.icon, a.displayorder,
              ha.isavailable, ha.notes
       FROM hostelamenities ha
       JOIN amenities a ON ha.amenityid = a.id
       WHERE ha.hostelid = $1 AND ha.isavailable = true
       ORDER BY a.category, a.displayorder`, [req.params.hostelId]
    );
    const grouped: Record<string, any[]> = {};
    for (const a of result.rows) {
      if (!grouped[a.category]) grouped[a.category] = [];
      grouped[a.category].push({ id: a.id, code: a.code, name: a.name, description: a.description, icon: a.icon, displayOrder: a.displayorder, notes: a.notes });
    }
    const data = Object.entries(grouped).map(([category, amenities]) => ({ category, amenities }));
    res.json({ success: true, data });
  } catch (error) { console.error('Error fetching hostel amenities:', error); res.status(500).json({ success: false, message: 'Failed to fetch hostel amenities' }); }
});

app.post('/api/amenities/hostel/:hostelId', requireRole(...HOSTEL_MGMT), async (req, res) => {
  try {
    const hostelId = req.params.hostelId;
    const { amenityIds } = req.body;
    if (!amenityIds || !Array.isArray(amenityIds)) return res.status(400).json({ success: false, message: 'amenityIds array required' });
    // Remove existing assignments
    await pool.query('DELETE FROM hostelamenities WHERE hostelid = $1', [hostelId]);
    // Add new assignments
    for (const amenityId of amenityIds) {
      await pool.query(
        `INSERT INTO hostelamenities (id, hostelid, amenityid, isavailable, createdat)
         VALUES (gen_random_uuid(), $1, $2, true, NOW())`, [hostelId, amenityId]
      );
    }
    res.json({ success: true, data: { message: `${amenityIds.length} amenities assigned` } });
  } catch (error) { console.error('Error assigning hostel amenities:', error); res.status(500).json({ success: false, message: 'Failed to assign amenities' }); }
});

app.get('/api/amenities/category/:category', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, category, name, code, description, icon, displayorder, isactive
       FROM amenities WHERE LOWER(category) = LOWER($1) AND isactive = true
       ORDER BY displayorder, name`, [req.params.category]
    );
    res.json({ success: true, data: result.rows.map((a: any) => ({
      id: a.id, category: a.category, name: a.name, code: a.code,
      description: a.description, icon: a.icon, displayOrder: a.displayorder, isActive: a.isactive,
    })) });
  } catch (error) { console.error('Error fetching amenities by category:', error); res.status(500).json({ success: false, message: 'Failed to fetch amenities' }); }
});

// =============================================================================
// ROOMS ENDPOINTS (CRUD, amenities, availability)
// =============================================================================

app.get('/api/rooms/available', async (req, res) => {
  try {
    const { hostelId } = req.query;
    let query = `SELECT r.*, h.hostelname, rt.typename FROM rooms r
      LEFT JOIN hostels h ON r.hostelid = h.hostelid
      LEFT JOIN roomtypes rt ON r.roomtypeid = rt.roomtypeid
      WHERE r.isactive = true AND r.status = 'Available'`;
    const params: any[] = [];
    if (hostelId) { params.push(hostelId); query += ` AND r.hostelid = $${params.length}`; }
    query += ' ORDER BY r.roomnumber';
    const result = await pool.query(query, params);
    res.json({ success: true, data: result.rows.map((r: any) => ({
      id: r.roomid, hostelId: r.hostelid, hostelName: r.hostelname, roomNumber: r.roomnumber,
      floor: r.floornumber, bedCount: r.bedcount, currentOccupancy: r.currentoccupancy,
      dailyRate: r.dailyrate, status: r.status, roomTypeName: r.typename,
    })) });
  } catch (error) { console.error('Error fetching available rooms:', error); res.status(500).json({ success: false, message: 'Failed to fetch available rooms' }); }
});

app.get('/api/rooms/:id', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT r.*, h.hostelname, rt.typename, rt.defaulttariff
       FROM rooms r
       LEFT JOIN hostels h ON r.hostelid = h.hostelid
       LEFT JOIN roomtypes rt ON r.roomtypeid = rt.roomtypeid
       WHERE r.roomid = $1`, [req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Room not found' });
    const r = result.rows[0];
    res.json({ success: true, data: {
      id: r.roomid, hostelId: r.hostelid, hostelName: r.hostelname,
      roomTypeId: r.roomtypeid, roomTypeName: r.typename,
      roomNumber: r.roomnumber, floor: r.floor, block: r.block,
      description: r.notes, imageUrl: r.imageurl,
      bedCount: r.bedcount, currentOccupancy: r.currentoccupancy,
      dailyRate: r.dailyrate || r.defaulttariff, status: r.status,
      amenities: r.amenities, notes: r.notes, isActive: r.isactive,
      roomCategory: r.roomcategory || 'Bookable',
    }});
  } catch (error) { console.error('Error fetching room:', error); res.status(500).json({ success: false, message: 'Failed to fetch room' }); }
});

app.post('/api/rooms', requireRole(...HOSTEL_MGMT), async (req, res) => {
  try {
    const tenantId = await getTenantId(pool);
    const { hostelId, roomTypeId, roomNumber, floor, block, bedCount, dailyRate, status, notes, description, buildingId, roomCategory } = req.body;
    const isFacility = roomCategory === 'Facility';
    const result = await pool.query(
      `INSERT INTO rooms (roomid, tenantid, hostelid, roomtypeid, roomnumber, floornumber, blockname, bedcount, currentoccupancy, dailyrate, status, notes, isactive, createdat, buildingid, roomcategory)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, 0, $8, $9, $10, true, NOW(), $11, $12) RETURNING *`,
      [tenantId, hostelId, roomTypeId, roomNumber, floor, block, bedCount || 1, isFacility ? 0 : dailyRate, status || 'Available', description || notes || null, buildingId || null, roomCategory || 'Bookable']
    );
    const r = result.rows[0];
    // Log room creation activity
    const user = await getActivityUser(req);
    await pool.query(
      `INSERT INTO roomactivity (roomid, action, description, performedby, performedbyname, performedbyrole)
       VALUES ($1, 'Created', $2, $3, $4, $5)`,
      [r.roomid, `Room ${r.roomnumber} created`, user.userId, user.name, user.role]
    ).catch(e => console.error('Failed to log room creation activity:', e));
    res.status(201).json({ success: true, data: {
      id: r.roomid, hostelId: r.hostelid, roomNumber: r.roomnumber, floor: r.floornumber,
      bedCount: r.bedcount, dailyRate: r.dailyrate, status: r.status, isActive: r.isactive,
    }});
  } catch (error: any) {
    console.error('Error creating room:', error);
    if (error.code === '23505') {
      return res.status(409).json({ success: false, message: `Room "${req.body.roomNumber}" already exists in this hostel` });
    }
    res.status(500).json({ success: false, message: 'Failed to create room' });
  }
});

app.put('/api/rooms/:id', requireRole(...HOSTEL_MGMT), async (req, res) => {
  try {
    const { id } = req.params;
    const { roomNumber, floor, block, bedCount, dailyRate, status, notes, description, roomTypeId, isActive, buildingId, roomCategory } = req.body;
    // Fetch old values for activity logging
    const oldResult = await pool.query('SELECT roomnumber, floornumber, blockname, bedcount, dailyrate, status, notes, isactive FROM rooms WHERE roomid = $1', [id]);
    const old = oldResult.rows[0];
    const sets: string[] = []; const params: any[] = []; let idx = 1;
    if (roomNumber !== undefined) { sets.push(`roomnumber = $${idx++}`); params.push(roomNumber); }
    if (floor !== undefined) { sets.push(`floornumber = $${idx++}`); params.push(floor); }
    if (block !== undefined) { sets.push(`blockname = $${idx++}`); params.push(block); }
    if (buildingId !== undefined) { sets.push(`buildingid = $${idx++}`); params.push(buildingId); }
    if (bedCount !== undefined) {
      sets.push(`bedcount = $${idx++}`); params.push(bedCount);
      // Auto-update room type to match new bed count if roomTypeId not explicitly provided
      if (roomTypeId === undefined) {
        const typeMap: Record<number, string> = { 1: 'SINGLE', 2: 'DOUBLE', 3: 'TRIPLE', 4: 'QUAD' };
        const code = typeMap[bedCount];
        if (code) {
          const typeResult = await pool.query('SELECT roomtypeid FROM roomtypes WHERE typecode = $1 AND isactive = true LIMIT 1', [code]);
          if (typeResult.rows.length > 0) {
            sets.push(`roomtypeid = $${idx++}`); params.push(typeResult.rows[0].roomtypeid);
          }
        }
      }
    }
    if (dailyRate !== undefined) { sets.push(`dailyrate = $${idx++}`); params.push(dailyRate); }
    if (status !== undefined) { sets.push(`status = $${idx++}`); params.push(status); }
    if (description !== undefined) { sets.push(`notes = $${idx++}`); params.push(description); }
    else if (notes !== undefined) { sets.push(`notes = $${idx++}`); params.push(notes); }
    if (roomTypeId !== undefined) { sets.push(`roomtypeid = $${idx++}`); params.push(roomTypeId); }
    if (isActive !== undefined) { sets.push(`isactive = $${idx++}`); params.push(isActive); }
    if (roomCategory !== undefined) { sets.push(`roomcategory = $${idx++}`); params.push(roomCategory); }
    if (sets.length === 0) return res.status(400).json({ success: false, message: 'No fields to update' });
    sets.push(`updatedat = NOW()`); params.push(id);
    const result = await pool.query(`UPDATE rooms SET ${sets.join(', ')} WHERE roomid = $${idx} RETURNING *`, params);
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Room not found' });
    const r = result.rows[0];
    // Log activity for meaningful changes
    if (old) {
      const changes: string[] = [];
      if (status !== undefined && status !== old.status) changes.push(`Status changed from ${old.status} to ${status}`);
      if (dailyRate !== undefined && Number(dailyRate) !== Number(old.dailyrate)) changes.push(`Daily rate changed from \u20B9${old.dailyrate} to \u20B9${dailyRate}`);
      if (bedCount !== undefined && Number(bedCount) !== Number(old.bedcount)) changes.push(`Bed count changed from ${old.bedcount} to ${bedCount}`);
      if (roomNumber !== undefined && roomNumber !== old.roomnumber) changes.push(`Room number changed from ${old.roomnumber} to ${roomNumber}`);
      if (isActive !== undefined && isActive !== old.isactive) changes.push(`Room ${isActive ? 'activated' : 'deactivated'}`);
      const descVal = description !== undefined ? description : notes;
      if (descVal !== undefined && descVal !== old.notes) changes.push('Description updated');
      if (changes.length > 0) {
        const action = (status !== undefined && status !== old.status) ? 'StatusChanged' : 'Updated';
        const user = await getActivityUser(req);
        await pool.query(
          `INSERT INTO roomactivity (roomid, action, description, oldvalue, newvalue, performedby, performedbyname, performedbyrole)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [id, action, changes.join('; '), JSON.stringify({ status: old.status, dailyrate: old.dailyrate, bedcount: old.bedcount }), JSON.stringify({ status: r.status, dailyrate: r.dailyrate, bedcount: r.bedcount }), user.userId, user.name, user.role]
        ).catch(e => console.error('Failed to log room update activity:', e));
      }
    }
    res.json({ success: true, data: {
      id: r.roomid, hostelId: r.hostelid, roomNumber: r.roomnumber, floor: r.floornumber,
      bedCount: r.bedcount, dailyRate: r.dailyrate, status: r.status, isActive: r.isactive,
    }});
  } catch (error) { console.error('Error updating room:', error); res.status(500).json({ success: false, message: 'Failed to update room' }); }
});

app.put('/api/rooms/:id/amenities', requireRole(...HOSTEL_MGMT), async (req, res) => {
  try {
    const { amenities } = req.body;
    await pool.query('UPDATE rooms SET amenities = $1, updatedat = NOW() WHERE roomid = $2', [JSON.stringify(amenities), req.params.id]);
    res.json({ success: true, data: { message: 'Room amenities updated' } });
  } catch (error) { console.error('Error updating room amenities:', error); res.status(500).json({ success: false, message: 'Failed to update room amenities' }); }
});

app.get('/api/rooms/:id/bookings', requireRole(...STAFF), async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT b.bookingid, b.bookingnumber, b.bookingtype, b.status,
             b.checkindate, b.checkoutdate, b.purpose, b.totalamount,
             b.paidamount, b.paymentstatus, b.createdat,
             g.firstname AS guest_firstname, g.lastname AS guest_lastname,
             g.email AS guest_email, g.phone AS guest_phone
      FROM bookingrooms br
      JOIN bookings b ON br.bookingid = b.bookingid
      LEFT JOIN guests g ON b.guestid = g.guestid
      WHERE br.roomid = $1
      ORDER BY b.checkindate DESC
    `, [req.params.id]);
    const bookings = result.rows.map((b: any) => ({
      id: b.bookingid, bookingNumber: b.bookingnumber, bookingType: b.bookingtype,
      status: b.status, checkInDate: b.checkindate, checkOutDate: b.checkoutdate,
      purpose: b.purpose, totalAmount: b.totalamount,
      paidAmount: b.paidamount, paymentStatus: b.paymentstatus, createdAt: b.createdat,
      guest: b.guest_firstname ? { firstName: b.guest_firstname, lastName: b.guest_lastname, email: b.guest_email, phone: b.guest_phone } : null,
    }));
    res.json({ success: true, data: bookings });
  } catch (error) {
    console.error('Error fetching room bookings:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch room bookings' });
  }
});

app.get('/api/rooms/:id/activity', requireRole(...STAFF), async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM roomactivity WHERE roomid = $1 ORDER BY createdat DESC',
      [req.params.id]
    );
    res.json({ success: true, data: result.rows.map((a: any) => ({
      id: a.id, roomId: a.roomid, action: a.action, description: a.description,
      oldValue: a.oldvalue, newValue: a.newvalue,
      performedBy: a.performedby, performedByName: a.performedbyname,
      performedByRole: a.performedbyrole, createdAt: a.createdat,
    })) });
  } catch (error) {
    console.error('Error fetching room activity:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch room activity' });
  }
});

app.delete('/api/rooms/:id', requireRole(...HOSTEL_MGMT), async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('DELETE FROM rooms WHERE roomid = $1 RETURNING roomnumber', [id]);
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Room not found' });
    res.json({ success: true, message: `Room ${result.rows[0].roomnumber} deleted` });
  } catch (error: any) {
    console.error('Error deleting room:', error);
    if (error.code === '23503') {
      return res.status(409).json({ success: false, message: 'Cannot delete room — it has active bookings or allocations' });
    }
    res.status(500).json({ success: false, message: 'Failed to delete room' });
  }
});

// rooms/available moved before rooms/:id to avoid Express route conflict

app.post('/api/rooms/availability/check', requireRole(...STAFF), async (req, res) => {
  try {
    const { hostelId, checkInDate, checkOutDate, numberOfBeds } = req.body;
    let query = `SELECT r.roomid, r.roomnumber, r.floornumber, r.bedcount, r.currentoccupancy, r.dailyrate, r.status
       FROM rooms r WHERE r.isactive = true AND r.status = 'Available' AND COALESCE(r.roomcategory, 'Bookable') != 'Facility'`;
    const params: any[] = [];
    if (hostelId) { params.push(hostelId); query += ` AND r.hostelid = $${params.length}`; }
    if (numberOfBeds) { params.push(numberOfBeds); query += ` AND (r.bedcount - r.currentoccupancy) >= $${params.length}`; }
    query += ' ORDER BY r.roomnumber';
    const result = await pool.query(query, params);
    res.json({ success: true, data: result.rows.map((r: any) => ({
      id: r.roomid, roomNumber: r.roomnumber, floor: r.floornumber,
      bedCount: r.bedcount, currentOccupancy: r.currentoccupancy,
      availableBeds: r.bedcount - r.currentoccupancy, dailyRate: r.dailyrate,
    })) });
  } catch (error) { console.error('Error checking availability:', error); res.status(500).json({ success: false, message: 'Failed to check availability' }); }
});

app.post('/api/rooms/types', requireRole(...HOSTEL_MGMT), async (req, res) => {
  try {
    const tenantId = await getTenantId(pool);
    const { typeName, typeCode, description, defaultTariff, maxOccupancy } = req.body;
    const result = await pool.query(
      `INSERT INTO roomtypes (roomtypeid, tenantid, typename, typecode, description, defaulttariff, maxoccupancy, isactive, createdat)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, true, NOW()) RETURNING *`,
      [tenantId, typeName, typeCode, description, defaultTariff || 0, maxOccupancy || 1]
    );
    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (error) { console.error('Error creating room type:', error); res.status(500).json({ success: false, message: 'Failed to create room type' }); }
});

// =============================================================================
// GUESTS ENDPOINTS (CRUD, search)
// =============================================================================

app.post('/api/guests', requireRole(...STAFF), async (req, res) => {
  try {
    const tenantId = await getTenantId(pool);
    const { firstName, lastName, email, phone, alternatePhone, gender, dateOfBirth, idProofType, idProofNumber, idProofDocUrl, address, city, state, country, pinCode, organization, designation } = req.body;
    if (email) {
      const existing = await pool.query('SELECT guestid FROM guests WHERE LOWER(email) = LOWER($1)', [email]);
      if (existing.rows.length > 0) return res.status(400).json({ success: false, message: 'Guest with this email already exists' });
    }
    const result = await pool.query(
      `INSERT INTO guests (guestid, tenantid, firstname, lastname, email, phone, alternatephone, gender, dateofbirth, idprooftype, idproofnumber, idproofdocurl, address, city, state, country, pincode, organization, designation, createdat)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, NOW()) RETURNING *`,
      [tenantId, firstName, lastName, email, phone, alternatePhone, gender, dateOfBirth, idProofType, idProofNumber, idProofDocUrl || null, address, city, state, country, pinCode, organization, designation]
    );
    const g = result.rows[0];
    res.status(201).json({ success: true, data: {
      id: g.guestid, firstName: g.firstname, lastName: g.lastname, email: g.email,
      phone: g.phone, organization: g.organization, createdAt: g.createdat,
    }});
  } catch (error) { console.error('Error creating guest:', error); res.status(500).json({ success: false, message: 'Failed to create guest' }); }
});

app.get('/api/guests/search', async (req, res) => {
  try {
    const q = req.query.q as string || req.query.search as string || '';
    if (!q) return res.json({ success: true, data: [] });
    const result = await pool.query(
      `SELECT guestid, firstname, lastname, email, phone, organization
       FROM guests WHERE firstname ILIKE $1 OR lastname ILIKE $1 OR email ILIKE $1 OR phone ILIKE $1
       LIMIT 10`, [`%${q}%`]
    );
    res.json({ success: true, data: result.rows.map((g: any) => ({
      id: g.guestid, firstName: g.firstname, lastName: g.lastname, email: g.email,
      phone: g.phone, organization: g.organization,
    })) });
  } catch (error) { console.error('Error searching guests:', error); res.status(500).json({ success: false, message: 'Failed to search guests' }); }
});

app.get('/api/guests/:id', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM guests WHERE guestid = $1', [req.params.id]);
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Guest not found' });
    const g = result.rows[0];
    res.json({ success: true, data: {
      id: g.guestid, firstName: g.firstname, lastName: g.lastname, email: g.email,
      phone: g.phone, alternatePhone: g.alternatephone, gender: g.gender,
      dateOfBirth: g.dateofbirth, idProofType: g.idprooftype, idProofNumber: g.idproofnumber,
      address: g.address, city: g.city, state: g.state, country: g.country,
      pinCode: g.pincode, organization: g.organization, designation: g.designation,
      createdAt: g.createdat,
    }});
  } catch (error) { console.error('Error fetching guest:', error); res.status(500).json({ success: false, message: 'Failed to fetch guest' }); }
});

app.put('/api/guests/:id', requireRole(...STAFF), async (req, res) => {
  try {
    const { id } = req.params;
    const fields = ['firstName:firstname', 'lastName:lastname', 'email:email', 'phone:phone', 'alternatePhone:alternatephone', 'gender:gender', 'dateOfBirth:dateofbirth', 'idProofType:idprooftype', 'idProofNumber:idproofnumber', 'idProofDocUrl:idproofdocurl', 'address:address', 'city:city', 'state:state', 'country:country', 'pinCode:pincode', 'organization:organization', 'designation:designation'];
    const sets: string[] = []; const params: any[] = []; let idx = 1;
    for (const mapping of fields) {
      const [jsKey, dbKey] = mapping.split(':');
      if (req.body[jsKey] !== undefined) { sets.push(`${dbKey} = $${idx++}`); params.push(req.body[jsKey]); }
    }
    if (sets.length === 0) return res.status(400).json({ success: false, message: 'No fields to update' });
    sets.push(`updatedat = NOW()`); params.push(id);
    const result = await pool.query(`UPDATE guests SET ${sets.join(', ')} WHERE guestid = $${idx} RETURNING *`, params);
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Guest not found' });
    const g = result.rows[0];
    res.json({ success: true, data: {
      id: g.guestid, firstName: g.firstname, lastName: g.lastname, email: g.email,
      phone: g.phone, organization: g.organization, createdAt: g.createdat,
    }});
  } catch (error) { console.error('Error updating guest:', error); res.status(500).json({ success: false, message: 'Failed to update guest' }); }
});

// guests/search moved before guests/:id to avoid Express route conflict

// =============================================================================
// USERS ENDPOINTS (activate, deactivate, delete)
// =============================================================================

app.post('/api/users/:id/activate', requireRole(...HOSTEL_MGMT), async (req, res) => {
  try {
    await pool.query('UPDATE users SET isactive = true, updatedat = NOW() WHERE userid = $1', [req.params.id]);
    logAudit(req, 'ACTIVATE', 'User', req.params.id, 'Activated user');
    res.json({ success: true, data: { message: 'User activated' } });
  } catch (error) { console.error('Error activating user:', error); res.status(500).json({ success: false, message: 'Failed to activate user' }); }
});

app.post('/api/users/:id/deactivate', requireRole(...HOSTEL_MGMT), async (req, res) => {
  try {
    await pool.query('UPDATE users SET isactive = false, updatedat = NOW() WHERE userid = $1', [req.params.id]);
    logAudit(req, 'DEACTIVATE', 'User', req.params.id, 'Deactivated user');
    res.json({ success: true, data: { message: 'User deactivated' } });
  } catch (error) { console.error('Error deactivating user:', error); res.status(500).json({ success: false, message: 'Failed to deactivate user' }); }
});

app.delete('/api/users/:id', requireRole(...HOSTEL_MGMT), async (req, res) => {
  try {
    const userId = req.params.id;
    // Remove role assignments, then hostel references, then user
    await pool.query('DELETE FROM userroles WHERE userid = $1', [userId]);
    await pool.query('DELETE FROM hostelwardens WHERE userid = $1', [userId]);
    await pool.query('UPDATE hostels SET wardenid = NULL WHERE wardenid = $1', [userId]);
    await pool.query('UPDATE hostels SET caretakerid = NULL WHERE caretakerid = $1', [userId]);
    await pool.query('UPDATE hostels SET convener_id = NULL WHERE convener_id = $1', [userId]);
    await pool.query('DELETE FROM users WHERE userid = $1', [userId]);
    logAudit(req, 'DELETE', 'User', userId, 'Deleted user');
    res.json({ success: true, data: { message: 'User deleted' } });
  } catch (error) { console.error('Error deleting user:', error); res.status(500).json({ success: false, message: 'Failed to delete user' }); }
});

// =============================================================================
// BOOKING ENDPOINTS (update, cancel, check-in/out, my, public, calculate-cost)
// =============================================================================

app.put('/api/bookings/:id', requireRole(...STAFF), async (req, res) => {
  try {
    const { id } = req.params;
    const { checkInDate, checkOutDate, purpose, numberOfGuests, department, invitedBy, internalNotes, hostelId, totalAmount, status } = req.body;
    const sets: string[] = []; const params: any[] = []; let idx = 1;
    if (checkInDate !== undefined) { sets.push(`checkindate = $${idx++}`); params.push(checkInDate); }
    if (checkOutDate !== undefined) { sets.push(`checkoutdate = $${idx++}`); params.push(checkOutDate); }
    if (purpose !== undefined) { sets.push(`purpose = $${idx++}`); params.push(purpose); }
    if (numberOfGuests !== undefined) { sets.push(`numberofguests = $${idx++}`); params.push(numberOfGuests); }
    if (department !== undefined) { sets.push(`department = $${idx++}`); params.push(department); }
    if (invitedBy !== undefined) { sets.push(`invitedby = $${idx++}`); params.push(invitedBy); }
    if (internalNotes !== undefined) { sets.push(`internalnotes = $${idx++}`); params.push(internalNotes); }
    if (hostelId !== undefined) { sets.push(`hostelid = $${idx++}`); params.push(hostelId); }
    if (totalAmount !== undefined) { sets.push(`totalamount = $${idx++}`); params.push(totalAmount); }
    if (status !== undefined) { sets.push(`status = $${idx++}`); params.push(status); }
    if (sets.length === 0) return res.status(400).json({ success: false, message: 'No fields to update' });
    sets.push(`updatedat = NOW()`); params.push(id);
    const result = await pool.query(`UPDATE bookings SET ${sets.join(', ')} WHERE bookingid = $${idx} RETURNING *`, params);
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Booking not found' });
    const b = result.rows[0];
    res.json({ success: true, data: { id: b.bookingid, bookingNumber: b.bookingnumber, status: b.status } });
  } catch (error) { console.error('Error updating booking:', error); res.status(500).json({ success: false, message: 'Failed to update booking' }); }
});

app.post('/api/bookings/:id/cancel', async (req, res) => {
  try {
    const { reason } = req.body;
    const result = await pool.query(
      `UPDATE bookings SET status = 'Cancelled', cancellationreason = $1, cancelledat = NOW(), updatedat = NOW()
       WHERE bookingid = $2 RETURNING bookingid, bookingnumber, status`, [reason || null, req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Booking not found' });
    logAudit(req, 'CANCEL', 'Booking', req.params.id, `Cancelled booking ${result.rows[0].bookingnumber}: ${reason || 'no reason'}`);

    // InApp notifications to hostel admins/wardens about cancellation + email to guest
    try {
      const tenantId = await getTenantId(pool);
      const bk = result.rows[0];
      const subject = `Booking ${bk.bookingnumber} Cancelled`;
      const body = `Booking ${bk.bookingnumber} has been cancelled.${reason ? ` Reason: ${reason}` : ''}`;

      // Notify hostel admins + wardens
      const staffResult = await pool.query(
        `SELECT DISTINCT u.userid FROM users u
         JOIN userroles ur ON u.userid = ur.userid
         JOIN roles r ON ur.roleid = r.roleid
         WHERE u.isactive = true AND r.rolecode IN ('TENANT_ADMIN', 'HOSTEL_ADMIN', 'WARDEN')`,
      );
      for (const staff of staffResult.rows) {
        await insertInAppNotification(pool, tenantId, staff.userid, subject, body, bk.bookingid);
      }

      // Email to guest
      const bookingFull = await pool.query('SELECT guestid FROM bookings WHERE bookingid = $1', [bk.bookingid]);
      const guestId = bookingFull.rows[0]?.guestid;
      if (guestId) {
        const guestResult = await pool.query('SELECT email, firstname, lastname FROM guests WHERE guestid = $1', [guestId]);
        const guest = guestResult.rows[0];
        if (guest?.email) {
          const guestName = `${guest.firstname || ''} ${guest.lastname || ''}`.trim();
          const emailSubject = `Booking ${bk.bookingnumber} - Cancelled`;
          const emailBody = `Dear ${guestName || 'Guest'},\n\nYour booking ${bk.bookingnumber} has been cancelled.${reason ? `\n\nReason: ${reason}` : ''}\n\nPlease contact us if you have any questions.`;
          await insertEmailNotification(pool, tenantId, null, guest.email, emailSubject, emailBody, null, bk.bookingid);
        }
      }
      // TODO(normal-message): Send normal message to relevant users about booking cancellation
    } catch (notifErr) {
      console.error('Non-fatal: failed to send cancellation notifications', notifErr);
    }

    res.json({ success: true, data: { id: result.rows[0].bookingid, bookingNumber: result.rows[0].bookingnumber, status: 'Cancelled' } });
  } catch (error) { console.error('Error cancelling booking:', error); res.status(500).json({ success: false, message: 'Failed to cancel booking' }); }
});

app.post('/api/bookings/:id/check-in', requireRole(...STAFF), async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const bookingId = req.params.id;

    // 1. Update booking status
    const result = await client.query(
      `UPDATE bookings SET status = 'CheckedIn', checkedinat = NOW(), updatedat = NOW()
       WHERE bookingid = $1 RETURNING bookingid, bookingnumber, status`, [bookingId]
    );
    if (result.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    // 2. Get all assigned rooms for this booking
    const roomsResult = await client.query(
      `SELECT br.bookingroomid, br.roomid, br.numberofbeds, r.roomnumber, r.status as roomstatus, r.bedcount
       FROM bookingrooms br JOIN rooms r ON br.roomid = r.roomid
       WHERE br.bookingid = $1`, [bookingId]
    );

    // 3. Update each room's status and occupancy
    let roomsUpdated = 0;
    for (const room of roomsResult.rows) {
      const beds = room.numberofbeds || 1;
      await client.query(
        `UPDATE rooms SET status = 'Occupied', currentoccupancy = LEAST(currentoccupancy + $1, bedcount), updatedat = NOW()
         WHERE roomid = $2`, [beds, room.roomid]
      );
      await client.query(
        `UPDATE bookingrooms SET status = 'Occupied' WHERE bookingroomid = $1`, [room.bookingroomid]
      );
      roomsUpdated++;

      // Log activity (non-critical)
      const user = await getActivityUser(req);
      await client.query(
        `INSERT INTO roomactivity (roomid, action, description, oldvalue, newvalue, performedby, performedbyname, performedbyrole)
         VALUES ($1, 'StatusChange', $2, $3, $4, $5, $6, $7)`,
        [room.roomid, `Room ${room.roomnumber} checked in (booking ${result.rows[0].bookingnumber})`,
         JSON.stringify({ status: room.roomstatus }), JSON.stringify({ status: 'Occupied' }),
         user.userId, user.name, user.role]
      ).catch(e => console.error('Failed to log check-in room activity:', e));
    }

    await client.query('COMMIT');

    // Fire-and-forget: notify hostel staff of check-in
    // TODO(normal-message): Send normal message to relevant users about CheckIn
    createEventNotifications(bookingId, 'CheckIn').catch(e => console.error('Check-in notification error:', e));
    logAudit(req, 'CHECK_IN', 'Booking', bookingId, `Checked in booking ${result.rows[0].bookingnumber}, ${roomsUpdated} room(s)`);

    res.json({ success: true, data: { id: result.rows[0].bookingid, status: 'CheckedIn', roomsUpdated } });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error checking in:', error);
    res.status(500).json({ success: false, message: 'Failed to check in' });
  } finally {
    client.release();
  }
});

app.post('/api/bookings/:id/check-out', requireRole(...STAFF), async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const bookingId = req.params.id;

    // 1. Update booking status
    const result = await client.query(
      `UPDATE bookings SET status = 'CheckedOut', checkedoutat = NOW(), updatedat = NOW()
       WHERE bookingid = $1 RETURNING bookingid, bookingnumber, status`, [bookingId]
    );
    if (result.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    // 2. Get all assigned rooms for this booking
    const roomsResult = await client.query(
      `SELECT br.bookingroomid, br.roomid, br.numberofbeds, r.roomnumber, r.status as roomstatus, r.bedcount
       FROM bookingrooms br JOIN rooms r ON br.roomid = r.roomid
       WHERE br.bookingid = $1`, [bookingId]
    );

    // 3. Update each room's occupancy and status
    let roomsUpdated = 0;
    for (const room of roomsResult.rows) {
      const beds = room.numberofbeds || 1;

      // Decrement occupancy
      await client.query(
        `UPDATE rooms SET currentoccupancy = GREATEST(currentoccupancy - $1, 0), updatedat = NOW()
         WHERE roomid = $2`, [beds, room.roomid]
      );

      // Only flip to Available if no other CheckedIn bookings reference this room
      const otherActive = await client.query(
        `SELECT 1 FROM bookingrooms br JOIN bookings b ON b.bookingid = br.bookingid
         WHERE br.roomid = $1 AND b.bookingid != $2 AND b.status = 'CheckedIn' LIMIT 1`,
        [room.roomid, bookingId]
      );
      if (otherActive.rows.length === 0) {
        // Only change status if currently Occupied (preserves Maintenance/Blocked)
        await client.query(
          `UPDATE rooms SET status = 'Available' WHERE roomid = $1 AND status = 'Occupied'`, [room.roomid]
        );
      }

      await client.query(
        `UPDATE bookingrooms SET status = 'CheckedOut' WHERE bookingroomid = $1`, [room.bookingroomid]
      );
      roomsUpdated++;

      // Log activity (non-critical)
      const user = await getActivityUser(req);
      const newStatus = otherActive.rows.length === 0 && room.roomstatus === 'Occupied' ? 'Available' : room.roomstatus;
      await client.query(
        `INSERT INTO roomactivity (roomid, action, description, oldvalue, newvalue, performedby, performedbyname, performedbyrole)
         VALUES ($1, 'StatusChange', $2, $3, $4, $5, $6, $7)`,
        [room.roomid, `Room ${room.roomnumber} checked out (booking ${result.rows[0].bookingnumber})`,
         JSON.stringify({ status: room.roomstatus }), JSON.stringify({ status: newStatus }),
         user.userId, user.name, user.role]
      ).catch(e => console.error('Failed to log check-out room activity:', e));
    }

    await client.query('COMMIT');

    // Fire-and-forget: notify hostel staff of check-out
    // TODO(normal-message): Send normal message to relevant users about CheckOut
    createEventNotifications(bookingId, 'CheckOut').catch(e => console.error('Check-out notification error:', e));
    logAudit(req, 'CHECK_OUT', 'Booking', bookingId, `Checked out booking ${result.rows[0].bookingnumber}, ${roomsUpdated} room(s)`);

    res.json({ success: true, data: { id: result.rows[0].bookingid, status: 'CheckedOut', roomsUpdated } });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error checking out:', error);
    res.status(500).json({ success: false, message: 'Failed to check out' });
  } finally {
    client.release();
  }
});

// Mark booking as no-show (guest didn't arrive)
app.post('/api/bookings/:id/no-show', requireRole(...STAFF), async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const bookingId = req.params.id;

    // 1. Verify booking exists and is in a valid state for no-show
    const booking = await client.query(
      `SELECT bookingid, bookingnumber, status FROM bookings WHERE bookingid = $1`, [bookingId]
    );
    if (booking.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }
    const validStatuses = ['Confirmed', 'PaymentPending'];
    if (!validStatuses.includes(booking.rows[0].status)) {
      await client.query('ROLLBACK');
      return res.status(400).json({ success: false, message: `Cannot mark as no-show: booking is ${booking.rows[0].status}` });
    }

    // 2. Update booking status to NoShow
    await client.query(
      `UPDATE bookings SET status = 'NoShow', updatedat = NOW() WHERE bookingid = $1`, [bookingId]
    );

    // 3. Release assigned rooms (decrement occupancy for Reserved rooms, free up the room)
    const roomsResult = await client.query(
      `SELECT br.bookingroomid, br.roomid, br.numberofbeds, r.roomnumber, r.status as roomstatus
       FROM bookingrooms br JOIN rooms r ON br.roomid = r.roomid
       WHERE br.bookingid = $1`, [bookingId]
    );

    let roomsReleased = 0;
    for (const room of roomsResult.rows) {
      // Mark booking-room as NoShow
      await client.query(
        `UPDATE bookingrooms SET status = 'NoShow' WHERE bookingroomid = $1`, [room.bookingroomid]
      );

      // If room is Reserved (not Occupied by another booking), flip to Available
      if (room.roomstatus === 'Reserved') {
        const otherActive = await client.query(
          `SELECT 1 FROM bookingrooms br JOIN bookings b ON b.bookingid = br.bookingid
           WHERE br.roomid = $1 AND b.bookingid != $2 AND b.status IN ('Confirmed', 'PaymentPending', 'CheckedIn') LIMIT 1`,
          [room.roomid, bookingId]
        );
        if (otherActive.rows.length === 0) {
          await client.query(
            `UPDATE rooms SET status = 'Available', updatedat = NOW() WHERE roomid = $1 AND status = 'Reserved'`, [room.roomid]
          );
        }
      }
      roomsReleased++;

      // Log activity
      const user = await getActivityUser(req);
      await client.query(
        `INSERT INTO roomactivity (roomid, action, description, oldvalue, newvalue, performedby, performedbyname, performedbyrole)
         VALUES ($1, 'NoShow', $2, $3, $4, $5, $6, $7)`,
        [room.roomid, `Room ${room.roomnumber} released — no-show (booking ${booking.rows[0].bookingnumber})`,
         JSON.stringify({ status: room.roomstatus }), JSON.stringify({ status: 'Available' }),
         user.userId, user.name, user.role]
      ).catch(e => console.error('Failed to log no-show room activity:', e));
    }

    await client.query('COMMIT');

    // Fire-and-forget notification
    // TODO(normal-message): Send normal message to relevant users about NoShow
    createEventNotifications(bookingId, 'CheckOut').catch(e => console.error('No-show notification error:', e));
    logAudit(req, 'NO_SHOW', 'Booking', bookingId, `Marked booking ${booking.rows[0].bookingnumber} as no-show, ${roomsReleased} room(s) released`);

    res.json({ success: true, data: { id: bookingId, status: 'NoShow', roomsReleased } });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error marking no-show:', error);
    res.status(500).json({ success: false, message: 'Failed to mark as no-show' });
  } finally {
    client.release();
  }
});

// Assign a room to an existing booking
app.post('/api/bookings/:id/assign-room', requireRole(...STAFF), async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const bookingId = req.params.id;
    const { roomId } = req.body;
    if (!roomId) {
      await client.query('ROLLBACK');
      return res.status(400).json({ success: false, message: 'roomId is required' });
    }

    // Fetch booking details
    const bookingResult = await client.query(
      'SELECT bookingid, checkindate, checkoutdate, numberofguests, totalamount FROM bookings WHERE bookingid = $1',
      [bookingId]
    );
    if (bookingResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }
    const booking = bookingResult.rows[0];

    // Fetch room details
    const roomResult = await client.query(
      `SELECT r.roomid, r.roomnumber, r.bedcount, r.dailyrate, r.status, r.isactive,
              rt.defaulttariff
       FROM rooms r LEFT JOIN roomtypes rt ON r.roomtypeid = rt.roomtypeid
       WHERE r.roomid = $1`,
      [roomId]
    );
    if (roomResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Room not found' });
    }
    const room = roomResult.rows[0];
    if (!room.isactive || room.status !== 'Available') {
      await client.query('ROLLBACK');
      return res.status(400).json({ success: false, message: `Room ${room.roomnumber} is not available (status: ${room.status})` });
    }

    // Check if this room is already assigned to this booking
    const existingAssignment = await client.query(
      'SELECT bookingroomid FROM bookingrooms WHERE bookingid = $1 AND roomid = $2',
      [bookingId, roomId]
    );
    if (existingAssignment.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ success: false, message: `Room ${room.roomnumber} is already assigned to this booking` });
    }

    // Check for date overlap with other bookings on the same room
    const checkIn = booking.checkindate;
    const checkOut = booking.checkoutdate;
    const overlap = await client.query(
      `SELECT b.bookingnumber FROM bookingrooms br
       JOIN bookings b ON b.bookingid = br.bookingid
       WHERE br.roomid = $1
         AND b.bookingid != $2
         AND b.status IN ('Pending', 'Confirmed', 'PendingApproval', 'PaymentPending', 'CheckedIn', 'Checked In')
         AND br.checkindate < $4 AND br.checkoutdate > $3`,
      [roomId, bookingId, checkIn, checkOut]
    );
    if (overlap.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        message: `Room ${room.roomnumber} is already booked for overlapping dates (booking ${overlap.rows[0].bookingnumber})`
      });
    }

    // Calculate rate
    const dailyRate = parseFloat(room.dailyrate) || parseFloat(room.defaulttariff) || 0;
    const nights = Math.ceil((new Date(checkOut).getTime() - new Date(checkIn).getTime()) / (1000 * 60 * 60 * 24)) || 1;
    const roomTotal = dailyRate * nights;

    // Get allocator info from JWT if available
    const authUser = (req as any).user;
    const allocatedBy = authUser?.userId || authUser?.id || null;

    // Insert bookingrooms entry
    await client.query(
      `INSERT INTO bookingrooms (bookingroomid, bookingid, roomid, checkindate, checkoutdate, numberofbeds, dailyrate, totalamount, status, allocatedat, allocatedby, createdat)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, 'Reserved', NOW(), $8, NOW())`,
      [bookingId, roomId, checkIn, checkOut, room.bedcount || 1, dailyRate, roomTotal, allocatedBy]
    );

    // Recalculate total amount on the booking from all assigned rooms
    const totalResult = await client.query(
      'SELECT COALESCE(SUM(totalamount), 0) as total FROM bookingrooms WHERE bookingid = $1',
      [bookingId]
    );
    const newTotal = parseFloat(totalResult.rows[0].total) || 0;
    await client.query('UPDATE bookings SET totalamount = $1, updatedat = NOW() WHERE bookingid = $2', [newTotal, bookingId]);

    await client.query('COMMIT');
    res.json({
      success: true,
      message: `Room ${room.roomnumber} assigned to booking`,
      data: { roomNumber: room.roomnumber, dailyRate, nights, roomTotal, bookingTotal: newTotal }
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error assigning room:', error);
    res.status(500).json({ success: false, message: 'Failed to assign room' });
  } finally {
    client.release();
  }
});

// Remove a room assignment from a booking
app.delete('/api/bookings/:id/rooms/:roomId', requireRole(...STAFF), async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { id: bookingId, roomId } = req.params;

    // Delete the assignment
    const deleteResult = await client.query(
      'DELETE FROM bookingrooms WHERE bookingid = $1 AND roomid = $2 RETURNING bookingroomid',
      [bookingId, roomId]
    );
    if (deleteResult.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Room assignment not found' });
    }

    // Recalculate total amount on the booking
    const totalResult = await client.query(
      'SELECT COALESCE(SUM(totalamount), 0) as total FROM bookingrooms WHERE bookingid = $1',
      [bookingId]
    );
    const newTotal = parseFloat(totalResult.rows[0].total) || 0;
    await client.query('UPDATE bookings SET totalamount = $1, updatedat = NOW() WHERE bookingid = $2', [newTotal, bookingId]);

    await client.query('COMMIT');
    res.json({ success: true, message: 'Room removed from booking', data: { bookingTotal: newTotal } });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error removing room assignment:', error);
    res.status(500).json({ success: false, message: 'Failed to remove room assignment' });
  } finally {
    client.release();
  }
});

// Get rooms assigned to a booking (with details)
app.get('/api/bookings/:id/rooms', requireRole(...STAFF), async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT br.bookingroomid, br.roomid, br.checkindate, br.checkoutdate,
             br.numberofbeds, br.dailyrate, br.totalamount, br.status,
             r.roomnumber, r.floornumber, r.bedcount, r.blockname,
             h.hostelname, h.hostelid, h.hostelcode,
             rt.typename as roomtypename
      FROM bookingrooms br
      JOIN rooms r ON br.roomid = r.roomid
      LEFT JOIN hostels h ON r.hostelid = h.hostelid
      LEFT JOIN roomtypes rt ON r.roomtypeid = rt.roomtypeid
      WHERE br.bookingid = $1
      ORDER BY r.roomnumber
    `, [req.params.id]);
    res.json({ success: true, data: result.rows.map((r: any) => ({
      id: r.bookingroomid, roomId: r.roomid, roomNumber: r.roomnumber,
      floor: r.floornumber, block: r.blockname, bedCount: r.bedcount,
      dailyRate: parseFloat(r.dailyrate) || 0, totalAmount: parseFloat(r.totalamount) || 0,
      status: r.status, hostelName: r.hostelname, hostelId: r.hostelid,
      hostelCode: r.hostelcode, roomTypeName: r.roomtypename,
      checkInDate: r.checkindate, checkOutDate: r.checkoutdate,
    })) });
  } catch (error) { console.error('Error fetching booking rooms:', error); res.status(500).json({ success: false, message: 'Failed to fetch booking rooms' }); }
});

// bookings/my moved before bookings/:id to avoid Express route conflict

app.post('/api/bookings/public', async (req, res) => {
  try {
    const tenantId = await getTenantId(pool);
    const { hostelId, roomId, checkInDate, checkOutDate, guestDetails, bookingDetails, totalAmount, nights } = req.body;

    // Support both nested (frontend PublicBookingPage) and flat (legacy) payload shapes
    const guestEmail = guestDetails?.email || req.body.guestEmail;
    const guestName = guestDetails?.fullName || req.body.guestName;
    const guestPhone = guestDetails
      ? (guestDetails.phoneCountryCode || '') + (guestDetails.phoneNumber || '')
      : req.body.guestPhone || '';
    const purpose = bookingDetails?.purpose || req.body.purpose;
    const numberOfGuests = bookingDetails?.numberOfGuests || req.body.numberOfGuests || 1;
    const department = bookingDetails?.department || req.body.department;

    // Format invitedBy with designation, contact, and email
    const invitedByParts: string[] = [];
    const rawInvitedBy = bookingDetails?.invitedBy || req.body.invitedBy || '';
    if (rawInvitedBy) invitedByParts.push(rawInvitedBy);
    if (bookingDetails?.invitedByDesignation) invitedByParts.push(`(${bookingDetails.invitedByDesignation})`);
    if (bookingDetails?.invitedByContact) invitedByParts.push(`Contact: ${bookingDetails.invitedByContact}`);
    if (bookingDetails?.invitedByEmail) invitedByParts.push(`Email: ${bookingDetails.invitedByEmail}`);
    const invitedBy = invitedByParts.join(' ');

    const bookingNumber = 'BK-' + Date.now().toString(36).toUpperCase();

    // Create or find guest
    let guestId: string | null = null;
    if (guestEmail) {
      const existingGuest = await pool.query('SELECT guestid FROM guests WHERE LOWER(email) = LOWER($1)', [guestEmail]);
      if (existingGuest.rows.length > 0) {
        guestId = existingGuest.rows[0].guestid;
        // Update guest details
        await pool.query(
          `UPDATE guests SET firstname=$1, lastname=$2, phone=$3, idprooftype=$4, idproofnumber=$5,
           address=$6, organization=$7, designation=$8, idproofdocurl=COALESCE($9, idproofdocurl), updatedat=NOW() WHERE guestid=$10`,
          [
            (guestName || '').split(' ')[0] || '',
            (guestName || '').split(' ').slice(1).join(' ') || '',
            guestPhone,
            guestDetails?.idProofType || '',
            guestDetails?.idProofNumber || '',
            guestDetails?.address || '',
            guestDetails?.organization || '',
            guestDetails?.designation || '',
            guestDetails?.idProofDocUrl || null,
            guestId
          ]
        );
      } else {
        const names = (guestName || '').split(' ');
        const guestResult = await pool.query(
          `INSERT INTO guests (guestid, tenantid, firstname, lastname, email, phone, idprooftype, idproofnumber, idproofdocurl, address, organization, designation, createdat)
           VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW()) RETURNING guestid`,
          [
            tenantId, names[0] || '', names.slice(1).join(' ') || '', guestEmail, guestPhone,
            guestDetails?.idProofType || '', guestDetails?.idProofNumber || '',
            guestDetails?.idProofDocUrl || null,
            guestDetails?.address || '', guestDetails?.organization || '', guestDetails?.designation || ''
          ]
        );
        guestId = guestResult.rows[0].guestid;
      }
    }

    // Find a default admin user for bookedbyuserid (required NOT NULL column)
    const adminResult = await pool.query(
      `SELECT u.userid FROM users u
       JOIN userroles ur ON ur.userid = u.userid
       JOIN roles r ON r.roleid = ur.roleid
       WHERE u.isactive = true AND r.rolecode IN ('SUPER_ADMIN', 'TENANT_ADMIN', 'HOSTEL_ADMIN')
       LIMIT 1`
    );
    const bookedByUserId = adminResult.rows[0]?.userid || null;

    // Check for overlapping bookings on the same room
    if (roomId && checkInDate && checkOutDate) {
      const overlap = await pool.query(
        `SELECT b.bookingnumber FROM bookingrooms br
         JOIN bookings b ON b.bookingid = br.bookingid
         WHERE br.roomid = $1
           AND b.status IN ('Pending', 'Confirmed', 'PendingApproval', 'CheckedIn', 'Checked In')
           AND br.checkindate < $3 AND br.checkoutdate > $2`,
        [roomId, checkInDate, checkOutDate]
      );
      if (overlap.rows.length > 0) {
        return res.status(409).json({
          success: false,
          message: 'This room is already booked for the selected dates. Please choose different dates or another room.'
        });
      }
    }

    // Auto-calculate tariff from room type if totalAmount is missing
    let finalAmount = totalAmount || 0;
    let dailyRate = 0;
    if (roomId) {
      const roomInfo = await pool.query(
        'SELECT rt.defaulttariff FROM rooms r JOIN roomtypes rt ON r.roomtypeid = rt.roomtypeid WHERE r.roomid = $1',
        [roomId]
      );
      dailyRate = parseFloat(roomInfo.rows[0]?.defaulttariff) || 0;
      if (!finalAmount && dailyRate > 0 && nights > 0) {
        finalAmount = dailyRate * nights;
      }
    }

    // Resolve faculty email to user ID if provided; falls back to bookedByUserId (NOT NULL column)
    let resolvedInvitedByUserId = bookedByUserId;
    const invitedByEmail = bookingDetails?.invitedByEmail;
    if (invitedByEmail) {
      const facultyResult = await pool.query(
        'SELECT userid FROM users WHERE LOWER(email) = LOWER($1) AND isactive = true LIMIT 1',
        [invitedByEmail]
      );
      if (facultyResult.rows.length > 0) {
        resolvedInvitedByUserId = facultyResult.rows[0].userid;
      }
    }

    // Create booking
    const result = await pool.query(
      `INSERT INTO bookings (bookingid, tenantid, bookingnumber, bookingtype, guestid, bookedbyuserid, invitedbyuserid, checkindate, checkoutdate,
       purpose, numberofguests, department, invitedby, specialrequests, totalamount, status, createdat)
       VALUES (gen_random_uuid(), $1, $2, 'Guest', $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'Pending', NOW()) RETURNING *`,
      [tenantId, bookingNumber, guestId, bookedByUserId, resolvedInvitedByUserId, checkInDate, checkOutDate, purpose, numberOfGuests, department, invitedBy,
       bookingDetails?.specialRequests || '', finalAmount]
    );
    const b = result.rows[0];

    // Create bookingrooms entry if a room was selected
    if (roomId && b.bookingid) {
      await pool.query(
        `INSERT INTO bookingrooms (bookingroomid, bookingid, roomid, checkindate, checkoutdate, numberofbeds, dailyrate, totalamount, status)
         VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, 'Reserved')`,
        [b.bookingid, roomId, checkInDate, checkOutDate, numberOfGuests, dailyRate, finalAmount]
      );
    }

    // Create notifications for approval workflow
    // TODO(normal-message): Send normal message to approvers about APPROVAL_REQUIRED (public booking)
    const publicOrigin = req.headers.origin || (req.headers.host ? `${req.protocol}://${req.headers.host}` : '');
    try {
      await createNotificationsForBooking(
        pool, b.bookingid, b.bookingnumber, hostelId,
        guestName || '', purpose || '', checkInDate, checkOutDate,
        guestDetails?.organization || '', publicOrigin
      );
    } catch (notifErr) {
      console.error('Non-fatal: failed to create notifications for public booking', notifErr);
    }

    // Send token-based approval email to non-system inviting staff (public booking)
    if (invitedByEmail && resolvedInvitedByUserId === bookedByUserId) {
      try {

        const approvalToken = crypto.randomBytes(32).toString('hex');
        const inviterName = bookingDetails?.invitedBy || invitedBy || '';
        await pool.query(`
          INSERT INTO approvalactiontokens (token, bookingid, approveruserid, approvername, approveremail, expirydate)
          VALUES ($1, $2, NULL, $3, $4, NOW() + INTERVAL '48 hours')
        `, [approvalToken, b.bookingid, inviterName, invitedByEmail]);

        const approveUrl = publicOrigin ? `${publicOrigin}/approve-booking/${approvalToken}?action=approve` : `/approve-booking/${approvalToken}?action=approve`;
        const rejectUrl = publicOrigin ? `${publicOrigin}/approve-booking/${approvalToken}?action=reject` : `/approve-booking/${approvalToken}?action=reject`;

        const hostelNameRes = await pool.query('SELECT hostelname FROM hostels WHERE hostelid = $1', [hostelId]);
        const hostelNameVal = hostelNameRes.rows[0]?.hostelname || '';
        const configRes = await pool.query('SELECT configkey, configvalue FROM systemconfigurations');
        const cfgs: Record<string, string> = {};
        for (const r of configRes.rows) cfgs[r.configkey] = r.configvalue || '';
        const instName = cfgs['institution_name'] || 'Guest House Management';

        const htmlBody = generateApprovalEmailHTML(approveUrl, rejectUrl, {
          bookingNumber: b.bookingnumber, guestName: guestName || '',
          checkInDate, checkOutDate,
          purpose: purpose || 'Not specified',
          organization: guestDetails?.organization || 'Not specified',
          hostelName: hostelNameVal, approverName: inviterName,
        }, instName);

        // TODO(normal-message): Send normal message to non-system inviter about approval request (public booking)
        await insertEmailNotification(
          pool, tenantId, null, invitedByEmail,
          `Approval Required - Booking ${b.bookingnumber}`,
          `A new booking ${b.bookingnumber} for ${guestName || ''} requires your approval. Please click the link in the HTML version of this email to approve or reject.`,
          htmlBody, b.bookingid
        );
        console.log(`[ApprovalToken] Queued token-based approval email to non-system inviter (public): ${invitedByEmail}`);
      } catch (tokenErr) {
        console.error('Non-fatal: failed to send token-based approval email to inviter (public)', tokenErr);
      }
    }

    // Guest confirmation + Admin FYI (non-critical)
    const pubNotifVars = {
      BookingNumber: b.bookingnumber,
      GuestName: guestName || '',
      Purpose: purpose || '',
      CheckInDate: checkInDate ? new Date(checkInDate).toLocaleDateString() : '',
      CheckOutDate: checkOutDate ? new Date(checkOutDate).toLocaleDateString() : '',
      Organization: guestDetails?.organization || '',
      BookingStatusUrl: publicOrigin ? `${publicOrigin}/booking-status?ref=${b.bookingnumber}` : '',
    };
    try {
      // TODO(normal-message): Send normal message to guest about BOOKING_PENDING (public booking)
      if (guestEmail || guestPhone) {
        await sendGuestNotification(pool, 'BOOKING_PENDING', { email: guestEmail, phone: guestPhone || undefined }, b.bookingid, pubNotifVars);
      }
      // TODO(normal-message): Send normal message to admins about BOOKING_RECEIVED (public booking)
      await sendAdminFYINotification(pool, b.bookingid, b.bookingnumber, hostelId, pubNotifVars);
    } catch (notifErr) {
      console.error('Non-fatal: failed to send guest/admin notifications for public booking', notifErr);
    }

    res.status(201).json({ success: true, bookingNumber: b.bookingnumber, data: { id: b.bookingid, bookingNumber: b.bookingnumber, status: b.status } });
  } catch (error) { console.error('Error creating public booking:', error); res.status(500).json({ success: false, message: 'Failed to create booking' }); }
});

app.post('/api/bookings/calculate-cost', async (req, res) => {
  try {
    const { hostelId, roomTypeId, checkInDate, checkOutDate, numberOfGuests } = req.body;
    const checkIn = new Date(checkInDate); const checkOut = new Date(checkOutDate);
    const nights = Math.max(1, Math.ceil((checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60 * 24)));
    let rate = 0;
    if (roomTypeId) {
      const rt = await pool.query('SELECT defaulttariff FROM roomtypes WHERE roomtypeid = $1', [roomTypeId]);
      rate = parseFloat(rt.rows[0]?.defaulttariff) || 0;
    }
    const totalAmount = rate * nights * (numberOfGuests || 1);
    res.json({ success: true, data: { totalAmount, breakdown: [{ description: `${nights} night(s) x ${numberOfGuests || 1} guest(s)`, rate, amount: totalAmount }] } });
  } catch (error) { console.error('Error calculating cost:', error); res.status(500).json({ success: false, message: 'Failed to calculate cost' }); }
});

// =============================================================================
// CONFIG ENDPOINTS (roles, upload-logo)
// =============================================================================

app.get('/api/config/roles', async (req, res) => {
  try {
    const tenantId = await getTenantId(pool);
    const result = await pool.query(
      `SELECT roleid, rolecode, rolename, description FROM roles WHERE tenantid = $1 AND issystemrole = true ORDER BY rolename`, [tenantId]
    );
    res.json({ success: true, data: result.rows.map((r: any) => ({
      id: r.roleid, code: r.rolecode, name: r.rolename, description: r.description,
    })) });
  } catch (error) { console.error('Error fetching roles:', error); res.status(500).json({ success: false, message: 'Failed to fetch roles' }); }
});

app.post('/api/config/upload-logo', requireRole(...ADMIN), imageUpload.single('logo'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'No logo file provided' });
    // Convert to base64 data URL and store in tenant
    const base64 = req.file.buffer.toString('base64');
    const dataUrl = `data:${req.file.mimetype};base64,${base64}`;
    const tenantId = await getTenantId(pool);
    await pool.query('UPDATE tenants SET logourl = $1, updatedat = NOW() WHERE tenantid = $2', [dataUrl, tenantId]);
    res.json({ success: true, data: { logoUrl: dataUrl } });
  } catch (error) { console.error('Error uploading logo:', error); res.status(500).json({ success: false, message: 'Failed to upload logo' }); }
});

// =============================================================================
// ID PROOF UPLOAD ENDPOINT (public — used by guest booking form)
// =============================================================================

app.post('/api/upload/id-proof', idProofUpload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file provided. Accepted formats: JPEG, PNG, WebP, PDF (max 5MB).' });

    // Try Replit Object Storage first
    try {
      const oss = new ObjectStorageService();
      const uploadURL = await oss.getObjectEntityUploadURL();
      // PUT the file buffer to the presigned URL
      const putRes = await fetch(uploadURL, {
        method: 'PUT',
        headers: { 'Content-Type': req.file.mimetype },
        body: req.file.buffer,
      });
      if (putRes.ok) {
        const objectPath = oss.normalizeObjectEntityPath(uploadURL);
        return res.json({ url: objectPath });
      }
    } catch (_e) {
      // Object Storage not available (e.g. local dev) — fall back to base64
    }

    // Fallback: convert to base64 data URL
    const base64 = req.file.buffer.toString('base64');
    const dataUrl = `data:${req.file.mimetype};base64,${base64}`;
    res.json({ url: dataUrl });
  } catch (error) {
    console.error('Error uploading ID proof:', error);
    res.status(500).json({ error: 'Failed to upload file' });
  }
});

// =============================================================================
// REPORTS ENDPOINTS
// =============================================================================

app.get('/api/reports/dashboard', requireRole(...HOSTEL_MGMT), async (req, res) => {
  try {
    const tenantId = await getTenantId(pool);
    const { startDate, endDate, hostelId } = req.query;
    let hostelFilter = ''; const params: any[] = [tenantId];
    if (hostelId) { params.push(hostelId); hostelFilter = ` AND b.hostelid = $${params.length}`; }

    const bookings = await pool.query(
      `SELECT COUNT(*) as total,
              COUNT(*) FILTER (WHERE status = 'Confirmed') as confirmed,
              COUNT(*) FILTER (WHERE status IN ('Pending', 'PendingApproval')) as pending,
              COUNT(*) FILTER (WHERE status = 'Cancelled') as cancelled,
              COUNT(*) FILTER (WHERE status = 'CheckedIn') as checkedin,
              COUNT(*) FILTER (WHERE status = 'CheckedOut') as checkedout
       FROM bookings b WHERE b.tenantid = $1${hostelFilter}`, params
    );
    const revenue = await pool.query(
      `SELECT COALESCE(SUM(p.amount), 0) as total
       FROM payments p JOIN bookings b ON p.bookingid = b.bookingid
       WHERE p.tenantid = $1 AND p.status = 'Completed'${hostelFilter}`, params
    );
    const b = bookings.rows[0];
    res.json({ success: true, data: {
      totalBookings: parseInt(b.total), confirmed: parseInt(b.confirmed),
      pending: parseInt(b.pending), cancelled: parseInt(b.cancelled),
      checkedIn: parseInt(b.checkedin), checkedOut: parseInt(b.checkedout),
      totalRevenue: parseFloat(revenue.rows[0].total),
    }});
  } catch (error) { console.error('Error fetching report dashboard:', error); res.status(500).json({ success: false, message: 'Failed to fetch report' }); }
});

app.get('/api/reports/occupancy/trend', requireRole(...HOSTEL_MGMT), async (req, res) => {
  try {
    const tenantId = await getTenantId(pool);
    const { hostelId } = req.query;
    let filter = ''; const params: any[] = [tenantId];
    if (hostelId) { params.push(hostelId); filter = ` AND r.hostelid = $${params.length}`; }
    const result = await pool.query(
      `SELECT h.hostelname, COUNT(r.roomid) as totalrooms,
              SUM(r.bedcount) as totalbeds, SUM(r.currentoccupancy) as occupied
       FROM rooms r JOIN hostels h ON r.hostelid = h.hostelid
       WHERE r.tenantid = $1${filter}
       GROUP BY h.hostelid, h.hostelname ORDER BY h.hostelname`, params
    );
    res.json({ success: true, data: result.rows.map((r: any) => ({
      hostelName: r.hostelname, totalRooms: parseInt(r.totalrooms),
      totalBeds: parseInt(r.totalbeds), occupied: parseInt(r.occupied),
      occupancyRate: parseInt(r.totalbeds) > 0 ? Math.round(parseInt(r.occupied) / parseInt(r.totalbeds) * 100) : 0,
    })) });
  } catch (error) { console.error('Error fetching occupancy trend:', error); res.status(500).json({ success: false, message: 'Failed to fetch occupancy trend' }); }
});

app.get('/api/reports/revenue', requireRole(...HOSTEL_MGMT), async (req, res) => {
  try {
    const tenantId = await getTenantId(pool);
    const byMethod = await pool.query(
      `SELECT COALESCE(SUM(amount), 0) as total,
              paymentmethod, COUNT(*) as count
       FROM payments WHERE tenantid = $1 AND status = 'Completed'
       GROUP BY paymentmethod`, [tenantId]
    );
    const total = byMethod.rows.reduce((s: number, r: any) => s + parseFloat(r.total), 0);

    // Monthly revenue trend (last 6 months from bookings totalamount)
    const monthlyTrend = await pool.query(
      `SELECT to_char(date_trunc('month', b.createdat), 'Mon') as month,
              EXTRACT(YEAR FROM b.createdat) as year,
              EXTRACT(MONTH FROM b.createdat) as monthnum,
              COUNT(*) as bookings,
              COALESCE(SUM(b.totalamount), 0) as revenue
       FROM bookings b
       WHERE b.tenantid = $1
         AND b.createdat >= date_trunc('month', CURRENT_DATE) - INTERVAL '5 months'
         AND b.status NOT IN ('Cancelled', 'Rejected')
       GROUP BY date_trunc('month', b.createdat), to_char(date_trunc('month', b.createdat), 'Mon'), EXTRACT(YEAR FROM b.createdat), EXTRACT(MONTH FROM b.createdat)
       ORDER BY year, monthnum`, [tenantId]
    );

    // Today's revenue
    const todayRevenue = await pool.query(
      `SELECT COALESCE(SUM(totalamount), 0) as total
       FROM bookings WHERE tenantid = $1 AND DATE(createdat) = CURRENT_DATE
         AND status NOT IN ('Cancelled', 'Rejected')`, [tenantId]
    );

    res.json({ success: true, data: {
      totalRevenue: total,
      todayRevenue: parseFloat(todayRevenue.rows[0].total),
      byMethod: byMethod.rows.map((r: any) => ({
        method: r.paymentmethod, total: parseFloat(r.total), count: parseInt(r.count),
      })),
      monthlyTrend: monthlyTrend.rows.map((r: any) => ({
        month: r.month, revenue: parseFloat(r.revenue), bookings: parseInt(r.bookings),
      })),
    }});
  } catch (error) { console.error('Error fetching revenue report:', error); res.status(500).json({ success: false, message: 'Failed to fetch revenue report' }); }
});

app.get('/api/reports/bookings/by-department', requireRole(...HOSTEL_MGMT), async (req, res) => {
  try {
    const tenantId = await getTenantId(pool);
    const result = await pool.query(
      `SELECT COALESCE(department, 'Unknown') as department, COUNT(*) as count,
              COALESCE(SUM(totalamount), 0) as total
       FROM bookings WHERE tenantid = $1
       GROUP BY department ORDER BY count DESC`, [tenantId]
    );
    res.json({ success: true, data: result.rows.map((r: any) => ({
      department: r.department, bookingCount: parseInt(r.count), totalAmount: parseFloat(r.total),
    })) });
  } catch (error) { console.error('Error fetching department report:', error); res.status(500).json({ success: false, message: 'Failed to fetch department report' }); }
});

app.get('/api/reports/export/:reportType', requireRole(...HOSTEL_MGMT), async (req, res) => {
  try {
    const tenantId = await getTenantId(pool);
    const reportType = req.params.reportType;
    let csvRows: string[] = [];

    if (reportType === 'bookings') {
      csvRows.push('Booking Number,Status,Guest Name,Guest Email,Hostel,Check-in,Check-out,Guests,Department,Purpose,Amount,Payment Status,Created');
      const result = await pool.query(
        `SELECT b.bookingnumber, b.status, g.firstname, g.lastname, g.email,
                b.checkindate, b.checkoutdate, b.numberofguests, b.department,
                b.purpose, b.totalamount, b.paymentstatus, b.createdat,
                COALESCE((SELECT string_agg(DISTINCT h.hostelname, ', ') FROM bookingrooms br JOIN rooms r ON br.roomid = r.roomid JOIN hostels h ON r.hostelid = h.hostelid WHERE br.bookingid = b.bookingid), '') as hostelname
         FROM bookings b LEFT JOIN guests g ON b.guestid = g.guestid
         WHERE b.tenantid = $1 ORDER BY b.createdat DESC`, [tenantId]
      );
      for (const r of result.rows) {
        const escape = (v: any) => `"${String(v || '').replace(/"/g, '""')}"`;
        csvRows.push([
          escape(r.bookingnumber), escape(r.status),
          escape(`${r.firstname || ''} ${r.lastname || ''}`.trim()),
          escape(r.email), escape(r.hostelname),
          escape(r.checkindate ? new Date(r.checkindate).toISOString().split('T')[0] : ''),
          escape(r.checkoutdate ? new Date(r.checkoutdate).toISOString().split('T')[0] : ''),
          r.numberofguests || 1, escape(r.department), escape(r.purpose),
          r.totalamount || 0, escape(r.paymentstatus),
          escape(r.createdat ? new Date(r.createdat).toISOString().split('T')[0] : ''),
        ].join(','));
      }
    } else if (reportType === 'revenue') {
      csvRows.push('Month,Bookings,Revenue');
      const result = await pool.query(
        `SELECT to_char(date_trunc('month', b.createdat), 'Mon YYYY') as month,
                COUNT(*) as bookings, COALESCE(SUM(b.totalamount), 0) as revenue
         FROM bookings b WHERE b.tenantid = $1 AND b.status NOT IN ('Cancelled', 'Rejected')
         GROUP BY date_trunc('month', b.createdat), to_char(date_trunc('month', b.createdat), 'Mon YYYY')
         ORDER BY date_trunc('month', b.createdat)`, [tenantId]
      );
      for (const r of result.rows) {
        csvRows.push(`"${r.month}",${r.bookings},${parseFloat(r.revenue).toFixed(2)}`);
      }
    } else if (reportType === 'occupancy') {
      csvRows.push('Hostel,Total Rooms,Total Beds,Occupied,Occupancy Rate %');
      const result = await pool.query(
        `SELECT h.hostelname, COUNT(r.roomid) as totalrooms,
                SUM(r.bedcount) as totalbeds, SUM(r.currentoccupancy) as occupied
         FROM rooms r JOIN hostels h ON r.hostelid = h.hostelid
         WHERE r.tenantid = $1 GROUP BY h.hostelid, h.hostelname ORDER BY h.hostelname`, [tenantId]
      );
      for (const r of result.rows) {
        const rate = parseInt(r.totalbeds) > 0 ? Math.round(parseInt(r.occupied) / parseInt(r.totalbeds) * 100) : 0;
        csvRows.push(`"${r.hostelname}",${r.totalrooms},${r.totalbeds},${r.occupied},${rate}`);
      }
    } else if (reportType === 'departments') {
      csvRows.push('Department,Bookings,Total Amount');
      const result = await pool.query(
        `SELECT COALESCE(department, 'Unknown') as department, COUNT(*) as count,
                COALESCE(SUM(totalamount), 0) as total
         FROM bookings WHERE tenantid = $1 GROUP BY department ORDER BY count DESC`, [tenantId]
      );
      for (const r of result.rows) {
        csvRows.push(`"${r.department}",${r.count},${parseFloat(r.total).toFixed(2)}`);
      }
    } else {
      return res.status(400).json({ success: false, message: `Unknown report type: ${reportType}` });
    }

    const csv = csvRows.join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${reportType}-report-${new Date().toISOString().split('T')[0]}.csv"`);
    res.send(csv);
  } catch (error) { console.error('Error exporting report:', error); res.status(500).json({ success: false, message: 'Export failed' }); }
});

// =============================================================================
// PAYMENTS ENDPOINTS
// =============================================================================

app.get('/api/payments', async (req, res) => {
  try {
    const tenantId = await getTenantId(pool);
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 20;
    const offset = (page - 1) * pageSize;
    const countResult = await pool.query('SELECT COUNT(*) as total FROM payments WHERE tenantid = $1', [tenantId]);
    const result = await pool.query(
      `SELECT p.*, b.bookingnumber FROM payments p
       LEFT JOIN bookings b ON p.bookingid = b.bookingid
       WHERE p.tenantid = $1 ORDER BY p.createdat DESC LIMIT $2 OFFSET $3`,
      [tenantId, pageSize, offset]
    );
    res.json({ success: true, data: result.rows.map((p: any) => ({
      id: p.paymentid, bookingId: p.bookingid, bookingNumber: p.bookingnumber,
      paymentNumber: p.paymentnumber, amount: p.amount, paymentMethod: p.paymentmethod,
      transactionId: p.transactionid, status: p.status, createdAt: p.createdat,
    })), pagination: { totalItems: parseInt(countResult.rows[0].total), pageNumber: page, pageSize, totalPages: Math.ceil(parseInt(countResult.rows[0].total) / pageSize) } });
  } catch (error) { console.error('Error fetching payments:', error); res.status(500).json({ success: false, message: 'Failed to fetch payments' }); }
});

app.get('/api/payments/:id', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT p.*, b.bookingnumber FROM payments p
       LEFT JOIN bookings b ON p.bookingid = b.bookingid
       WHERE p.paymentid = $1`, [req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Payment not found' });
    const p = result.rows[0];
    res.json({ success: true, data: {
      id: p.paymentid, bookingId: p.bookingid, bookingNumber: p.bookingnumber,
      paymentNumber: p.paymentnumber, amount: p.amount, paymentMethod: p.paymentmethod,
      transactionId: p.transactionid, status: p.status, createdAt: p.createdat, completedAt: p.completedat,
    }});
  } catch (error) { console.error('Error fetching payment:', error); res.status(500).json({ success: false, message: 'Failed to fetch payment' }); }
});

app.get('/api/payments/:id/receipt', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT p.*, b.bookingnumber, b.checkindate, b.checkoutdate, b.purpose,
              g.firstname as guestfirst, g.lastname as guestlast, g.email as guestemail,
              h.hostelname
       FROM payments p
       LEFT JOIN bookings b ON p.bookingid = b.bookingid
       LEFT JOIN guests g ON b.guestid = g.guestid
       LEFT JOIN hostels h ON b.hostelid = h.hostelid
       WHERE p.paymentid = $1`, [req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Payment not found' });
    const p = result.rows[0];
    res.json({ success: true, data: {
      paymentNumber: p.paymentnumber, amount: p.amount, paymentMethod: p.paymentmethod,
      transactionId: p.transactionid, status: p.status, paidAt: p.completedat,
      booking: { bookingNumber: p.bookingnumber, checkIn: p.checkindate, checkOut: p.checkoutdate, purpose: p.purpose, hostelName: p.hostelname },
      guest: p.guestfirst ? { name: `${p.guestfirst} ${p.guestlast}`.trim(), email: p.guestemail } : null,
    }});
  } catch (error) { console.error('Error fetching receipt:', error); res.status(500).json({ success: false, message: 'Failed to fetch receipt' }); }
});

app.post('/api/payments/initiate', async (req, res) => {
  try {
    const tenantId = await getTenantId(pool);
    const { bookingId, amount, paymentMethod } = req.body;
    const paymentNumber = 'PAY-' + Date.now().toString(36).toUpperCase();
    const result = await pool.query(
      `INSERT INTO payments (paymentid, tenantid, bookingid, paymentnumber, amount, paymentmethod, status, createdat)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, 'Pending', NOW()) RETURNING *`,
      [tenantId, bookingId, paymentNumber, amount, paymentMethod || 'Online']
    );
    const p = result.rows[0];
    res.status(201).json({ success: true, data: { id: p.paymentid, paymentNumber: p.paymentnumber, amount: p.amount, status: 'Pending' } });
  } catch (error) { console.error('Error initiating payment:', error); res.status(500).json({ success: false, message: 'Failed to initiate payment' }); }
});

app.get('/api/payments/verify/:paymentId', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM payments WHERE paymentid = $1', [req.params.paymentId]);
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Payment not found' });
    res.json({ success: true, data: { id: result.rows[0].paymentid, status: result.rows[0].status, verified: result.rows[0].status === 'Completed' } });
  } catch (error) { console.error('Error verifying payment:', error); res.status(500).json({ success: false, message: 'Failed to verify payment' }); }
});

app.get('/api/payments/booking/:bookingId', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT * FROM payments WHERE bookingid = $1 ORDER BY createdat DESC`, [req.params.bookingId]
    );
    res.json({ success: true, data: result.rows.map((p: any) => ({
      id: p.paymentid, paymentNumber: p.paymentnumber, amount: p.amount,
      paymentMethod: p.paymentmethod, status: p.status, createdAt: p.createdat,
    })) });
  } catch (error) { console.error('Error fetching booking payments:', error); res.status(500).json({ success: false, message: 'Failed to fetch payments' }); }
});

app.get('/api/notifications', async (req, res) => {
  try {
    const userId = req.query.userId as string;
    if (!userId) {
      return res.status(400).json({ error: 'User ID is required' });
    }

    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 20;
    const offset = (page - 1) * pageSize;
    const filter = req.query.filter as string || ''; // 'unread' or ''

    const conditions = ['n.recipientuserid = $1'];
    const params: any[] = [userId];
    if (filter === 'unread') {
      conditions.push('n.readat IS NULL');
    }
    const whereClause = 'WHERE ' + conditions.join(' AND ');

    const countResult = await pool.query(
      `SELECT COUNT(*) as total FROM notifications n ${whereClause}`, params
    );
    const total = parseInt(countResult.rows[0].total);

    const dataParams = [...params, pageSize, offset];
    const result = await pool.query(`
      SELECT
        n.notificationid as id,
        n.subject as title,
        n.body as message,
        n.referencetype as type,
        n.referenceid as bookingid,
        n.readat,
        n.createdat,
        n.status,
        b.bookingnumber
      FROM notifications n
      LEFT JOIN bookings b ON n.referenceid = b.bookingid
      ${whereClause}
      ORDER BY n.createdat DESC
      LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}
    `, dataParams);

    // Return array directly for backward compatibility (bell icon), but include pagination header
    if (!req.query.page) {
      // Legacy: no page param = bell icon dropdown, return raw array
      res.json(result.rows);
    } else {
      res.json({
        success: true,
        data: result.rows,
        pagination: { totalItems: total, currentPage: page, pageSize, totalPages: Math.ceil(total / pageSize) },
      });
    }
  } catch (error) {
    console.error('Error fetching notifications:', error);
    res.status(500).json({ error: 'Failed to fetch notifications' });
  }
});

app.patch('/api/notifications/:id/read', async (req, res) => {
  try {
    await pool.query(
      'UPDATE notifications SET readat = NOW() WHERE notificationid = $1',
      [req.params.id]
    );
    res.json({ success: true });
  } catch (error) {
    console.error('Error marking notification as read:', error);
    res.status(500).json({ error: 'Failed to mark notification as read' });
  }
});

app.patch('/api/notifications/mark-all-read', async (req, res) => {
  try {
    const { userId } = req.body;
    await pool.query(
      'UPDATE notifications SET readat = NOW() WHERE recipientuserid = $1 AND readat IS NULL',
      [userId]
    );
    res.json({ success: true });
  } catch (error) {
    console.error('Error marking all notifications as read:', error);
    res.status(500).json({ error: 'Failed to mark all notifications as read' });
  }
});

app.delete('/api/notifications/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM notifications WHERE notificationid = $1', [req.params.id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting notification:', error);
    res.status(500).json({ error: 'Failed to delete notification' });
  }
});

app.get('/api/notification-templates', requireRole(...HOSTEL_MGMT), async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        templateid as id,
        templatecode as code,
        templatename as name,
        channel,
        subject,
        body,
        isactive as active
      FROM notificationtemplates
      ORDER BY templatecode
    `);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching notification templates:', error);
    res.status(500).json({ error: 'Failed to fetch notification templates' });
  }
});

app.put('/api/notification-templates/:id', requireRole(...HOSTEL_MGMT), async (req, res) => {
  try {
    const { name, subject, body, active } = req.body;
    const result = await pool.query(`
      UPDATE notificationtemplates 
      SET templatename = $1, subject = $2, body = $3, isactive = $4, updatedat = NOW()
      WHERE templateid = $5
      RETURNING templateid as id, templatecode as code, templatename as name, channel, subject, body, isactive as active
    `, [name, subject, body, active, req.params.id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Template not found' });
    }
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Error updating notification template:', error);
    res.status(500).json({ error: 'Failed to update notification template' });
  }
});

// --- Event Notification Helper ---
// Creates InApp notifications for hostel staff (admin, warden, caretaker) and optionally the inviting user.
// Used for check-in, check-out, and payment-completed events.
async function createEventNotifications(
  bookingId: string,
  eventType: 'CheckIn' | 'CheckOut' | 'PaymentCompleted',
) {
  try {
    const tenantId = await getTenantId(pool);

    // Fetch booking + guest + hostel details in one query
    const bookingResult = await pool.query(`
      SELECT b.bookingnumber, b.checkindate, b.checkoutdate, b.totalamount, b.invitedbyuserid,
             g.firstname, g.lastname,
             r.hostelid, h.hostelname
      FROM bookings b
      LEFT JOIN guests g ON b.guestid = g.guestid
      LEFT JOIN bookingrooms br ON b.bookingid = br.bookingid
      LEFT JOIN rooms r ON br.roomid = r.roomid
      LEFT JOIN hostels h ON r.hostelid = h.hostelid
      WHERE b.bookingid = $1
      LIMIT 1
    `, [bookingId]);

    if (bookingResult.rows.length === 0) return;
    const bk = bookingResult.rows[0];
    const guestName = `${bk.firstname || ''} ${bk.lastname || ''}`.trim() || 'Guest';
    const hostelId = bk.hostelid;

    // Build subject + body per event type
    let subject = '';
    let body = '';
    const checkin = bk.checkindate ? new Date(bk.checkindate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
    const checkout = bk.checkoutdate ? new Date(bk.checkoutdate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

    if (eventType === 'CheckIn') {
      subject = `Guest Checked In - ${bk.bookingnumber}`;
      body = `${guestName} has checked in for booking ${bk.bookingnumber} at ${bk.hostelname || 'hostel'}. Stay: ${checkin} to ${checkout}.`;
    } else if (eventType === 'CheckOut') {
      subject = `Guest Checked Out - ${bk.bookingnumber}`;
      body = `${guestName} has checked out for booking ${bk.bookingnumber} at ${bk.hostelname || 'hostel'}.`;
    } else if (eventType === 'PaymentCompleted') {
      const amount = bk.totalamount ? `Rs. ${Number(bk.totalamount).toLocaleString('en-IN')}` : '';
      subject = `Payment Received - ${bk.bookingnumber}`;
      body = `Payment of ${amount} received for booking ${bk.bookingnumber}. Guest: ${guestName}, ${bk.hostelname || 'hostel'}. Stay: ${checkin} to ${checkout}. Please prepare arrangements.`;
    }

    // Find hostel staff: HOSTEL_ADMIN, WARDEN, CARETAKER assigned to this hostel
    const recipientIds: string[] = [];

    if (hostelId) {
      // Users assigned via hostelwardens table
      const wardensResult = await pool.query(
        `SELECT DISTINCT u.userid FROM hostelwardens hw JOIN users u ON hw.userid = u.userid WHERE hw.hostelid = $1 AND u.isactive = true`,
        [hostelId]
      );
      for (const row of wardensResult.rows) recipientIds.push(row.userid);

      // Users with hostelid directly set (hostel admins)
      const hostelUsersResult = await pool.query(
        `SELECT DISTINCT u.userid FROM users u
         JOIN userroles ur ON u.userid = ur.userid
         JOIN roles r ON ur.roleid = r.roleid
         WHERE u.hostelid = $1 AND u.isactive = true AND r.rolecode IN ('HOSTEL_ADMIN', 'WARDEN', 'CARETAKER')`,
        [hostelId]
      );
      for (const row of hostelUsersResult.rows) {
        if (!recipientIds.includes(row.userid)) recipientIds.push(row.userid);
      }
    }

    // Also notify TENANT_ADMIN (accounts/admin)
    const adminResult = await pool.query(
      `SELECT DISTINCT u.userid FROM users u
       JOIN userroles ur ON u.userid = ur.userid
       JOIN roles r ON ur.roleid = r.roleid
       WHERE u.isactive = true AND r.rolecode = 'TENANT_ADMIN'`
    );
    for (const row of adminResult.rows) {
      if (!recipientIds.includes(row.userid)) recipientIds.push(row.userid);
    }

    // Also notify inviting faculty if present
    if (bk.invitedbyuserid && !recipientIds.includes(bk.invitedbyuserid)) {
      recipientIds.push(bk.invitedbyuserid);
    }

    // Determine notification type for preferences check
    const notifType = eventType === 'PaymentCompleted' ? 'PAYMENT' : 'CHECKIN_CHECKOUT';

    // Insert notifications + queue email + SSE broadcast
    for (const userId of recipientIds) {
      await pool.query(`
        INSERT INTO notifications (
          notificationid, tenantid, channel, recipientuserid,
          subject, body, referencetype, referenceid, status, createdat
        ) VALUES (
          gen_random_uuid(), $1, 'InApp', $2,
          $3, $4, 'Booking', $5, 'Sent', NOW()
        )
      `, [tenantId, userId, subject, body, bookingId]);

      // SSE broadcast
      broadcastToUser(userId, 'notification', { type: eventType.toLowerCase(), bookingId, subject, body });

      // Queue email if user has it enabled
      const userInfoResult = await pool.query('SELECT email, phone FROM users WHERE userid = $1', [userId]);
      const userEmail = userInfoResult.rows[0]?.email;
      const userPhone = userInfoResult.rows[0]?.phone;
      if (userEmail && await isChannelEnabledForUser(userId, notifType, 'Email')) {
        await pool.query(`
          INSERT INTO notifications (
            notificationid, tenantid, channel, recipientuserid, recipientemail,
            subject, body, referencetype, referenceid, status, createdat
          ) VALUES (
            gen_random_uuid(), $1, 'Email', $2, $3,
            $4, $5, 'Booking', $6, 'Pending', NOW()
          )
        `, [tenantId, userId, userEmail, subject, body, bookingId]);
      }

      // Queue SMS if user has it enabled and has a phone number
      if (userPhone && await isChannelEnabledForUser(userId, notifType, 'SMS')) {
        await pool.query(`
          INSERT INTO notifications (
            notificationid, tenantid, channel, recipientuserid, recipientphone,
            body, referencetype, referenceid, status, createdat
          ) VALUES (
            gen_random_uuid(), $1, 'SMS', $2, $3,
            $4, 'Booking', $5, 'Pending', NOW()
          )
        `, [tenantId, userId, userPhone, body, bookingId]);
      }
    }

    console.log(`Created ${recipientIds.length} ${eventType} notifications for booking ${bk.bookingnumber}`);
  } catch (error) {
    // Non-critical: log but don't fail the parent operation
    console.error(`Error creating ${eventType} notifications:`, error);
  }
}

// Check once at startup whether htmlbody column exists, cache the result
let _htmlBodyColumnExists: boolean | null = null;
async function hasHtmlBodyColumn(db: any): Promise<boolean> {
  if (_htmlBodyColumnExists !== null) return _htmlBodyColumnExists;
  try {
    const r = await db.query(
      "SELECT 1 FROM information_schema.columns WHERE table_name='notifications' AND column_name='htmlbody' LIMIT 1"
    );
    _htmlBodyColumnExists = r.rows.length > 0;
  } catch {
    _htmlBodyColumnExists = false;
  }
  return _htmlBodyColumnExists;
}

// Insert an InApp notification + SSE broadcast — reusable helper
async function insertInAppNotification(
  db: any, tenantId: string, userId: string,
  subject: string, body: string, bookingId: string,
  referenceType: string = 'Booking'
) {
  await db.query(`
    INSERT INTO notifications (
      notificationid, tenantid, channel, recipientuserid,
      subject, body, referencetype, referenceid, status, createdat
    ) VALUES (
      gen_random_uuid(), $1, 'InApp', $2,
      $3, $4, $5, $6, 'Sent', NOW()
    )
  `, [tenantId, userId, subject, body, referenceType, bookingId]);

  broadcastToUser(userId, 'notification', { type: referenceType.toLowerCase(), bookingId, subject, body });
}

// Insert an email notification — uses htmlbody column if it exists, skips it otherwise
async function insertEmailNotification(
  db: any, tenantId: string, userId: string | null, email: string,
  subject: string, body: string, htmlBody: string | null, bookingId: string
) {
  const useHtml = await hasHtmlBodyColumn(db);
  if (useHtml) {
    await db.query(`
      INSERT INTO notifications (
        notificationid, tenantid, channel, ${userId ? 'recipientuserid,' : ''} recipientemail,
        subject, body, htmlbody, referencetype, referenceid, status, createdat
      ) VALUES (
        gen_random_uuid(), $1, 'Email', ${userId ? '$2,' : ''} $${userId ? 3 : 2},
        $${userId ? 4 : 3}, $${userId ? 5 : 4}, $${userId ? 6 : 5}, 'Booking', $${userId ? 7 : 6}, 'Pending', NOW()
      )
    `, userId
      ? [tenantId, userId, email, subject, body, htmlBody, bookingId]
      : [tenantId, email, subject, body, htmlBody, bookingId]);
  } else {
    await db.query(`
      INSERT INTO notifications (
        notificationid, tenantid, channel, ${userId ? 'recipientuserid,' : ''} recipientemail,
        subject, body, referencetype, referenceid, status, createdat
      ) VALUES (
        gen_random_uuid(), $1, 'Email', ${userId ? '$2,' : ''} $${userId ? 3 : 2},
        $${userId ? 4 : 3}, $${userId ? 5 : 4}, 'Booking', $${userId ? 6 : 5}, 'Pending', NOW()
      )
    `, userId
      ? [tenantId, userId, email, subject, body, bookingId]
      : [tenantId, email, subject, body, bookingId]);
  }
}

// Module-level template variable replacer — shared by all notification helpers
function replaceTemplateVars(
  text: string,
  vars: Record<string, string>,
  configs: Record<string, string> = {}
): string {
  return text
    .replace(/\{\{BookingNumber\}\}/g, vars['BookingNumber'] || '')
    .replace(/\{\{GuestName\}\}/g, vars['GuestName'] || '')
    .replace(/\{\{Purpose\}\}/g, vars['Purpose'] || 'Not specified')
    .replace(/\{\{Organization\}\}/g, vars['Organization'] || 'Not specified')
    .replace(/\{\{CheckInDate\}\}/g, vars['CheckInDate'] || '')
    .replace(/\{\{CheckOutDate\}\}/g, vars['CheckOutDate'] || '')
    .replace(/\{\{BookingStatusUrl\}\}/g, vars['BookingStatusUrl'] || '')
    .replace(/\{\{InstitutionName\}\}/g, configs['institution_name'] || vars['InstitutionName'] || '')
    .replace(/\{\{InstitutionAddress\}\}/g, configs['institution_address'] || '')
    .replace(/\{\{ContactNumber\}\}/g, configs['guest_house_phone'] || '')
    .replace(/\{\{ContactEmail\}\}/g, configs['guest_house_email'] || '')
    .replace(/\{\{CheckInTime\}\}/g, configs['check_in_time'] || '')
    .replace(/\{\{CheckOutTime\}\}/g, configs['check_out_time'] || '')
    .replace(/\{\{ApproverName\}\}/g, vars['ApproverName'] || '')
    .replace(/\{\{ApprovalLevel\}\}/g, vars['ApprovalLevel'] || '')
    .replace(/\{\{ApproverRoleName\}\}/g, vars['ApproverRoleName'] || '')
    .replace(/\{\{HostelName\}\}/g, vars['HostelName'] || '')
    .replace(/\{\{RoomNumber\}\}/g, vars['RoomNumber'] || '')
    .replace(/\{\{Amount\}\}/g, vars['Amount'] || '')
    .replace(/\{\{PaymentRef\}\}/g, vars['PaymentRef'] || '')
    .replace(/\{\{PaymentDate\}\}/g, vars['PaymentDate'] || '');
}

// Send Email + SMS notifications to a guest (non-user) — no InApp, no preference checks
async function sendGuestNotification(
  db: any,
  templateCode: string,
  guest: { email?: string; phone?: string },
  bookingId: string,
  vars: Record<string, string>
) {
  try {
    const tenantId = await getTenantId(pool);

    // Fetch system configs for template variables
    const configResult = await pool.query('SELECT configkey, configvalue FROM systemconfigurations');
    const configs: Record<string, string> = {};
    for (const row of configResult.rows) configs[row.configkey] = row.configvalue || '';

    // Queue Email notification
    if (guest.email) {
      const emailTemplate = await db.query(
        "SELECT subject, body FROM notificationtemplates WHERE templatecode = $1 AND channel = 'Email' AND isactive = true LIMIT 1",
        [templateCode]
      );
      const tmpl = emailTemplate.rows[0];
      const subject = replaceTemplateVars(tmpl?.subject || `Booking ${vars['BookingNumber']}`, vars, configs);
      const body = replaceTemplateVars(tmpl?.body || `Your booking ${vars['BookingNumber']} update.`, vars, configs);

      await db.query(`
        INSERT INTO notifications (
          notificationid, tenantid, channel, recipientemail,
          subject, body, referencetype, referenceid, status, createdat
        ) VALUES (
          gen_random_uuid(), $1, 'Email', $2,
          $3, $4, 'Booking', $5, 'Pending', NOW()
        )
      `, [tenantId, guest.email, subject, body, bookingId]);
    }

    // Queue SMS notification (only if phone provided)
    if (guest.phone) {
      const smsTemplate = await db.query(
        "SELECT body FROM notificationtemplates WHERE templatecode = $1 AND channel = 'SMS' AND isactive = true LIMIT 1",
        [templateCode]
      );
      const smsBody = replaceTemplateVars(
        smsTemplate.rows[0]?.body || `Booking ${vars['BookingNumber']} update.`,
        vars, configs
      );

      await db.query(`
        INSERT INTO notifications (
          notificationid, tenantid, channel, recipientphone,
          body, referencetype, referenceid, status, createdat
        ) VALUES (
          gen_random_uuid(), $1, 'SMS', $2,
          $3, 'Booking', $4, 'Pending', NOW()
        )
      `, [tenantId, guest.phone, smsBody, bookingId]);
    }

    console.log(`[GuestNotif] Queued ${templateCode} for guest (email=${!!guest.email}, phone=${!!guest.phone})`);
  } catch (error) {
    console.error(`[GuestNotif] Error sending ${templateCode}:`, error);
  }
}

// Send FYI notifications to Hostel Admins (highest approval level) — InApp + Email + SMS
async function sendAdminFYINotification(
  db: any,
  bookingId: string,
  bookingNumber: string,
  hostelId: number,
  vars: Record<string, string>
) {
  try {
    const tenantId = await getTenantId(pool);

    // Fetch system configs for template variables
    const configResult = await pool.query('SELECT configkey, configvalue FROM systemconfigurations');
    const configs: Record<string, string> = {};
    for (const row of configResult.rows) configs[row.configkey] = row.configvalue || '';

    // Find the highest configured approval level and its role
    const maxLevelResult = await db.query(`
      SELECT al.approverroleid, r.rolecode, al.levelorder
      FROM approvallevels al
      JOIN roles r ON al.approverroleid = r.roleid
      WHERE al.approverroleid IS NOT NULL
      ORDER BY al.levelorder DESC
      LIMIT 1
    `);

    if (maxLevelResult.rows.length === 0) return;
    const { approverroleid, rolecode } = maxLevelResult.rows[0];

    // Find users with that role for this hostel
    // HOSTEL_ADMIN is system-wide (hostelid=NULL), not hostel-specific
    const hostelSpecificRoles = ['WARDEN', 'CARETAKER'];
    let adminUsers;
    if (hostelSpecificRoles.includes(rolecode)) {
      adminUsers = await db.query(
        `SELECT DISTINCT u.userid, u.email, u.phone, u.firstname, u.lastname
         FROM users u JOIN userroles ur ON u.userid = ur.userid
         WHERE u.isactive = true AND ur.roleid = $1 AND u.hostelid = $2`,
        [approverroleid, hostelId]
      );
    } else {
      adminUsers = await db.query(
        `SELECT DISTINCT u.userid, u.email, u.phone, u.firstname, u.lastname
         FROM users u JOIN userroles ur ON u.userid = ur.userid
         WHERE u.isactive = true AND ur.roleid = $1`,
        [approverroleid]
      );
    }

    // Load templates for each channel
    const emailTmpl = await db.query(
      "SELECT subject, body FROM notificationtemplates WHERE templatecode = 'BOOKING_RECEIVED' AND channel = 'Email' AND isactive = true LIMIT 1"
    );
    const smsTmpl = await db.query(
      "SELECT body FROM notificationtemplates WHERE templatecode = 'BOOKING_RECEIVED' AND channel = 'SMS' AND isactive = true LIMIT 1"
    );

    const defaultSubject = `New booking ${bookingNumber} submitted for your hostel`;
    const defaultBody = `A new booking ${bookingNumber} by ${vars['GuestName'] || 'a guest'} has been submitted. Check-in: ${vars['CheckInDate'] || 'N/A'}.`;

    for (const admin of adminUsers.rows) {
      const adminName = `${admin.firstname || ''} ${admin.lastname || ''}`.trim();
      const localVars = { ...vars, ApproverName: adminName };

      const subject = replaceTemplateVars(emailTmpl.rows[0]?.subject || defaultSubject, localVars, configs);
      const body = replaceTemplateVars(emailTmpl.rows[0]?.body || defaultBody, localVars, configs);

      // InApp — always
      await db.query(`
        INSERT INTO notifications (
          notificationid, tenantid, channel, recipientuserid,
          subject, body, referencetype, referenceid, status, createdat
        ) VALUES (
          gen_random_uuid(), $1, 'InApp', $2,
          $3, $4, 'Booking', $5, 'Sent', NOW()
        )
      `, [tenantId, admin.userid, subject, body, bookingId]);

      broadcastToUser(admin.userid, 'notification', { type: 'booking_received', bookingId, subject, body });

      // Email — if enabled
      if (admin.email && await isChannelEnabledForUser(admin.userid, 'BOOKING_RECEIVED', 'Email')) {
        await db.query(`
          INSERT INTO notifications (
            notificationid, tenantid, channel, recipientuserid, recipientemail,
            subject, body, referencetype, referenceid, status, createdat
          ) VALUES (
            gen_random_uuid(), $1, 'Email', $2, $3,
            $4, $5, 'Booking', $6, 'Pending', NOW()
          )
        `, [tenantId, admin.userid, admin.email, subject, body, bookingId]);
      }

      // SMS — if enabled and phone exists
      if (admin.phone && await isChannelEnabledForUser(admin.userid, 'BOOKING_RECEIVED', 'SMS')) {
        const smsBody = replaceTemplateVars(
          smsTmpl.rows[0]?.body || `New booking ${bookingNumber} by ${vars['GuestName'] || 'guest'}. Check-in: ${vars['CheckInDate'] || 'N/A'}.`,
          localVars, configs
        );
        await db.query(`
          INSERT INTO notifications (
            notificationid, tenantid, channel, recipientuserid, recipientphone,
            body, referencetype, referenceid, status, createdat
          ) VALUES (
            gen_random_uuid(), $1, 'SMS', $2, $3,
            $4, 'Booking', $5, 'Pending', NOW()
          )
        `, [tenantId, admin.userid, admin.phone, smsBody, bookingId]);
      }
    }

    console.log(`[AdminFYI] Sent BOOKING_RECEIVED to ${adminUsers.rows.length} admin(s) for booking ${bookingNumber}`);
  } catch (error) {
    console.error('[AdminFYI] Error:', error);
  }
}

function generateApprovalEmailHTML(
  approveUrl: string,
  rejectUrl: string,
  bookingDetails: {
    bookingNumber: string;
    guestName: string;
    checkInDate: string;
    checkOutDate: string;
    purpose: string;
    organization: string;
    hostelName?: string;
    approverName?: string;
  },
  institutionName: string,
  approvalLevelName?: string
): string {
  const formatDate = (d: string) => d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:Arial,Helvetica,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f1f5f9;padding:24px 0;">
<tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 4px 6px rgba(0,0,0,0.07);">
  <!-- Header -->
  <tr><td style="background:linear-gradient(135deg,#0f172a,#1e293b);padding:28px 32px;text-align:center;">
    <h1 style="margin:0;color:#fbbf24;font-size:22px;font-weight:700;">${institutionName}</h1>
    <p style="margin:6px 0 0;color:#94a3b8;font-size:13px;">${approvalLevelName ? `${approvalLevelName} — Approval Required` : 'Booking Approval Required'}</p>
  </td></tr>
  <!-- Greeting -->
  <tr><td style="padding:28px 32px 16px;">
    ${bookingDetails.approverName ? `<p style="margin:0 0 16px;color:#334155;font-size:15px;">Dear <strong>${bookingDetails.approverName}</strong>,</p>` : ''}
    <p style="margin:0;color:#475569;font-size:14px;line-height:1.6;">A new booking requires your approval. Please review the details below.</p>
  </td></tr>
  <!-- Booking Summary -->
  <tr><td style="padding:0 32px 24px;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;">
      <tr><td style="padding:12px 16px;border-bottom:1px solid #e2e8f0;"><span style="color:#64748b;font-size:12px;text-transform:uppercase;">Booking #</span><br><strong style="color:#0f172a;font-size:15px;">${bookingDetails.bookingNumber}</strong></td></tr>
      <tr><td style="padding:12px 16px;border-bottom:1px solid #e2e8f0;"><span style="color:#64748b;font-size:12px;text-transform:uppercase;">Guest Name</span><br><strong style="color:#0f172a;font-size:14px;">${bookingDetails.guestName}</strong></td></tr>
      <tr><td style="padding:12px 16px;border-bottom:1px solid #e2e8f0;">
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td width="50%"><span style="color:#64748b;font-size:12px;text-transform:uppercase;">Check-in</span><br><strong style="color:#0f172a;font-size:14px;">${formatDate(bookingDetails.checkInDate)}</strong></td>
            <td width="50%"><span style="color:#64748b;font-size:12px;text-transform:uppercase;">Check-out</span><br><strong style="color:#0f172a;font-size:14px;">${formatDate(bookingDetails.checkOutDate)}</strong></td>
          </tr>
        </table>
      </td></tr>
      <tr><td style="padding:12px 16px;border-bottom:1px solid #e2e8f0;"><span style="color:#64748b;font-size:12px;text-transform:uppercase;">Purpose</span><br><strong style="color:#0f172a;font-size:14px;">${bookingDetails.purpose || 'Not specified'}</strong></td></tr>
      <tr><td style="padding:12px 16px;border-bottom:1px solid #e2e8f0;"><span style="color:#64748b;font-size:12px;text-transform:uppercase;">Organization</span><br><strong style="color:#0f172a;font-size:14px;">${bookingDetails.organization || 'Not specified'}</strong></td></tr>
      ${bookingDetails.hostelName ? `<tr><td style="padding:12px 16px;"><span style="color:#64748b;font-size:12px;text-transform:uppercase;">Hostel</span><br><strong style="color:#0f172a;font-size:14px;">${bookingDetails.hostelName}</strong></td></tr>` : ''}
    </table>
  </td></tr>
  <!-- Action Buttons -->
  <tr><td style="padding:0 32px 28px;">
    <table width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td width="48%" align="center" style="padding-right:8px;">
          <table cellpadding="0" cellspacing="0" style="width:100%;"><tr><td align="center" style="background:#16a34a;border-radius:8px;padding:14px 24px;">
            <a href="${approveUrl}" style="color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;display:block;">Approve</a>
          </td></tr></table>
        </td>
        <td width="48%" align="center" style="padding-left:8px;">
          <table cellpadding="0" cellspacing="0" style="width:100%;"><tr><td align="center" style="background:#dc2626;border-radius:8px;padding:14px 24px;">
            <a href="${rejectUrl}" style="color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;display:block;">Reject</a>
          </td></tr></table>
        </td>
      </tr>
    </table>
  </td></tr>
  <!-- Footer -->
  <tr><td style="background:#f8fafc;padding:20px 32px;border-top:1px solid #e2e8f0;text-align:center;">
    <p style="margin:0;color:#94a3b8;font-size:12px;">${institutionName} &bull; Guest House Management System</p>
  </td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

async function createNotificationsForBooking(client: any, bookingId: string, bookingNumber: string, hostelId: number, guestName: string, purpose: string = '', checkInDate: string = '', checkOutDate: string = '', organization: string = '', baseUrl: string = '', approvalLevel: number = 1) {
  try {
    const tenantId = await getTenantId(pool);

    // Fetch system configs for template variables
    const configResult = await pool.query('SELECT configkey, configvalue FROM systemconfigurations');
    const configs: Record<string, string> = {};
    for (const row of configResult.rows) {
      configs[row.configkey] = row.configvalue || '';
    }

    // Fetch Email template — try level-specific first, fall back to generic
    const levelCode = `APPROVAL_REQUIRED_${approvalLevel}`;
    const levelTemplateResult = await client.query(
      "SELECT * FROM notificationtemplates WHERE templatecode = $1 AND channel = 'Email' AND isactive = true LIMIT 1",
      [levelCode]
    );
    const genericTemplateResult = await client.query(
      "SELECT * FROM notificationtemplates WHERE templatecode = 'APPROVAL_REQUIRED' AND channel = 'Email' AND isactive = true LIMIT 1"
    );
    const template = levelTemplateResult.rows[0] || genericTemplateResult.rows[0];

    // Fetch SMS template
    const smsTemplateResult = await client.query(
      "SELECT body FROM notificationtemplates WHERE templatecode = 'APPROVAL_REQUIRED' AND channel = 'SMS' AND isactive = true LIMIT 1"
    );
    const smsTemplate = smsTemplateResult.rows[0];

    // Look up which role approves at the current level
    const levelResult = await client.query(`
      SELECT al.approverroleid, r.rolecode, r.rolename
      FROM approvallevels al
      JOIN roles r ON al.approverroleid = r.roleid
      WHERE al.levelorder = $1
      LIMIT 1
    `, [approvalLevel]);

    let usersResult;

    if (levelResult.rows.length > 0) {
      const approverRoleId = levelResult.rows[0].approverroleid;
      const roleCode = levelResult.rows[0].rolecode;

      // For hostel-specific roles, also filter by hostelid
      // Note: HOSTEL_ADMIN is system-wide (hostelId is null), so exclude it here
      const hostelSpecificRoles = ['WARDEN', 'CARETAKER'];

      if (hostelSpecificRoles.includes(roleCode)) {
        usersResult = await client.query(`
          SELECT DISTINCT u.userid, u.firstname, u.lastname, u.email, u.phone, r.rolename
          FROM users u
          JOIN userroles ur ON u.userid = ur.userid
          JOIN roles r ON ur.roleid = r.roleid
          WHERE u.isactive = true
            AND r.roleid = $1 AND u.hostelid = $2
        `, [approverRoleId, hostelId]);
      } else {
        usersResult = await client.query(`
          SELECT DISTINCT u.userid, u.firstname, u.lastname, u.email, u.phone, r.rolename
          FROM users u
          JOIN userroles ur ON u.userid = ur.userid
          JOIN roles r ON ur.roleid = r.roleid
          WHERE u.isactive = true
            AND r.roleid = $1
        `, [approverRoleId]);
      }

      console.log(`Level ${approvalLevel} approver role: ${levelResult.rows[0].rolename} (${roleCode}) — found ${usersResult.rows.length} users`);
    } else {
      // Fallback: if approvallevels not configured for this level, use original broad query
      console.warn(`No approverroleid configured for level ${approvalLevel}, falling back to broad notification`);
      usersResult = await client.query(`
        SELECT DISTINCT u.userid, u.firstname, u.lastname, u.email, u.phone, r.rolename
        FROM users u
        JOIN userroles ur ON u.userid = ur.userid
        JOIN roles r ON ur.roleid = r.roleid
        WHERE u.isactive = true
          AND (
            (u.hostelid = $1 AND r.rolename IN ('Hostel Admin', 'Warden', 'Caretaker'))
            OR (r.rolename IN ('Super Admin', 'Hostel Administrator'))
          )
      `, [hostelId]);
    }

    // Derive level name from the levelResult role lookup
    const approverRoleName = levelResult.rows[0]?.rolename || '';
    const levelNames: Record<number, string> = { 1: 'Inviting Staff', 2: 'Hostel Administration' };
    const approvalLevelName = levelNames[approvalLevel] || approverRoleName || `Level ${approvalLevel}`;

    // Build template variable map for the module-level replaceTemplateVars
    const templateVars: Record<string, string> = {
      BookingNumber: bookingNumber,
      GuestName: guestName,
      Purpose: purpose || 'Not specified',
      Organization: organization || 'Not specified',
      CheckInDate: checkInDate ? new Date(checkInDate).toLocaleDateString() : '',
      CheckOutDate: checkOutDate ? new Date(checkOutDate).toLocaleDateString() : '',
      BookingStatusUrl: baseUrl ? `${baseUrl}/booking-status?ref=${bookingNumber}` : '',
      ApprovalLevel: String(approvalLevel),
      ApproverRoleName: approvalLevelName,
    };

    // Fetch hostel name and institution name for HTML email
    const hostelNameResult = await client.query('SELECT hostelname FROM hostels WHERE hostelid = $1', [hostelId]);
    const hostelName = hostelNameResult.rows[0]?.hostelname || '';
    const institutionName = configs['institution_name'] || 'Guest House Management';

    for (const user of usersResult.rows) {
      let subject = template?.subject || 'Approval Required - Booking {{BookingNumber}}';
      let body = template?.body || 'A new booking {{BookingNumber}} for {{GuestName}} requires your approval.';

      const approverName = `${user.firstname || ''} ${user.lastname || ''}`.trim();
      const userVars = { ...templateVars, ApproverName: approverName };
      subject = replaceTemplateVars(subject, userVars, configs);
      body = replaceTemplateVars(body, userVars, configs);

      await client.query(`
        INSERT INTO notifications (
          notificationid, tenantid, templateid, channel, recipientuserid, recipientemail,
          subject, body, referencetype, referenceid, status, createdat
        ) VALUES (
          gen_random_uuid(), $1, $2, 'InApp', $3, $4,
          $5, $6, 'Booking', $7, 'Sent', NOW()
        )
      `, [
        tenantId,
        template?.templateid || null,
        user.userid,
        user.email,
        subject,
        body,
        bookingId
      ]);

      // SSE broadcast for real-time bell update
      broadcastToUser(user.userid, 'notification', { type: 'approval_required', bookingId, subject, body });

      // Queue email notification with HTML approval buttons if user has it enabled
      if (user.email && await isChannelEnabledForUser(user.userid, 'APPROVAL_REQUIRED', 'Email')) {
        // Create token-based approval URLs (work without login)

        const approvalToken = crypto.randomBytes(32).toString('hex');
        await client.query(`
          INSERT INTO approvalactiontokens (token, bookingid, approveruserid, approvername, approveremail, expirydate)
          VALUES ($1, $2, $3, $4, $5, NOW() + INTERVAL '48 hours')
        `, [approvalToken, bookingId, user.userid, approverName, user.email]);
        const approveUrl = baseUrl ? `${baseUrl}/approve-booking/${approvalToken}?action=approve` : `/approve-booking/${approvalToken}?action=approve`;
        const rejectUrl = baseUrl ? `${baseUrl}/approve-booking/${approvalToken}?action=reject` : `/approve-booking/${approvalToken}?action=reject`;
        const htmlBody = generateApprovalEmailHTML(approveUrl, rejectUrl, {
          bookingNumber, guestName, checkInDate, checkOutDate,
          purpose: purpose || 'Not specified', organization: organization || 'Not specified',
          hostelName, approverName,
        }, institutionName, `${approvalLevelName} (Level ${approvalLevel})`);

        await insertEmailNotification(
          client, tenantId, user.userid, user.email,
          subject, body, htmlBody, bookingId
        );
      }

      // Queue SMS notification if user has it enabled and has a phone number
      if (user.phone && await isChannelEnabledForUser(user.userid, 'APPROVAL_REQUIRED', 'SMS')) {
        const smsBody = replaceTemplateVars(
          smsTemplate?.body || `Booking ${bookingNumber} requires your approval. Guest: ${guestName}.`,
          userVars, configs
        );
        await client.query(`
          INSERT INTO notifications (
            notificationid, tenantid, channel, recipientuserid, recipientphone,
            body, referencetype, referenceid, status, createdat
          ) VALUES (
            gen_random_uuid(), $1, 'SMS', $2, $3,
            $4, 'Booking', $5, 'Pending', NOW()
          )
        `, [tenantId, user.userid, user.phone, smsBody, bookingId]);
      }
    }

    console.log(`Created ${usersResult.rows.length} notifications for booking ${bookingNumber} (level ${approvalLevel})`);
  } catch (error) {
    console.error('Error creating notifications:', error);
  }
}

app.get('/api/payment/:token', async (req, res) => {
  try {
    const { token } = req.params;
    
    if (!token || token.length !== 64) {
      return res.status(400).json({ error: 'Invalid payment token' });
    }
    
    const result = await pool.query(`
      SELECT b.*, g.firstname, g.lastname, g.email, g.phone
      FROM bookings b
      LEFT JOIN guests g ON b.guestid = g.guestid
      WHERE b.paymenttoken = $1 AND b.status = 'PaymentPending'
    `, [token]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Payment link not found or expired' });
    }
    
    const booking = result.rows[0];
    
    if (booking.paymentlinkexpiry && new Date(booking.paymentlinkexpiry) < new Date()) {
      return res.status(410).json({ error: 'Payment link has expired' });
    }
    
    res.json({
      bookingNumber: booking.bookingnumber,
      guestName: `${booking.firstname || ''} ${booking.lastname || ''}`.trim(),
      email: booking.email,
      checkInDate: booking.checkindate,
      checkOutDate: booking.checkoutdate,
      totalAmount: booking.totalamount,
      paidAmount: booking.paidamount,
      dueAmount: booking.totalamount - (booking.paidamount || 0),
      expiresAt: booking.paymentlinkexpiry,
    });
  } catch (error) {
    console.error('Error fetching payment details:', error);
    res.status(500).json({ error: 'Failed to fetch payment details' });
  }
});

// --- Razorpay Integration ---

app.post('/api/payment/:token/create-order', async (req, res) => {
  try {
    const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID;
    const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET;

    if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) {
      return res.status(503).json({ error: 'Payment gateway not configured' });
    }

    const { token } = req.params;
    if (!token || token.length !== 64) {
      return res.status(400).json({ error: 'Invalid payment token' });
    }

    const result = await pool.query(`
      SELECT b.*, g.firstname, g.lastname, g.email, g.phone
      FROM bookings b
      LEFT JOIN guests g ON b.guestid = g.guestid
      WHERE b.paymenttoken = $1 AND b.status = 'PaymentPending'
    `, [token]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Payment link not found or already processed' });
    }

    const booking = result.rows[0];

    if (booking.paymentlinkexpiry && new Date(booking.paymentlinkexpiry) < new Date()) {
      return res.status(410).json({ error: 'Payment link has expired' });
    }

    const dueAmount = booking.totalamount - (booking.paidamount || 0);
    if (dueAmount <= 0) {
      return res.status(400).json({ error: 'No amount due for this booking' });
    }

    // Create Razorpay order via REST API
    const authHeader = 'Basic ' + Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString('base64');
    const orderResponse = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': authHeader },
      body: JSON.stringify({
        amount: Math.round(dueAmount * 100), // amount in paise
        currency: 'INR',
        receipt: booking.bookingnumber,
      }),
    });

    if (!orderResponse.ok) {
      const errBody = await orderResponse.text();
      console.error('Razorpay order creation failed:', errBody);
      return res.status(502).json({ error: 'Failed to create payment order' });
    }

    const razorpayOrder = await orderResponse.json() as any;

    // Insert payment row with Initiated status
    const tenantId = await getTenantId(pool);
    const paymentNumber = `PAY-${new Date().toISOString().slice(0,10).replace(/-/g, '')}-${String(Math.floor(Math.random() * 9999)).padStart(4, '0')}`;

    await pool.query(`
      INSERT INTO payments (
        paymentid, tenantid, bookingid, paymentnumber, amount, currency,
        paymentmethod, paymenttype, gatewayname, gatewayorderid, status, createdat
      ) VALUES (
        gen_random_uuid(), $1, $2, $3, $4, 'INR',
        'Online', 'Full', 'Razorpay', $5, 'Initiated', NOW()
      )
    `, [tenantId, booking.bookingid, paymentNumber, dueAmount, razorpayOrder.id]);

    const guestName = `${booking.firstname || ''} ${booking.lastname || ''}`.trim();

    res.json({
      orderId: razorpayOrder.id,
      amount: dueAmount,
      currency: 'INR',
      keyId: RAZORPAY_KEY_ID,
      bookingNumber: booking.bookingnumber,
      guestName,
      email: booking.email || '',
      phone: booking.phone || '',
    });
  } catch (error) {
    console.error('Error creating Razorpay order:', error);
    res.status(500).json({ error: 'Failed to create payment order' });
  }
});

app.post('/api/payment/:token/process', async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET;
    if (!RAZORPAY_KEY_SECRET) {
      await client.query('ROLLBACK');
      return res.status(503).json({ error: 'Payment gateway not configured' });
    }

    const { token } = req.params;
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Missing payment verification fields' });
    }

    if (!token || token.length !== 64) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Invalid payment token' });
    }

    // Verify Razorpay signature
    const expectedSignature = crypto
      .createHmac('sha256', RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    if (expectedSignature !== razorpay_signature) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Payment verification failed: invalid signature' });
    }

    // Look up payment by gateway order id
    const paymentResult = await client.query(
      `SELECT * FROM payments WHERE gatewayorderid = $1`, [razorpay_order_id]
    );

    if (paymentResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Payment record not found' });
    }

    const payment = paymentResult.rows[0];

    // Idempotent: if already completed, just return success
    if (payment.status === 'Completed') {
      await client.query('ROLLBACK');
      return res.json({
        success: true,
        message: 'Payment already processed.',
        paymentNumber: payment.paymentnumber,
      });
    }

    // Update payment record
    await client.query(`
      UPDATE payments
      SET gatewaypaymentid = $1,
          gatewaysignature = $2,
          status = 'Completed',
          completedat = NOW(),
          updatedat = NOW()
      WHERE paymentid = $3
    `, [razorpay_payment_id, razorpay_signature, payment.paymentid]);

    // Update booking
    await client.query(`
      UPDATE bookings
      SET status = 'Confirmed',
          paidamount = totalamount,
          paymentstatus = 'Completed',
          paymentcompletedat = NOW(),
          paymenttoken = NULL,
          updatedat = NOW()
      WHERE bookingid = $1
    `, [payment.bookingid]);

    await client.query('COMMIT');

    // Fire-and-forget: notify hostel staff of payment completion
    // TODO(normal-message): Send normal message to relevant users about PaymentCompleted
    createEventNotifications(payment.bookingid, 'PaymentCompleted').catch(e => console.error('Payment notification error:', e));
    logAudit(req, 'PAYMENT_COMPLETED', 'Payment', payment.paymentid, `Payment ${payment.paymentnumber} completed for booking ${payment.bookingid}`);

    // Guest booking confirmation + payment receipt (Email + SMS)
    (async () => {
      try {
        const guestInfo = await pool.query(`
          SELECT g.email, g.phone, g.firstname, g.lastname, g.organization,
                 b.bookingnumber, b.checkindate, b.checkoutdate, b.purpose, b.totalamount,
                 h.hostelname, r.roomnumber
          FROM guests g
          JOIN bookings b ON b.guestid = g.guestid
          LEFT JOIN bookingrooms br ON b.bookingid = br.bookingid
          LEFT JOIN rooms r ON br.roomid = r.roomid
          LEFT JOIN hostels h ON r.hostelid = h.hostelid
          WHERE b.bookingid = $1
          LIMIT 1
        `, [payment.bookingid]);
        const gi = guestInfo.rows[0];
        if (gi && (gi.email || gi.phone)) {
          // TODO(normal-message): Send normal message to guest about BOOKING_CONFIRMED after payment
          await sendGuestNotification(pool, 'BOOKING_CONFIRMED',
            { email: gi.email, phone: gi.phone },
            payment.bookingid, {
              BookingNumber: gi.bookingnumber,
              GuestName: `${gi.firstname || ''} ${gi.lastname || ''}`.trim(),
              CheckInDate: gi.checkindate ? new Date(gi.checkindate).toLocaleDateString() : '',
              CheckOutDate: gi.checkoutdate ? new Date(gi.checkoutdate).toLocaleDateString() : '',
              Purpose: gi.purpose || '',
              Organization: gi.organization || '',
              HostelName: gi.hostelname || '',
              RoomNumber: gi.roomnumber || '',
              Amount: gi.totalamount ? Number(gi.totalamount).toLocaleString('en-IN') : '',
              PaymentRef: payment.paymentnumber || razorpay_payment_id,
              PaymentDate: new Date().toLocaleDateString('en-IN'),
            });
        }
      } catch (e) {
        console.error('Non-fatal: guest confirmation after payment error:', e);
      }
    })();

    res.json({
      success: true,
      message: 'Payment verified successfully. Your booking is now confirmed!',
      paymentNumber: payment.paymentnumber,
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error verifying payment:', error);
    res.status(500).json({ error: 'Failed to verify payment' });
  } finally {
    client.release();
  }
});

// Razorpay webhook handler (backup for frontend callback)
app.post('/api/payment/webhook', async (req, res) => {
  const client = await pool.connect();
  try {
    const RAZORPAY_WEBHOOK_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET;

    if (!RAZORPAY_WEBHOOK_SECRET) {
      // Webhook not configured — accept silently
      return res.status(200).json({ status: 'ok' });
    }

    const signature = req.headers['x-razorpay-signature'] as string;
    const rawBody = (req as any).rawBody;

    if (!signature || !rawBody) {
      return res.status(400).json({ error: 'Missing signature or body' });
    }

    const expectedSignature = crypto
      .createHmac('sha256', RAZORPAY_WEBHOOK_SECRET)
      .update(rawBody)
      .digest('hex');

    if (expectedSignature !== signature) {
      return res.status(400).json({ error: 'Invalid webhook signature' });
    }

    const event = req.body;

    if (event.event === 'payment.captured') {
      const razorpayPaymentId = event.payload?.payment?.entity?.id;
      const razorpayOrderId = event.payload?.payment?.entity?.order_id;

      if (!razorpayOrderId) {
        return res.status(200).json({ status: 'ok', message: 'No order_id in payload' });
      }

      await client.query('BEGIN');

      // Find payment by gateway order id
      const paymentResult = await client.query(
        `SELECT * FROM payments WHERE gatewayorderid = $1`, [razorpayOrderId]
      );

      if (paymentResult.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(200).json({ status: 'ok', message: 'Payment record not found' });
      }

      const payment = paymentResult.rows[0];

      // Idempotent: skip if already completed
      if (payment.status === 'Completed') {
        await client.query('ROLLBACK');
        return res.status(200).json({ status: 'ok', message: 'Already completed' });
      }

      // Update payment
      await client.query(`
        UPDATE payments
        SET gatewaypaymentid = $1,
            gatewayresponse = $2,
            status = 'Completed',
            completedat = NOW(),
            updatedat = NOW()
        WHERE paymentid = $3
      `, [razorpayPaymentId, JSON.stringify(event.payload?.payment?.entity || {}), payment.paymentid]);

      // Update booking
      await client.query(`
        UPDATE bookings
        SET status = 'Confirmed',
            paidamount = totalamount,
            paymentstatus = 'Completed',
            paymentcompletedat = NOW(),
            paymenttoken = NULL,
            updatedat = NOW()
        WHERE bookingid = $1
      `, [payment.bookingid]);

      await client.query('COMMIT');

      // Fire-and-forget: notify hostel staff of payment completion
      // TODO(normal-message): Send normal message to relevant users about PaymentCompleted (webhook)
      createEventNotifications(payment.bookingid, 'PaymentCompleted').catch(e => console.error('Webhook payment notification error:', e));

      // Guest booking confirmation + payment receipt (Email + SMS)
      (async () => {
        try {
          const guestInfo = await pool.query(`
            SELECT g.email, g.phone, g.firstname, g.lastname, g.organization,
                   b.bookingnumber, b.checkindate, b.checkoutdate, b.purpose, b.totalamount,
                   h.hostelname, r.roomnumber
            FROM guests g
            JOIN bookings b ON b.guestid = g.guestid
            LEFT JOIN bookingrooms br ON b.bookingid = br.bookingid
            LEFT JOIN rooms r ON br.roomid = r.roomid
            LEFT JOIN hostels h ON r.hostelid = h.hostelid
            WHERE b.bookingid = $1
            LIMIT 1
          `, [payment.bookingid]);
          const gi = guestInfo.rows[0];
          if (gi && (gi.email || gi.phone)) {
            // TODO(normal-message): Send normal message to guest about BOOKING_CONFIRMED after webhook payment
            await sendGuestNotification(pool, 'BOOKING_CONFIRMED',
              { email: gi.email, phone: gi.phone },
              payment.bookingid, {
                BookingNumber: gi.bookingnumber,
                GuestName: `${gi.firstname || ''} ${gi.lastname || ''}`.trim(),
                CheckInDate: gi.checkindate ? new Date(gi.checkindate).toLocaleDateString() : '',
                CheckOutDate: gi.checkoutdate ? new Date(gi.checkoutdate).toLocaleDateString() : '',
                Purpose: gi.purpose || '',
                Organization: gi.organization || '',
                HostelName: gi.hostelname || '',
                RoomNumber: gi.roomnumber || '',
                Amount: gi.totalamount ? Number(gi.totalamount).toLocaleString('en-IN') : '',
                PaymentRef: payment.paymentnumber || razorpayPaymentId,
                PaymentDate: new Date().toLocaleDateString('en-IN'),
              });
          }
        } catch (e) {
          console.error('Non-fatal: guest confirmation after webhook payment error:', e);
        }
      })();
    }

    res.status(200).json({ status: 'ok' });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Webhook error:', error);
    res.status(200).json({ status: 'ok' }); // Always return 200 to prevent retries
  } finally {
    client.release();
  }
});

// Demo bookings endpoint for testing - DEVELOPMENT ONLY
app.get('/api/public/demo-bookings', async (req, res) => {
  if (process.env.NODE_ENV === 'production') {
    return res.status(404).json({ error: 'Not available' });
  }
  
  try {
    const result = await pool.query(`
      SELECT 
        b.bookingnumber,
        g.email as guestemail,
        g.firstname || ' ' || g.lastname as guestname,
        b.status,
        h.hostelname
      FROM bookings b
      JOIN guests g ON b.guestid = g.guestid
      LEFT JOIN bookingrooms br ON b.bookingid = br.bookingid
      LEFT JOIN rooms r ON br.roomid = r.roomid
      LEFT JOIN hostels h ON r.hostelid = h.hostelid
      ORDER BY b.createdat DESC
      LIMIT 10
    `);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching demo bookings:', error);
    res.status(500).json({ error: 'Failed to fetch demo bookings' });
  }
});

// Public booking status endpoint - no authentication required
app.get('/api/public/booking-status', async (req, res) => {
  try {
    const { email, bookingId, ref } = req.query;
    const lookupRef = (ref as string || bookingId as string || '').trim();

    if (!lookupRef) {
      return res.status(400).json({ error: 'Booking reference is required' });
    }

    // Two modes: with email (manual form) or ref-only (link from notification)
    let bookingResult;
    if (email) {
      bookingResult = await pool.query(`
        SELECT DISTINCT ON (b.bookingid)
          b.bookingid, b.bookingnumber, b.status, b.checkindate, b.checkoutdate,
          b.numberofguests, b.totalamount, b.paymentstatus, b.purpose, b.createdat,
          g.firstname as guest_firstname, g.lastname as guest_lastname,
          g.email as guest_email, g.phone as guest_phone,
          h.hostelname,
          COALESCE(NULLIF(b.invitedby, ''), u.firstname || ' ' || u.lastname) as invitedby,
          STRING_AGG(DISTINCT r.roomnumber, ', ') as roomnumbers
        FROM bookings b
        JOIN guests g ON b.guestid = g.guestid
        LEFT JOIN bookingrooms br ON b.bookingid = br.bookingid
        LEFT JOIN rooms r ON br.roomid = r.roomid
        LEFT JOIN hostels h ON r.hostelid = h.hostelid
        LEFT JOIN users u ON b.invitedbyuserid = u.userid
        WHERE LOWER(g.email) = LOWER($1)
          AND (b.bookingnumber = $2 OR b.bookingid::text = $2)
        GROUP BY b.bookingid, b.bookingnumber, b.status, b.checkindate, b.checkoutdate,
          b.numberofguests, b.totalamount, b.paymentstatus, b.purpose, b.createdat,
          g.firstname, g.lastname, g.email, g.phone, h.hostelname, b.invitedby, u.firstname, u.lastname
      `, [email, lookupRef]);
    } else {
      // Direct lookup by booking number (from notification link)
      bookingResult = await pool.query(`
        SELECT DISTINCT ON (b.bookingid)
          b.bookingid, b.bookingnumber, b.status, b.checkindate, b.checkoutdate,
          b.numberofguests, b.totalamount, b.paymentstatus, b.purpose, b.createdat,
          g.firstname as guest_firstname, g.lastname as guest_lastname,
          g.email as guest_email, g.phone as guest_phone,
          h.hostelname,
          COALESCE(NULLIF(b.invitedby, ''), u.firstname || ' ' || u.lastname) as invitedby,
          STRING_AGG(DISTINCT r.roomnumber, ', ') as roomnumbers
        FROM bookings b
        JOIN guests g ON b.guestid = g.guestid
        LEFT JOIN bookingrooms br ON b.bookingid = br.bookingid
        LEFT JOIN rooms r ON br.roomid = r.roomid
        LEFT JOIN hostels h ON r.hostelid = h.hostelid
        LEFT JOIN users u ON b.invitedbyuserid = u.userid
        WHERE b.bookingnumber = $1 OR b.bookingid::text = $1
        GROUP BY b.bookingid, b.bookingnumber, b.status, b.checkindate, b.checkoutdate,
          b.numberofguests, b.totalamount, b.paymentstatus, b.purpose, b.createdat,
          g.firstname, g.lastname, g.email, g.phone, h.hostelname, b.invitedby, u.firstname, u.lastname
      `, [lookupRef]);
    }
    
    if (bookingResult.rows.length === 0) {
      return res.status(404).json({ error: 'No booking found with the provided email and booking ID' });
    }
    
    const booking = bookingResult.rows[0];
    
    // Get payment details
    const paymentResult = await pool.query(`
      SELECT paymentnumber, amount, paymentmethod, gatewayname, gatewaypaymentid,
             status, receiptnumber, receipturl, completedat
      FROM payments
      WHERE bookingid = $1
      ORDER BY createdat DESC
      LIMIT 1
    `, [booking.bookingid]);
    const payment = paymentResult.rows[0] || null;
    
    // Get room details
    const roomResult = await pool.query(`
      SELECT r.roomnumber, r.floornumber, rt.typename as roomtype, br.dailyrate, br.totalamount
      FROM bookingrooms br
      JOIN rooms r ON br.roomid = r.roomid
      LEFT JOIN roomtypes rt ON r.roomtypeid = rt.roomtypeid
      WHERE br.bookingid = $1
    `, [booking.bookingid]);
    const rooms = roomResult.rows;
    
    // Get approval history for this booking
    const approvalResult = await pool.query(`
      SELECT 
        ah.levelorder as approvallevel,
        ah.action as status,
        ah.comments as remarks,
        ah.actionat as approvedat,
        u.firstname || ' ' || u.lastname as approvedby
      FROM approvalhistory ah
      LEFT JOIN users u ON ah.approveruserid = u.userid
      WHERE ah.bookingid = $1
      ORDER BY ah.levelorder
    `, [booking.bookingid]);
    
    // Fetch configured approval levels from DB
    const levelsResult = await pool.query(`
      SELECT DISTINCT ON (al.levelorder) al.levelorder, al.levelname
      FROM approvallevels al
      WHERE al.approverroleid IS NOT NULL
      ORDER BY al.levelorder, al.createdat ASC
    `);
    const configuredLevels = levelsResult.rows.length > 0
      ? levelsResult.rows.map((l: any) => ({ level: l.levelorder, name: l.levelname }))
      : [{ level: 1, name: 'Inviting Staff' }, { level: 2, name: 'Reporting Authority' }, { level: 3, name: 'Hostel Administration' }];

    // Build approval steps array
    const approvalSteps = [];

    for (const lvl of configuredLevels) {
      const approval = approvalResult.rows.find(a => a.approvallevel === lvl.level);

      let stepStatus: string;
      if (approval) {
        stepStatus = approval.status?.toLowerCase() === 'approve' ? 'approved' :
                     approval.status?.toLowerCase() === 'reject' ? 'rejected' :
                     approval.status?.toLowerCase() || 'pending';
      } else {
        // Check if previous levels are approved
        const prevApproved = approvalResult.rows
          .filter(a => a.approvallevel < lvl.level)
          .every(a => a.status?.toLowerCase() === 'approve' || a.status?.toLowerCase() === 'approved');

        if (lvl.level === configuredLevels[0].level && !approval) {
          stepStatus = 'pending';
        } else if (prevApproved && approvalResult.rows.length >= configuredLevels.indexOf(lvl)) {
          stepStatus = 'pending';
        } else {
          stepStatus = 'waiting';
        }
      }

      approvalSteps.push({
        level: lvl.level,
        name: lvl.name,
        status: stepStatus,
        approvedBy: approval?.approvedby || undefined,
        approvedAt: approval?.approvedat || undefined,
        remarks: approval?.remarks || undefined,
      });
    }
    
    res.json({
      bookingid: booking.bookingid,
      bookingnumber: booking.bookingnumber,
      guestname: `${booking.guest_firstname} ${booking.guest_lastname}`,
      guestemail: booking.guest_email,
      guestphone: booking.guest_phone,
      hostelname: booking.hostelname || 'Not assigned',
      roomnumbers: booking.roomnumbers,
      checkindate: booking.checkindate,
      checkoutdate: booking.checkoutdate,
      numberofguests: booking.numberofguests,
      totalamount: booking.totalamount,
      status: booking.status,
      paymentstatus: booking.paymentstatus,
      purpose: booking.purpose,
      invitedby: booking.invitedby || 'Staff',
      createdat: booking.createdat,
      approvalSteps,
      rooms: rooms.map(r => ({
        roomnumber: r.roomnumber,
        floor: r.floornumber,
        roomtype: r.roomtype,
        dailyrate: r.dailyrate,
        totalamount: r.totalamount,
      })),
      payment: payment ? {
        paymentnumber: payment.paymentnumber,
        amount: payment.amount,
        method: payment.paymentmethod,
        gateway: payment.gatewayname,
        transactionid: payment.gatewaypaymentid,
        status: payment.status,
        receiptnumber: payment.receiptnumber,
        receipturl: payment.receipturl,
        completedat: payment.completedat,
      } : null,
    });
  } catch (error) {
    console.error('Error fetching public booking status:', error);
    res.status(500).json({ error: 'Failed to retrieve booking status' });
  }
});

// =============================================================================
// CONFIG / TENANT ENDPOINTS
// =============================================================================

// GET /api/v1/config/tenant - Get current tenant info
app.get(['/api/v1/config/tenant', '/api/config/tenant'], async (req, res) => {
  try {
    const tenantId = await getTenantId(pool);
    const result = await pool.query(
      `SELECT tenantid, tenantcode, tenantname, subdomain, domain, logourl,
              primarycolor, secondarycolor, contactemail, contactphone,
              address, isactive
       FROM tenants WHERE tenantid = $1`,
      [tenantId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Tenant not found' });
    }
    const t = result.rows[0];
    res.json({
      success: true,
      data: {
        id: t.tenantid,
        code: t.tenantcode,
        name: t.tenantname,
        subdomain: t.subdomain,
        domain: t.domain || null,
        logoUrl: t.logourl || null,
        primaryColor: t.primarycolor || null,
        secondaryColor: t.secondarycolor || null,
        contactEmail: t.contactemail || null,
        contactPhone: t.contactphone || null,
        address: t.address || null,
        isActive: t.isactive,
      },
    });
  } catch (error) {
    console.error('Error fetching tenant info:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch tenant info' });
  }
});

// GET /api/config/approval-levels - Fetch configured approval levels (public)
app.get('/api/config/approval-levels', async (_req, res) => {
  try {
    const result = await pool.query(`
      SELECT DISTINCT ON (al.levelorder) al.levelorder, al.levelname,
             r.rolename as approverrolename, r.rolecode as approverrolecode
      FROM approvallevels al
      LEFT JOIN roles r ON al.approverroleid = r.roleid
      WHERE al.approverroleid IS NOT NULL
      ORDER BY al.levelorder, al.createdat ASC
    `);
    res.json({
      data: result.rows.map((l: any) => ({
        level: l.levelorder,
        name: l.levelname,
        roleName: l.approverrolename,
        roleCode: l.approverrolecode,
      })),
    });
  } catch (error) {
    console.error('Error fetching approval levels:', error);
    res.status(500).json({ data: [] });
  }
});

// GET /api/config/approval-levels/manage - Detailed list for admin management
app.get('/api/config/approval-levels/manage', requireRole(...ADMIN), async (req, res) => {
  try {
    const tenantId = await getTenantId(pool);
    // Get or create default workflow
    let wfResult = await pool.query(
      `SELECT workflowid, workflowname FROM approvalworkflows WHERE tenantid = $1 AND isactive = true ORDER BY createdat ASC LIMIT 1`,
      [tenantId]
    );
    if (wfResult.rows.length === 0) {
      wfResult = await pool.query(
        `INSERT INTO approvalworkflows (tenantid, workflowname, bookingtype) VALUES ($1, 'Default Guest Booking Approval', 'GuestBooking') RETURNING workflowid, workflowname`,
        [tenantId]
      );
    }
    const workflow = wfResult.rows[0];
    // Clean up duplicate levels (same workflowid + levelorder) — keep the one with approverroleid set
    await pool.query(`
      DELETE FROM approvallevels a USING approvallevels b
      WHERE a.workflowid = $1 AND b.workflowid = $1
        AND a.levelorder = b.levelorder
        AND a.levelid <> b.levelid
        AND (b.approverroleid IS NOT NULL AND a.approverroleid IS NULL
             OR (a.approverroleid IS NULL) = (b.approverroleid IS NULL) AND a.createdat > b.createdat)
    `, [workflow.workflowid]);
    const result = await pool.query(`
      SELECT DISTINCT ON (al.levelorder) al.levelid, al.levelorder, al.levelname, al.approverroleid, al.approverrolecode,
             al.escalationhours, al.isrequired, r.rolename as approverrolename
      FROM approvallevels al
      LEFT JOIN roles r ON al.approverroleid = r.roleid
      WHERE al.workflowid = $1
      ORDER BY al.levelorder ASC, al.approverroleid IS NULL ASC, al.createdat ASC
    `, [workflow.workflowid]);
    res.json({
      success: true,
      data: {
        workflowId: workflow.workflowid,
        workflowName: workflow.workflowname,
        levels: result.rows.map((l: any) => ({
          id: l.levelid,
          order: l.levelorder,
          name: l.levelname,
          roleId: l.approverroleid,
          roleCode: l.approverrolecode,
          roleName: l.approverrolename,
          escalationHours: l.escalationhours,
          isRequired: l.isrequired,
        })),
      },
    });
  } catch (error) {
    console.error('Error fetching approval levels for manage:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch approval levels' });
  }
});

// POST /api/config/approval-levels - Add a new approval level
app.post('/api/config/approval-levels', requireRole(...ADMIN), async (req, res) => {
  try {
    const tenantId = await getTenantId(pool);
    const { name, roleId, roleCode, escalationHours, isRequired } = req.body;
    if (!name || !roleCode) {
      return res.status(400).json({ success: false, message: 'Level name and role are required' });
    }
    const wfResult = await pool.query(
      `SELECT workflowid FROM approvalworkflows WHERE tenantid = $1 AND isactive = true ORDER BY createdat ASC LIMIT 1`,
      [tenantId]
    );
    if (wfResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'No active workflow found' });
    }
    const workflowId = wfResult.rows[0].workflowid;
    const orderResult = await pool.query(
      `SELECT COALESCE(MAX(levelorder), 0) + 1 as nextorder FROM approvallevels WHERE workflowid = $1`,
      [workflowId]
    );
    const nextOrder = orderResult.rows[0].nextorder;
    const result = await pool.query(
      `INSERT INTO approvallevels (workflowid, levelorder, levelname, approverroleid, approverrolecode, escalationhours, isrequired)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING levelid`,
      [workflowId, nextOrder, name, roleId || null, roleCode, escalationHours || 48, isRequired !== false]
    );
    await logAudit(req, 'Created', 'ApprovalLevel', result.rows[0].levelid, `Added approval level "${name}" at order ${nextOrder}`);
    res.json({ success: true, data: { id: result.rows[0].levelid, order: nextOrder } });
  } catch (error) {
    console.error('Error creating approval level:', error);
    res.status(500).json({ success: false, message: 'Failed to create approval level' });
  }
});

// PUT /api/config/approval-levels/:levelId - Update an approval level
app.put('/api/config/approval-levels/:levelId', requireRole(...ADMIN), async (req, res) => {
  try {
    const { levelId } = req.params;
    const { name, roleId, roleCode, escalationHours, isRequired } = req.body;
    const sets: string[] = [];
    const params: any[] = [];
    let idx = 1;
    if (name !== undefined) { sets.push(`levelname = $${idx++}`); params.push(name); }
    if (roleId !== undefined) { sets.push(`approverroleid = $${idx++}`); params.push(roleId || null); }
    if (roleCode !== undefined) { sets.push(`approverrolecode = $${idx++}`); params.push(roleCode); }
    if (escalationHours !== undefined) { sets.push(`escalationhours = $${idx++}`); params.push(escalationHours); }
    if (isRequired !== undefined) { sets.push(`isrequired = $${idx++}`); params.push(isRequired); }
    if (sets.length === 0) return res.status(400).json({ success: false, message: 'No fields to update' });
    params.push(levelId);
    await pool.query(`UPDATE approvallevels SET ${sets.join(', ')} WHERE levelid = $${idx}`, params);
    await logAudit(req, 'Updated', 'ApprovalLevel', levelId, `Updated approval level: ${JSON.stringify(req.body)}`);
    res.json({ success: true });
  } catch (error) {
    console.error('Error updating approval level:', error);
    res.status(500).json({ success: false, message: 'Failed to update approval level' });
  }
});

// PUT /api/config/approval-levels-reorder - Reorder approval levels
app.put('/api/config/approval-levels-reorder', requireRole(...ADMIN), async (req, res) => {
  try {
    const { levels } = req.body;
    if (!Array.isArray(levels)) return res.status(400).json({ success: false, message: 'levels array required' });
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      for (const { id, order } of levels) {
        await client.query('UPDATE approvallevels SET levelorder = $1 WHERE levelid = $2', [order, id]);
      }
      await client.query('COMMIT');
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
    await logAudit(req, 'Reordered', 'ApprovalLevel', 'batch', `Reordered ${levels.length} approval levels`);
    res.json({ success: true });
  } catch (error) {
    console.error('Error reordering approval levels:', error);
    res.status(500).json({ success: false, message: 'Failed to reorder approval levels' });
  }
});

// DELETE /api/config/approval-levels/:levelId - Delete an approval level
app.delete('/api/config/approval-levels/:levelId', requireRole(...ADMIN), async (req, res) => {
  try {
    const { levelId } = req.params;
    // Check if level is referenced in approvalhistory
    const historyCheck = await pool.query(
      `SELECT COUNT(*) as cnt FROM approvalhistory WHERE levelid = $1`, [levelId]
    );
    if (parseInt(historyCheck.rows[0].cnt) > 0) {
      return res.status(400).json({ success: false, message: 'Cannot delete: this level has existing approval history records. You can edit or reorder it instead.' });
    }
    const levelInfo = await pool.query('SELECT levelname, levelorder, workflowid FROM approvallevels WHERE levelid = $1', [levelId]);
    if (levelInfo.rows.length === 0) return res.status(404).json({ success: false, message: 'Level not found' });
    const { levelname, levelorder, workflowid } = levelInfo.rows[0];
    await pool.query('DELETE FROM approvallevels WHERE levelid = $1', [levelId]);
    // Re-number remaining levels
    const remaining = await pool.query(
      'SELECT levelid FROM approvallevels WHERE workflowid = $1 ORDER BY levelorder ASC',
      [workflowid]
    );
    for (let i = 0; i < remaining.rows.length; i++) {
      await pool.query('UPDATE approvallevels SET levelorder = $1 WHERE levelid = $2', [i + 1, remaining.rows[i].levelid]);
    }
    await logAudit(req, 'Deleted', 'ApprovalLevel', levelId, `Deleted approval level "${levelname}" (was order ${levelorder})`);
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting approval level:', error);
    res.status(500).json({ success: false, message: 'Failed to delete approval level' });
  }
});

// PUT /api/v1/config/tenant - Update tenant info
app.put(['/api/v1/config/tenant', '/api/config/tenant'], async (req, res) => {
  try {
    const tenantId = await getTenantId(pool);
    const { name, contactEmail, contactPhone, address, logoUrl, primaryColor, secondaryColor } = req.body;

    // Build dynamic SET clause
    const sets: string[] = [];
    const params: any[] = [];
    let idx = 1;

    if (name !== undefined) { sets.push(`tenantname = $${idx++}`); params.push(name); }
    if (contactEmail !== undefined) { sets.push(`contactemail = $${idx++}`); params.push(contactEmail); }
    if (contactPhone !== undefined) { sets.push(`contactphone = $${idx++}`); params.push(contactPhone); }
    if (address !== undefined) { sets.push(`address = $${idx++}`); params.push(address); }
    if (logoUrl !== undefined) { sets.push(`logourl = $${idx++}`); params.push(logoUrl || null); }
    if (primaryColor !== undefined) { sets.push(`primarycolor = $${idx++}`); params.push(primaryColor); }
    if (secondaryColor !== undefined) { sets.push(`secondarycolor = $${idx++}`); params.push(secondaryColor); }

    if (sets.length === 0) {
      return res.status(400).json({ success: false, message: 'No fields to update' });
    }

    sets.push(`updatedat = NOW()`);
    params.push(tenantId);

    const result = await pool.query(
      `UPDATE tenants SET ${sets.join(', ')} WHERE tenantid = $${idx}
       RETURNING tenantid, tenantcode, tenantname, subdomain, domain, logourl,
                 primarycolor, secondarycolor, contactemail, contactphone,
                 address, isactive`,
      params
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Tenant not found' });
    }

    const t = result.rows[0];
    res.json({
      success: true,
      data: {
        id: t.tenantid,
        code: t.tenantcode,
        name: t.tenantname,
        subdomain: t.subdomain,
        domain: t.domain || null,
        logoUrl: t.logourl || null,
        primaryColor: t.primarycolor || null,
        secondaryColor: t.secondarycolor || null,
        contactEmail: t.contactemail || null,
        contactPhone: t.contactphone || null,
        address: t.address || null,
        isActive: t.isactive,
      },
    });
  } catch (error) {
    console.error('Error updating tenant info:', error);
    res.status(500).json({ success: false, message: 'Failed to update tenant info' });
  }
});

// =============================================================================
// LANDING PAGE CONFIG ENDPOINTS
// =============================================================================

// GET /api/config/landing-page - Fetch landing page config + images (public)
app.get(['/api/v1/config/landing-page', '/api/config/landing-page'], async (req, res) => {
  try {
    const tenantId = await getTenantId(pool);
    const configResult = await pool.query(
      'SELECT landingpageconfig, logourl FROM tenants WHERE tenantid = $1',
      [tenantId]
    );
    const config = configResult.rows[0]?.landingpageconfig || null;
    const tenantLogoUrl = configResult.rows[0]?.logourl || null;

    const imagesResult = await pool.query(
      `SELECT section, slotkey, title, imagedata, mimetype
       FROM landingpageimages
       WHERE tenantid = $1 AND isactive = true
       ORDER BY displayorder`,
      [tenantId]
    );

    const images: Record<string, string> = {};
    for (const img of imagesResult.rows) {
      const key = `${img.section}/${img.slotkey}`;
      images[key] = `data:${img.mimetype};base64,${img.imagedata}`;
    }

    // Fall back to tenant logo if no landing page branding logo uploaded
    if (!images['branding/logo'] && tenantLogoUrl) {
      images['branding/logo'] = tenantLogoUrl;
    }

    res.set('Cache-Control', 'no-cache');
    res.json({ success: true, data: { config, images } });
  } catch (error) {
    console.error('Error fetching landing page config:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch landing page config' });
  }
});

// PUT /api/config/landing-page - Save landing page config (text only)
app.put(['/api/v1/config/landing-page', '/api/config/landing-page'], async (req, res) => {
  try {
    const tenantId = await getTenantId(pool);
    const config = req.body;

    await pool.query(
      'UPDATE tenants SET landingpageconfig = $1, updatedat = NOW() WHERE tenantid = $2',
      [config ? JSON.stringify(config) : null, tenantId]
    );

    res.json({ success: true, message: 'Landing page config saved' });
  } catch (error) {
    console.error('Error saving landing page config:', error);
    res.status(500).json({ success: false, message: 'Failed to save landing page config' });
  }
});

// POST /api/config/landing-page/image - Upload/replace single image
app.post(['/api/v1/config/landing-page/image', '/api/config/landing-page/image'], async (req, res) => {
  try {
    const tenantId = await getTenantId(pool);
    const { section, slotKey, imageData, title, mimeType } = req.body;

    if (!section || !slotKey || !imageData) {
      return res.status(400).json({ success: false, message: 'section, slotKey, and imageData are required' });
    }

    // Strip data: prefix if present
    const cleanData = imageData.replace(/^data:[^;]+;base64,/, '');
    const mime = mimeType || 'image/jpeg';

    const result = await pool.query(
      `INSERT INTO landingpageimages (tenantid, section, slotkey, title, imagedata, mimetype)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (tenantid, section, slotkey)
       DO UPDATE SET imagedata = EXCLUDED.imagedata, mimetype = EXCLUDED.mimetype,
                     title = EXCLUDED.title, isactive = true, createdat = CURRENT_TIMESTAMP
       RETURNING id`,
      [tenantId, section, slotKey, title || null, cleanData, mime]
    );

    res.json({
      success: true,
      data: {
        id: result.rows[0].id,
        dataUrl: `data:${mime};base64,${cleanData}`
      }
    });
  } catch (error) {
    console.error('Error uploading landing page image:', error);
    res.status(500).json({ success: false, message: 'Failed to upload image' });
  }
});

// DELETE /api/config/landing-page/image/:section/:slotKey - Remove image
app.delete(['/api/v1/config/landing-page/image/:section/:slotKey', '/api/config/landing-page/image/:section/:slotKey'], async (req, res) => {
  try {
    const tenantId = await getTenantId(pool);
    const { section, slotKey } = req.params;

    await pool.query(
      'UPDATE landingpageimages SET isactive = false WHERE tenantid = $1 AND section = $2 AND slotkey = $3',
      [tenantId, section, slotKey]
    );

    res.json({ success: true, message: 'Image removed' });
  } catch (error) {
    console.error('Error removing landing page image:', error);
    res.status(500).json({ success: false, message: 'Failed to remove image' });
  }
});

// =============================================================================
// SUPERADMIN ENDPOINTS (also handle /api paths for compatibility)
// =============================================================================

// Get all tenants (SuperAdmin)
app.get(['/api/v1/superadmin/tenants', '/api/superadmin/tenants'], async (req, res) => {
  try {
    const tenantsResult = await pool.query(`
      SELECT 
        t.tenantid as id,
        t.tenantname as name,
        t.tenantcode as code,
        t.subdomain,
        t.contactemail,
        t.isactive,
        t.createdat,
        (SELECT COUNT(*) FROM users u WHERE u.tenantid = t.tenantid) as usercount,
        (SELECT COUNT(*) FROM hostels h WHERE h.tenantid = t.tenantid) as hostelcount,
        (SELECT COUNT(*) FROM bookings b WHERE b.tenantid = t.tenantid) as bookingcount
      FROM tenants t
      ORDER BY t.tenantname
    `);

    const tenants = tenantsResult.rows.map(t => ({
      id: t.id,
      name: t.name,
      code: t.code,
      subdomain: t.subdomain,
      domain: t.subdomain, // Use subdomain as domain for backwards compatibility
      contactEmail: t.contactemail,
      userCount: parseInt(t.usercount) || 0,
      hostelCount: parseInt(t.hostelcount) || 0,
      bookingCount: parseInt(t.bookingcount) || 0,
      isActive: t.isactive,
      createdAt: t.createdat,
    }));

    res.json({
      success: true,
      data: tenants,
      message: 'Tenants retrieved successfully',
    });
  } catch (error) {
    console.error('Error fetching tenants:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch tenants' });
  }
});

// Get global analytics (SuperAdmin)
app.get(['/api/v1/superadmin/analytics', '/api/superadmin/analytics'], async (req, res) => {
  try {
    // Get counts
    const tenantsCount = await pool.query('SELECT COUNT(*) as total, COUNT(*) FILTER (WHERE isactive = true) as active FROM tenants');
    const usersCount = await pool.query('SELECT COUNT(*) as total, COUNT(*) FILTER (WHERE isactive = true) as active FROM users');
    const bookingsCount = await pool.query(`
      SELECT 
        COUNT(*) as total,
        COUNT(*) FILTER (WHERE status IN ('Confirmed', 'CheckedIn')) as active
      FROM bookings
    `);
    
    // Get revenue
    const revenue = await pool.query(`
      SELECT 
        COALESCE(SUM(amount), 0) as total,
        COALESCE(SUM(amount) FILTER (WHERE createdat >= date_trunc('month', CURRENT_DATE)), 0) as monthly
      FROM payments 
      WHERE status = 'Completed'
    `);

    // Get bookings by status
    const bookingsByStatus = await pool.query(`
      SELECT status, COUNT(*) as count
      FROM bookings
      GROUP BY status
    `);

    // Get users by role
    const usersByRole = await pool.query(`
      SELECT r.rolename, COUNT(ur.userid) as count
      FROM roles r
      LEFT JOIN userroles ur ON r.roleid = ur.roleid
      GROUP BY r.rolename
    `);

    // Get revenue by tenant
    const revenueByTenant = await pool.query(`
      SELECT 
        t.tenantid,
        t.tenantname as tenantname,
        COALESCE(SUM(p.amount), 0) as revenue,
        COUNT(DISTINCT b.bookingid) as bookingcount
      FROM tenants t
      LEFT JOIN bookings b ON b.tenantid = t.tenantid
      LEFT JOIN payments p ON p.bookingid = b.bookingid AND p.status = 'Completed'
      GROUP BY t.tenantid, t.tenantname
      ORDER BY revenue DESC
      LIMIT 10
    `);

    // Get daily trend (last 30 days)
    const dailyTrend = await pool.query(`
      SELECT 
        date_trunc('day', createdat)::date as date,
        COUNT(*) as newbookings,
        COALESCE(SUM(totalamount), 0) as revenue
      FROM bookings
      WHERE createdat >= CURRENT_DATE - INTERVAL '30 days'
      GROUP BY date_trunc('day', createdat)
      ORDER BY date
    `);

    const analytics = {
      totalTenants: parseInt(tenantsCount.rows[0]?.total) || 0,
      activeTenants: parseInt(tenantsCount.rows[0]?.active) || 0,
      totalUsers: parseInt(usersCount.rows[0]?.total) || 0,
      activeUsers: parseInt(usersCount.rows[0]?.active) || 0,
      totalBookings: parseInt(bookingsCount.rows[0]?.total) || 0,
      activeBookings: parseInt(bookingsCount.rows[0]?.active) || 0,
      totalRevenue: parseFloat(revenue.rows[0]?.total) || 0,
      monthlyRevenue: parseFloat(revenue.rows[0]?.monthly) || 0,
      bookingsByStatus: bookingsByStatus.rows.reduce((acc: Record<string, number>, row: any) => {
        acc[row.status || 'Unknown'] = parseInt(row.count) || 0;
        return acc;
      }, {}),
      usersByRole: usersByRole.rows.reduce((acc: Record<string, number>, row: any) => {
        acc[row.rolename || 'Unknown'] = parseInt(row.count) || 0;
        return acc;
      }, {}),
      revenueByTenant: revenueByTenant.rows.map((row: any) => ({
        tenantId: row.tenantid,
        tenantName: row.tenantname,
        revenue: parseFloat(row.revenue) || 0,
        bookingCount: parseInt(row.bookingcount) || 0,
      })),
      dailyTrend: dailyTrend.rows.map((row: any) => ({
        date: row.date,
        newBookings: parseInt(row.newbookings) || 0,
        revenue: parseFloat(row.revenue) || 0,
      })),
    };

    res.json({
      success: true,
      data: analytics,
      message: 'Analytics retrieved successfully',
    });
  } catch (error) {
    console.error('Error fetching analytics:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch analytics' });
  }
});

// Get all users across tenants (SuperAdmin)
app.get(['/api/v1/superadmin/users', '/api/superadmin/users'], async (req, res) => {
  try {
    const { searchTerm, tenantId, role, isActive, page = '1', pageSize = '20' } = req.query;
    const pageNum = parseInt(page as string) || 1;
    const pageSizeNum = parseInt(pageSize as string) || 20;
    const offset = (pageNum - 1) * pageSizeNum;

    let whereConditions: string[] = [];
    let params: any[] = [];
    let paramIndex = 1;

    if (searchTerm) {
      whereConditions.push(`(
        LOWER(u.email) LIKE LOWER($${paramIndex}) OR
        LOWER(u.firstname) LIKE LOWER($${paramIndex}) OR
        LOWER(u.lastname) LIKE LOWER($${paramIndex}) OR
        LOWER(u.department) LIKE LOWER($${paramIndex})
      )`);
      params.push(`%${searchTerm}%`);
      paramIndex++;
    }

    if (tenantId) {
      whereConditions.push(`u.tenantid = $${paramIndex}`);
      params.push(tenantId);
      paramIndex++;
    }

    if (role) {
      whereConditions.push(`EXISTS (
        SELECT 1 FROM userroles ur 
        JOIN roles r ON ur.roleid = r.roleid 
        WHERE ur.userid = u.userid AND r.rolename = $${paramIndex}
      )`);
      params.push(role);
      paramIndex++;
    }

    if (isActive === 'true') {
      whereConditions.push(`u.isactive = true`);
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    // Get total count
    const countResult = await pool.query(
      `SELECT COUNT(*) as total FROM users u ${whereClause}`,
      params
    );
    const totalCount = parseInt(countResult.rows[0]?.total) || 0;

    // Get users with pagination
    const usersResult = await pool.query(`
      SELECT
        u.userid as id,
        u.email,
        u.firstname,
        u.lastname,
        u.phone,
        u.department,
        u.isactive,
        u.lastloginat,
        u.tenantid,
        t.tenantname as tenantname,
        COALESCE(json_agg(json_build_object('id', ur.userroleid, 'code', r.rolecode, 'name', r.rolename)) FILTER (WHERE r.roleid IS NOT NULL), '[]') as roles,
        (SELECT h.hostelname FROM hostelwardens hw JOIN hostels h ON h.hostelid = hw.hostelid WHERE hw.userid = u.userid AND hw.isprimary = true LIMIT 1) as assigned_hostelname
      FROM users u
      LEFT JOIN tenants t ON u.tenantid = t.tenantid
      LEFT JOIN userroles ur ON u.userid = ur.userid
      LEFT JOIN roles r ON ur.roleid = r.roleid
      ${whereClause}
      GROUP BY u.userid, u.email, u.firstname, u.lastname, u.phone, u.department,
               u.isactive, u.lastloginat, u.tenantid, t.tenantname
      ORDER BY u.firstname, u.lastname
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `, [...params, pageSizeNum, offset]);

    const users = usersResult.rows.map((u: any) => {
      const roles = typeof u.roles === 'string' ? JSON.parse(u.roles) : (u.roles || []);
      return {
        id: u.id,
        email: u.email,
        firstName: u.firstname,
        lastName: u.lastname,
        fullName: `${u.firstname || ''} ${u.lastname || ''}`.trim(),
        phone: u.phone,
        department: u.department,
        isActive: u.isactive,
        lastLoginAt: u.lastloginat,
        tenantId: u.tenantid,
        tenantName: u.tenantname,
        roles,
        assignedHostelName: u.assigned_hostelname || null,
        canImpersonate: !roles.some((r: any) => r.code === 'SUPER_ADMIN'),
      };
    });

    res.json({
      success: true,
      data: {
        items: users,
        page: pageNum,
        pageSize: pageSizeNum,
        totalCount,
        totalPages: Math.ceil(totalCount / pageSizeNum),
        hasNextPage: pageNum * pageSizeNum < totalCount,
        hasPreviousPage: pageNum > 1,
      },
      message: 'Users retrieved successfully',
    });
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch users' });
  }
});

// Start impersonation (SuperAdmin) - placeholder, returns mock response
app.post(['/api/v1/superadmin/impersonate', '/api/superadmin/impersonate'], async (req, res) => {
  try {
    const { targetUserId, mode } = req.body;

    // Get target user with roles as JSON objects (matching /api/users format)
    const userResult = await pool.query(`
      SELECT u.*, t.tenantname as tenantname,
             COALESCE(json_agg(json_build_object('id', ur.userroleid, 'code', r.rolecode, 'name', r.rolename)) FILTER (WHERE r.roleid IS NOT NULL), '[]') as roles
      FROM users u
      LEFT JOIN tenants t ON u.tenantid = t.tenantid
      LEFT JOIN userroles ur ON u.userid = ur.userid
      LEFT JOIN roles r ON ur.roleid = r.roleid
      WHERE u.userid = $1
      GROUP BY u.userid, t.tenantname
    `, [targetUserId]);

    if (userResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const user = userResult.rows[0];
    const roles = typeof user.roles === 'string' ? JSON.parse(user.roles) : (user.roles || []);

    res.json({
      success: true,
      data: {
        session: {
          id: `session-${Date.now()}`,
          adminUserId: 'admin-user-id',
          adminUserName: 'SuperAdmin',
          targetUserId: user.userid,
          targetUserName: `${user.firstname} ${user.lastname}`.trim(),
          targetUserEmail: user.email,
          targetUserRoles: roles,
          targetTenantId: user.tenantid,
          targetTenantName: user.tenantname,
          mode: mode || 'view_only',
          startedAt: new Date().toISOString(),
          expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
          isActive: true,
          remainingMinutes: 60,
        },
        impersonatedUser: {
          id: user.userid,
          email: user.email,
          firstName: user.firstname,
          lastName: user.lastname,
          roles,
          tenantId: user.tenantid,
        },
        accessToken: signAccessToken({
          sub: user.userid,
          email: user.email,
          roles: roles.map((r: any) => (r.code || r.name || '').toUpperCase().replace(/\s+/g, '_')),
          tenant_id: user.tenantid,
          org_code: 'nitc',
        }),
        refreshToken: signRefreshToken({
          sub: user.userid,
          email: user.email,
          roles: roles.map((r: any) => (r.code || r.name || '').toUpperCase().replace(/\s+/g, '_')),
          tenant_id: user.tenantid,
          org_code: 'nitc',
        }),
      },
      message: 'Impersonation started successfully',
    });
  } catch (error) {
    console.error('Error starting impersonation:', error);
    res.status(500).json({ success: false, message: 'Failed to start impersonation' });
  }
});

// End impersonation (SuperAdmin)
app.post(['/api/v1/superadmin/impersonate/end', '/api/superadmin/impersonate/end'], async (req, res) => {
  res.json({
    success: true,
    data: null,
    message: 'Impersonation ended successfully',
  });
});

// SuperAdmin: Get tenant by ID
app.get(['/api/v1/superadmin/tenants/:id', '/api/superadmin/tenants/:id'], async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT t.tenantid, t.tenantname, t.tenantcode, t.subdomain, t.contactemail, t.isactive, t.createdat,
              (SELECT COUNT(*) FROM users u WHERE u.tenantid = t.tenantid) as usercount,
              (SELECT COUNT(*) FROM hostels h WHERE h.tenantid = t.tenantid) as hostelcount,
              (SELECT COUNT(*) FROM bookings b WHERE b.tenantid = t.tenantid) as bookingcount
       FROM tenants t WHERE t.tenantid = $1`, [req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Tenant not found' });
    const t = result.rows[0];
    res.json({ success: true, data: {
      id: t.tenantid, name: t.tenantname, code: t.tenantcode, subdomain: t.subdomain,
      contactEmail: t.contactemail, isActive: t.isactive, createdAt: t.createdat,
      userCount: parseInt(t.usercount), hostelCount: parseInt(t.hostelcount), bookingCount: parseInt(t.bookingcount),
    }});
  } catch (error) { console.error('Error fetching tenant:', error); res.status(500).json({ success: false, message: 'Failed to fetch tenant' }); }
});

// SuperAdmin: Get user by ID (cross-tenant)
app.get(['/api/v1/superadmin/users/:id', '/api/superadmin/users/:id'], async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT u.*, t.tenantname, t.tenantcode, h.hostelname
       FROM users u
       LEFT JOIN tenants t ON u.tenantid = t.tenantid
       LEFT JOIN hostels h ON u.hostelid = h.hostelid
       WHERE u.userid = $1`, [req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'User not found' });
    const u = result.rows[0];
    const roles = await pool.query('SELECT r.rolename, r.rolecode FROM userroles ur JOIN roles r ON ur.roleid = r.roleid WHERE ur.userid = $1', [u.userid]);
    res.json({ success: true, data: {
      id: u.userid, email: u.email, firstName: u.firstname, lastName: u.lastname,
      displayName: `${u.firstname || ''} ${u.lastname || ''}`.trim(),
      phone: u.phone, department: u.department, designation: u.designation,
      isActive: u.isactive, createdAt: u.createdat,
      tenantId: u.tenantid, tenantName: u.tenantname,
      hostelId: u.hostelid, hostelName: u.hostelname,
      roles: roles.rows.map((r: any) => r.rolename),
    }});
  } catch (error) { console.error('Error fetching user:', error); res.status(500).json({ success: false, message: 'Failed to fetch user' }); }
});

// SuperAdmin: Health check
app.get(['/api/v1/superadmin/health', '/api/superadmin/health'], async (_req, res) => {
  try {
    const start = Date.now();
    await pool.query('SELECT 1');
    const dbLatency = Date.now() - start;
    res.json({ success: true, data: {
      status: 'healthy', timestamp: new Date().toISOString(),
      database: { connected: true, latencyMs: dbLatency },
      uptime: process.uptime(),
    }});
  } catch (error) {
    res.json({ success: true, data: { status: 'degraded', database: { connected: false }, error: String(error) } });
  }
});

// SuperAdmin: Impersonation - current, history, validate
app.get(['/api/v1/superadmin/impersonate/current', '/api/superadmin/impersonate/current'], async (_req, res) => {
  res.json({ success: true, data: null });
});

app.get(['/api/v1/superadmin/impersonate/history', '/api/superadmin/impersonate/history'], async (_req, res) => {
  try {
    // Check if table exists first
    const tableCheck = await pool.query(
      `SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'impersonationsessions')`
    );
    if (!tableCheck.rows[0].exists) {
      return res.json({ success: true, data: [] });
    }
    const result = await pool.query(
      `SELECT * FROM impersonationsessions ORDER BY startedat DESC LIMIT 50`
    );
    res.json({ success: true, data: result.rows.map((s: any) => ({
      id: s.impersonationsessionid, adminUserId: s.adminuserid,
      targetUserId: s.targetuserid, targetTenantId: s.targettenantid,
      startedAt: s.startedat, endedAt: s.endedat, reason: s.reason,
    })) });
  } catch (error) { console.error('Error fetching impersonation history:', error); res.status(500).json({ success: false, message: 'Failed to fetch history' }); }
});

app.get(['/api/v1/superadmin/impersonate/validate/:sessionId', '/api/superadmin/impersonate/validate/:sessionId'], async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM impersonationsessions WHERE impersonationsessionid = $1', [req.params.sessionId]);
    if (result.rows.length === 0) return res.json({ success: true, data: { valid: false } });
    const s = result.rows[0];
    res.json({ success: true, data: { valid: !s.endedat, session: { id: s.impersonationsessionid, targetUserId: s.targetuserid } } });
  } catch (error) { res.status(500).json({ success: false, message: 'Validation failed' }); }
});

// =============================================================================
// AUDIT LOG ENDPOINT
// =============================================================================
app.get('/api/audit-logs', requireRole(...ADMIN), async (req, res) => {
  try {
    const tenantId = await getTenantId(pool);
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const pageSize = Math.min(100, Math.max(1, parseInt(req.query.pageSize as string) || 20));
    const { entityType, action, userId, startDate, endDate } = req.query;

    const conditions = ['tenantid = $1'];
    const params: any[] = [tenantId];
    let idx = 2;

    if (entityType) { conditions.push(`entitytype = $${idx++}`); params.push(entityType); }
    if (action) { conditions.push(`action = $${idx++}`); params.push(action); }
    if (userId) { conditions.push(`userid = $${idx++}`); params.push(userId); }
    if (startDate) { conditions.push(`createdat >= $${idx++}`); params.push(startDate); }
    if (endDate) { conditions.push(`createdat <= $${idx++}`); params.push(endDate); }

    const where = conditions.join(' AND ');

    const countResult = await pool.query(`SELECT COUNT(*) as total FROM auditlogs WHERE ${where}`, params);
    const total = parseInt(countResult.rows[0].total);

    const offset = (page - 1) * pageSize;
    const dataResult = await pool.query(
      `SELECT logid, userid, action, entitytype, entityid, oldvalue, newvalue, ipaddress, createdat
       FROM auditlogs WHERE ${where}
       ORDER BY createdat DESC
       LIMIT $${idx++} OFFSET $${idx++}`,
      [...params, pageSize, offset]
    );

    res.json({
      success: true,
      data: dataResult.rows.map((r: any) => ({
        id: r.logid,
        userId: r.userid,
        action: r.action,
        entityType: r.entitytype,
        entityId: r.entityid,
        details: r.newvalue,
        oldValue: r.oldvalue,
        ipAddress: r.ipaddress,
        createdAt: r.createdat,
      })),
      pagination: {
        currentPage: page,
        pageSize,
        totalItems: total,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (error) {
    console.error('Error fetching audit logs:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch audit logs' });
  }
});

// =====================================================
// SSE ENDPOINT — Real-time notifications
// =====================================================
app.get('/api/notifications/stream', (req, res) => {
  const tokenParam = req.query.token as string;
  if (!tokenParam) return res.status(401).json({ error: 'Token required' });
  let payload;
  try {
    payload = verifyToken(tokenParam);
  } catch {
    return res.status(401).json({ error: 'Invalid token' });
  }
  const userId = payload.sub;

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write(`event: connected\ndata: ${JSON.stringify({ userId })}\n\n`);

  // Register client
  if (!sseClients.has(userId)) sseClients.set(userId, new Set());
  sseClients.get(userId)!.add(res);

  // 30s heartbeat
  const heartbeat = setInterval(() => {
    try { res.write(': heartbeat\n\n'); } catch { /* disconnected */ }
  }, 30_000);

  req.on('close', () => {
    clearInterval(heartbeat);
    sseClients.get(userId)?.delete(res);
    if (sseClients.get(userId)?.size === 0) sseClients.delete(userId);
  });
});

// =====================================================
// NOTIFICATION PREFERENCES ENDPOINTS
// =====================================================
app.get('/api/notification-preferences', authMiddleware, async (req: any, res) => {
  try {
    const userId = req.user.userId;
    const result = await pool.query(
      'SELECT notificationtype, channel, enabled FROM notificationpreferences WHERE userid = $1',
      [userId]
    );
    res.json({ data: result.rows });
  } catch (error) {
    console.error('Error fetching notification preferences:', error);
    res.status(500).json({ error: 'Failed to fetch preferences' });
  }
});

app.put('/api/notification-preferences', authMiddleware, async (req: any, res) => {
  try {
    const userId = req.user.userId;
    const { preferences } = req.body; // Array of { notificationType, channel, enabled }
    if (!Array.isArray(preferences)) return res.status(400).json({ error: 'preferences must be an array' });

    for (const pref of preferences) {
      await pool.query(`
        INSERT INTO notificationpreferences (preferenceid, userid, notificationtype, channel, enabled, createdat)
        VALUES (gen_random_uuid(), $1, $2, $3, $4, NOW())
        ON CONFLICT (userid, notificationtype, channel)
        DO UPDATE SET enabled = $4, updatedat = NOW()
      `, [userId, pref.notificationType, pref.channel, pref.enabled]);
    }
    res.json({ success: true, message: 'Preferences saved' });
  } catch (error) {
    console.error('Error saving notification preferences:', error);
    res.status(500).json({ error: 'Failed to save preferences' });
  }
});

// =====================================================
// FACULTY LOOKUP ENDPOINT
// =====================================================
app.get('/api/users/lookup', async (req, res) => {
  try {
    const email = (req.query.email as string || '').trim().toLowerCase();
    if (!email || email.length < 3) return res.json({ found: false });
    const result = await pool.query(`
      SELECT u.userid, u.email, u.firstname, u.lastname, u.department, u.designation,
             STRING_AGG(r.rolename, ', ') as roles
      FROM users u
      LEFT JOIN userroles ur ON u.userid = ur.userid
      LEFT JOIN roles r ON ur.roleid = r.roleid
      WHERE LOWER(u.email) = $1 AND u.isactive = true
      GROUP BY u.userid, u.email, u.firstname, u.lastname, u.department, u.designation
    `, [email]);
    if (result.rows.length === 0) return res.json({ found: false });
    const u = result.rows[0];
    res.json({
      found: true,
      user: {
        id: u.userid,
        email: u.email,
        fullName: `${u.firstname || ''} ${u.lastname || ''}`.trim(),
        department: u.department || '',
        designation: u.designation || '',
        roles: u.roles || '',
      },
    });
  } catch (error) {
    console.error('Error looking up user:', error);
    res.status(500).json({ found: false });
  }
});

// Start server immediately to satisfy deployment health checks
const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
});

// Serve static files from frontend build in production
const frontendDistPath = path.join(__dirname, '../frontend/dist');
app.use(express.static(frontendDistPath));

// Handle client-side routing - serve index.html for all non-API routes
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api') && !req.path.startsWith('/objects') && !req.path.startsWith('/health')) {
    res.sendFile(path.join(frontendDistPath, 'index.html'), (err) => {
      if (err) {
        res.status(200).send('<!DOCTYPE html><html><head><title>NITC Hostels</title></head><body><h1>Loading...</h1></body></html>');
      }
    });
  }
});
