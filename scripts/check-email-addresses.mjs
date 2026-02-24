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

const client = await pool.connect();
try {
  // Check for @email.com users
  const users = await client.query(`
    SELECT userid, firstname, lastname, email, isactive
    FROM users WHERE email LIKE '%@email.com'
  `);
  console.log('Users with @email.com:');
  console.table(users.rows);

  // Check notifications sent to @email.com
  const notifs = await client.query(`
    SELECT notificationid, recipientemail, subject, status, createdat
    FROM notifications WHERE recipientemail LIKE '%@email.com'
    ORDER BY createdat DESC LIMIT 10
  `);
  console.log('\nNotifications to @email.com:');
  console.table(notifs.rows.map(r => ({
    id: r.notificationid.substring(0, 8),
    to: r.recipientemail,
    subject: (r.subject || '').substring(0, 50),
    status: r.status,
    created: r.createdat,
  })));
} finally {
  client.release();
  pool.end();
}
