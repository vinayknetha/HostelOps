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
  // Check recent email notifications
  const result = await client.query(`
    SELECT notificationid, channel, recipientemail, subject, status, createdat, updatedat, sentat
    FROM notifications
    WHERE channel = 'Email' AND recipientemail = 'vinayknetha@gmail.com'
    ORDER BY createdat DESC
    LIMIT 20
  `);
  console.log('Recent email notifications to vinayknetha@gmail.com:');
  console.table(result.rows.map(r => ({
    id: r.notificationid.substring(0, 8),
    subject: (r.subject || '').substring(0, 50),
    status: r.status,
    created: r.createdat,
    sent: r.sentat,
  })));

  // Check stuck Processing rows
  const stuck = await client.query(`
    SELECT COUNT(*) as count FROM notifications WHERE status = 'Processing'
  `);
  console.log('\nStuck in Processing:', stuck.rows[0].count);

  // Reset stuck rows back to Pending
  if (parseInt(stuck.rows[0].count) > 0) {
    const reset = await client.query(`
      UPDATE notifications SET status = 'Pending', updatedat = NOW()
      WHERE status = 'Processing'
      RETURNING notificationid
    `);
    console.log(`Reset ${reset.rowCount} stuck rows back to Pending`);
  }
} finally {
  client.release();
  pool.end();
}
