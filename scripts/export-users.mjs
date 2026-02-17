#!/usr/bin/env node
import pg from 'pg';
import fs from 'fs';
const { Pool } = pg;

const connStr = process.env.DATABASE_URL;
const useSSL = connStr && (connStr.includes('neon.tech') || connStr.includes('sslmode=require'));
const pool = new Pool({ connectionString: connStr, ssl: useSSL ? { rejectUnauthorized: false } : false });

async function exportUsers() {
  try {
    const result = await pool.query(`
      SELECT u.userid, u.email, u.firstname, u.lastname, u.phone, u.department, u.designation,
             u.employeeid, u.isactive, u.lastloginat, u.createdat,
             u.passwordhash,
             COALESCE(
               (SELECT string_agg(r.rolename || ' (' || r.rolecode || ')', ', ' ORDER BY r.rolename)
                FROM userroles ur JOIN roles r ON ur.roleid = r.roleid WHERE ur.userid = u.userid),
               'No Role'
             ) as roles,
             (SELECT h.hostelname FROM hostelwardens hw JOIN hostels h ON h.hostelid = hw.hostelid
              WHERE hw.userid = u.userid AND hw.isprimary = true LIMIT 1) as assigned_hostel
      FROM users u
      ORDER BY u.createdat ASC
    `);

    const users = result.rows;

    // Check known default passwords against hashes
    const bcrypt = await import('bcrypt').catch(() => null);

    // Known seed passwords from the codebase
    const knownPasswords = [
      'SuperAdmin@123',
      'Admin@123',
      'Warden@123',
      'Caretaker@123',
      'Staff@123',
      'Guest@123',
      'Password@123',
      'Welcome@123',
      'Hostel@123',
      'Test@123',
      'User@123',
    ];

    // Try to match passwords
    for (const user of users) {
      const hash = user.passwordhash || '';
      if (hash === '$2a$11$placeholder' || hash.length < 30) {
        // Placeholder hash from seed — user cannot login, needs password reset
        user.defaultPassword = '(needs reset)';
      } else if (hash === '' || hash === 'dev-mode-no-password') {
        user.defaultPassword = '(any password — dev mode)';
      } else if (bcrypt && hash.startsWith('$2') && hash.length === 60) {
        user.defaultPassword = '(custom)';
        for (const pwd of knownPasswords) {
          try {
            const match = await bcrypt.compare(pwd, hash);
            if (match) {
              user.defaultPassword = pwd;
              break;
            }
          } catch { /* skip */ }
        }
      } else {
        user.defaultPassword = '(unknown format)';
      }
    }

    // Build CSV
    const headers = ['Email', 'Default Password', 'First Name', 'Last Name', 'Role(s)', 'Assigned Hostel', 'Phone', 'Department', 'Designation', 'Employee ID', 'Active', 'Last Login', 'Created At'];
    const rows = users.map(u => [
      u.email,
      u.defaultPassword,
      u.firstname || '',
      u.lastname || '',
      u.roles,
      u.assigned_hostel || 'Not Assigned',
      u.phone || '',
      u.department || '',
      u.designation || '',
      u.employeeid || '',
      u.isactive ? 'Yes' : 'No',
      u.lastloginat ? new Date(u.lastloginat).toLocaleString('en-IN') : 'Never',
      u.createdat ? new Date(u.createdat).toLocaleString('en-IN') : '',
    ]);

    // Escape CSV values
    const escapeCSV = (val) => {
      const str = String(val ?? '');
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return '"' + str.replace(/"/g, '""') + '"';
      }
      return str;
    };

    const csv = [headers.map(escapeCSV).join(','), ...rows.map(r => r.map(escapeCSV).join(','))].join('\n');

    const outPath = 'HostelOps-Users.csv';
    fs.writeFileSync(outPath, csv);
    console.log(`Exported ${users.length} users to ${outPath}`);

    // Also print summary
    console.log('\n=== USER SUMMARY ===');
    console.log(`Total: ${users.length}`);
    console.log(`Active: ${users.filter(u => u.isactive).length}`);
    console.log(`Inactive: ${users.filter(u => !u.isactive).length}`);
    console.log('\n=== CREDENTIALS ===');
    for (const u of users) {
      console.log(`  ${u.email.padEnd(40)} | Password: ${u.defaultPassword.padEnd(16)} | Role: ${u.roles}`);
    }

  } catch (err) {
    console.error('Error:', err.message);
  } finally {
    await pool.end();
  }
}

exportUsers();
