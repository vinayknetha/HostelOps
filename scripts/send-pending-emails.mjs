import pg from 'pg';
import nodemailer from 'nodemailer';
import fs from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const envPath = path.resolve(__dirname, '../hostel-management-system/hostel-management-system/server/.env');
const envContent = fs.readFileSync(envPath, 'utf8');
for (const line of envContent.split('\n')) {
  const idx = line.indexOf('=');
  if (idx > 0 && !line.trimStart().startsWith('#')) {
    process.env[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
  }
}

const connStr = process.env.DATABASE_URL || '';
const pool = new pg.Pool({
  connectionString: connStr,
  ...(connStr.includes('sslmode=require') ? { ssl: { rejectUnauthorized: false } } : {}),
});

// Check SMTP config
if (!process.env.SMTP_HOST || !process.env.SMTP_USER) {
  console.error('SMTP not configured in .env (need SMTP_HOST, SMTP_USER, SMTP_PASS)');
  console.log('Available env keys:', Object.keys(process.env).filter(k => k.startsWith('SMTP')));
  await pool.end();
  process.exit(1);
}

const transport = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: parseInt(process.env.SMTP_PORT || '587', 10),
  secure: process.env.SMTP_PORT === '465',
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
});

const fromName = process.env.SMTP_FROM_NAME || 'HostelOps';
const fromAddr = process.env.SMTP_FROM || process.env.SMTP_USER;

const client = await pool.connect();
try {
  // Reset stuck rows first
  await client.query(`
    UPDATE notifications SET status = 'Pending', updatedat = NOW()
    WHERE channel = 'Email' AND status = 'Processing'
  `);

  // Claim and send pending emails to @gmail.com
  const result = await client.query(`
    UPDATE notifications SET status = 'Processing', updatedat = NOW()
    WHERE notificationid IN (
      SELECT notificationid FROM notifications
      WHERE channel = 'Email' AND status = 'Pending'
        AND recipientemail = 'vinayknetha@gmail.com'
      ORDER BY createdat ASC
      LIMIT 20
    )
    RETURNING notificationid, recipientemail, subject, body, htmlbody
  `);

  console.log(`Found ${result.rows.length} pending emails to send\n`);

  for (const row of result.rows) {
    try {
      await transport.sendMail({
        from: `"${fromName}" <${fromAddr}>`,
        to: row.recipientemail,
        subject: row.subject || 'Notification',
        text: row.body,
        html: row.htmlbody || undefined,
      });
      await client.query(
        "UPDATE notifications SET status = 'Sent', updatedat = NOW(), sentat = NOW() WHERE notificationid = $1",
        [row.notificationid]
      );
      console.log(`SENT: ${row.subject}`);
    } catch (err) {
      await client.query(
        "UPDATE notifications SET status = 'Failed', updatedat = NOW() WHERE notificationid = $1",
        [row.notificationid]
      );
      console.error(`FAILED: ${row.subject} — ${err.message}`);
    }
  }
} finally {
  client.release();
  pool.end();
}
