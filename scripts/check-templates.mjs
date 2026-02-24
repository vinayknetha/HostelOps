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

const r = await pool.query(`
  SELECT templatecode, channel, templatename, subject, isactive
  FROM notificationtemplates
  WHERE templatecode LIKE 'APPROVAL_REQUIRED%'
  ORDER BY templatecode, channel
`);
console.log('APPROVAL_REQUIRED templates in DB:');
console.table(r.rows.map(t => ({
  code: t.templatecode,
  channel: t.channel,
  name: (t.templatename || '').substring(0, 50),
  subject: (t.subject || '').substring(0, 55),
  active: t.isactive,
})));

await pool.end();
