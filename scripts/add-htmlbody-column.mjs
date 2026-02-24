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
  const check = await client.query(
    "SELECT 1 FROM information_schema.columns WHERE table_name='notifications' AND column_name='htmlbody'"
  );
  if (check.rows.length > 0) {
    console.log('htmlbody column already exists');
  } else {
    await client.query('ALTER TABLE notifications ADD COLUMN htmlbody TEXT');
    console.log('Added htmlbody column to notifications table');
  }
} finally {
  client.release();
  pool.end();
}
