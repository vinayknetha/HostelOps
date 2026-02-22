import pg from 'pg';
import fs from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Read DATABASE_URL from server .env without dotenv dependency
const envPath = path.resolve(__dirname, '../hostel-management-system/hostel-management-system/server/.env');
const envContent = fs.readFileSync(envPath, 'utf8');
for (const line of envContent.split('\n')) {
  const idx = line.indexOf('=');
  if (idx > 0 && !line.trimStart().startsWith('#')) {
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim();
    process.env[key] = val;
  }
}

const connStr = process.env.DATABASE_URL || '';
const pool = new pg.Pool({
  connectionString: connStr,
  ...(connStr.includes('sslmode=require') ? { ssl: { rejectUnauthorized: false } } : {}),
});

const sql = fs.readFileSync(new URL('./update-notification-templates.sql', import.meta.url), 'utf8');

const client = await pool.connect();
try {
  await client.query(sql);
  console.log('Templates updated successfully!\n');

  const res = await client.query(`
    SELECT templatecode, channel, templatename, subject,
           LEFT(body, 80) || '...' AS body_preview
    FROM notificationtemplates
    ORDER BY templatecode, channel
  `);
  console.table(res.rows);
} catch (err) {
  console.error('Error:', err.message);
} finally {
  client.release();
  pool.end();
}
