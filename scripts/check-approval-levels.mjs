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

// Check approval levels configuration
const levels = await pool.query(`
  SELECT al.levelorder, al.levelname, al.approverroleid, r.rolename, r.rolecode
  FROM approvallevels al
  LEFT JOIN roles r ON al.approverroleid = r.roleid
  ORDER BY al.levelorder
`);
console.log('Approval Levels Configuration:');
console.table(levels.rows);

// Check users with their roles
const users = await pool.query(`
  SELECT u.firstname, u.lastname, u.email, r.rolename, r.rolecode, u.hostelid, u.isactive
  FROM users u
  JOIN userroles ur ON u.userid = ur.userid
  JOIN roles r ON ur.roleid = r.roleid
  WHERE u.isactive = true
  ORDER BY r.rolename, u.lastname
`);
console.log('\nActive Users with Roles:');
console.table(users.rows.map(u => ({
  name: `${u.firstname || ''} ${u.lastname || ''}`.trim(),
  email: u.email,
  role: u.rolename,
  roleCode: u.rolecode,
  hostelId: u.hostelid,
})));

await pool.end();
