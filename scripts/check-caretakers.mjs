#!/usr/bin/env node
import pg from 'pg';
const { Pool } = pg;
const connStr = process.env.DATABASE_URL;
const useSSL = connStr && (connStr.includes('neon.tech') || connStr.includes('sslmode=require'));
const pool = new Pool({ connectionString: connStr, ssl: useSSL ? { rejectUnauthorized: false } : false });

// 1. All users with Caretaker role
const caretakers = await pool.query(`
  SELECT u.userid, u.firstname, u.lastname, u.email, u.phone, u.isactive,
         h.hostelname, h.hostelcode, h.hostelid,
         r.rolename, r.rolecode
  FROM users u
  JOIN userroles ur ON u.userid = ur.userid
  JOIN roles r ON ur.roleid = r.roleid
  LEFT JOIN hostels h ON u.hostelid = h.hostelid
  WHERE r.rolecode = 'CARETAKER'
  ORDER BY u.firstname
`);

console.log('=== CURRENT CARETAKERS IN DB ===');
for (const c of caretakers.rows) {
  console.log(`  ${c.firstname} ${c.lastname} | email: ${c.email} | phone: ${c.phone} | hostel: ${c.hostelname || 'NONE'} (${c.hostelcode || '-'}) | active: ${c.isactive}`);
}
console.log(`\nTotal: ${caretakers.rows.length} caretaker users\n`);

// 2. All hostels for reference
const hostels = await pool.query('SELECT hostelid, hostelname, hostelcode FROM hostels ORDER BY hostelname');
console.log('=== ALL HOSTELS ===');
for (const h of hostels.rows) {
  console.log(`  ${h.hostelid} | ${h.hostelname} (${h.hostelcode})`);
}

// 3. Check hostelwardens table for caretaker assignments
const assignments = await pool.query(`
  SELECT hw.hostelwardenid, hw.hostelid, hw.userid, hw.isprimary,
         u.firstname, u.lastname, u.email,
         h.hostelname, h.hostelcode,
         r.rolename
  FROM hostelwardens hw
  JOIN users u ON hw.userid = u.userid
  JOIN hostels h ON hw.hostelid = h.hostelid
  JOIN userroles ur ON u.userid = ur.userid
  JOIN roles r ON ur.roleid = r.roleid
  WHERE r.rolecode = 'CARETAKER'
  ORDER BY h.hostelname, u.firstname
`);

console.log('\n=== HOSTELWARDENS ASSIGNMENTS (Caretakers) ===');
for (const a of assignments.rows) {
  console.log(`  ${a.firstname} ${a.lastname} -> ${a.hostelname} (${a.hostelcode}) | isPrimary: ${a.isprimary}`);
}
console.log(`\nTotal assignments: ${assignments.rows.length}`);

// 4. Check the Caretaker role ID
const roleResult = await pool.query("SELECT roleid, rolecode, rolename FROM roles WHERE rolecode = 'CARETAKER'");
console.log('\n=== CARETAKER ROLE ===');
console.log(roleResult.rows[0]);

await pool.end();
