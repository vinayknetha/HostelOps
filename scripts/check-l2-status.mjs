import pg from 'pg';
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

// Check L2 notifications for vinay1330100@gmail.com
const r1 = await pool.query(`
  SELECT notificationid, recipientemail, subject, status, retrycount, sentat, updatedat, createdat
  FROM notifications
  WHERE recipientemail = 'vinay1330100@gmail.com'
  ORDER BY createdat DESC LIMIT 10
`);
console.log('Notifications to vinay1330100@gmail.com:');
console.table(r1.rows.map(r => ({
  id: r.notificationid.substring(0, 8),
  subject: (r.subject || '').substring(0, 55),
  status: r.status,
  retries: r.retrycount,
  sent: r.sentat,
  created: r.createdat,
})));

// Also check all notifications for booking BK-TEST-MLXEEP8C
const r2 = await pool.query(`
  SELECT notificationid, recipientemail, channel, subject, status, retrycount, sentat
  FROM notifications
  WHERE referenceid IN (SELECT bookingid FROM bookings WHERE bookingnumber = 'BK-TEST-MLXEEP8C')
  ORDER BY createdat DESC
`);
console.log('\nAll notifications for BK-TEST-MLXEEP8C:');
console.table(r2.rows.map(r => ({
  id: r.notificationid.substring(0, 8),
  to: r.recipientemail,
  channel: r.channel,
  subject: (r.subject || '').substring(0, 50),
  status: r.status,
  retries: r.retrycount,
  sent: r.sentat,
})));

await pool.end();
