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

// Status summary
const summary = await pool.query(`
  SELECT status, COUNT(*) as count
  FROM notifications
  WHERE channel = 'Email' AND recipientemail = 'vinayknetha@gmail.com'
  GROUP BY status ORDER BY status
`);
console.log('Status summary (vinayknetha@gmail.com emails):');
console.table(summary.rows);

// Check ALL emails including Sent/Failed
const all = await pool.query(`
  SELECT notificationid, subject, status, sentat, updatedat
  FROM notifications
  WHERE channel = 'Email' AND recipientemail = 'vinayknetha@gmail.com'
  ORDER BY createdat DESC
  LIMIT 20
`);
console.log('\nAll notifications:');
console.table(all.rows.map(r => ({
  id: r.notificationid.substring(0, 8),
  subject: (r.subject || '').substring(0, 55),
  status: r.status,
  sent: r.sentat,
  updated: r.updatedat,
})));

await pool.end();
