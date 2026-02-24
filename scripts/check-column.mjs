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
  // Check htmlbody column
  const col = await client.query(
    "SELECT column_name, data_type FROM information_schema.columns WHERE table_name='notifications' AND column_name='htmlbody'"
  );
  console.log('htmlbody column:', col.rows.length > 0 ? col.rows[0] : 'MISSING');

  // Try the exact EmailProcessor query to see if it errors
  const test = await client.query(`
    SELECT notificationid, recipientemail, subject, body, htmlbody
    FROM notifications
    WHERE channel = 'Email' AND status = 'Pending'
    LIMIT 1
  `);
  console.log('EmailProcessor query works:', test.rows.length, 'row(s) returned');
  if (test.rows.length > 0) {
    console.log('htmlbody value:', test.rows[0].htmlbody ? `${test.rows[0].htmlbody.length} chars` : 'null');
  }
} finally {
  client.release();
  pool.end();
}
