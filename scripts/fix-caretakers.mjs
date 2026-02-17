#!/usr/bin/env node
import pg from 'pg';
const { Pool } = pg;
const connStr = process.env.DATABASE_URL;
const useSSL = connStr && (connStr.includes('neon.tech') || connStr.includes('sslmode=require'));
const pool = new Pool({ connectionString: connStr, ssl: useSSL ? { rejectUnauthorized: false } : false });

// Caretaker data from the spreadsheet
// Note: "Central Campus Hostels" = A, B, C, D, E, F, G, PGI, PGII, RSH
// GHL was removed from system, so Sreelatha is assigned to F Hostel only
const CARETAKERS = [
  {
    currentEmail: 'ct_savitha@nitc.ac.in',
    newEmail: 'mbahostel@nitc.ac.in',
    firstName: 'Savitha',
    lastName: 'P K',
    phone: '9496891675',
    hostelCodes: ['MBA'],
  },
  {
    currentEmail: 'ct_sreelatha@nitc.ac.in',
    newEmail: 'fhostel@nitc.ac.in',  // GHL removed, use F Hostel email
    firstName: 'Sreelatha',
    lastName: 'K',
    phone: '9539479000',
    hostelCodes: ['F'],  // GHL removed from system
  },
  {
    currentEmail: 'ct_mujesh@nitc.ac.in',
    newEmail: 'caretakermhb21@nitc.ac.in',
    firstName: 'Mujesh',
    lastName: 'K M',
    phone: '8848036672',
    hostelCodes: ['MBH2'],
  },
  {
    currentEmail: 'ct_vijin@nitc.ac.in',
    newEmail: 'caretakermhb22@nitc.ac.in',
    firstName: 'Vijin',
    lastName: 'P',
    phone: '9645654992',
    hostelCodes: ['MBH2'],
  },
  {
    currentEmail: 'ct_rajasree@nitc.ac.in',
    newEmail: 'ladieshostel@nitc.ac.in',
    firstName: 'Rajasree',
    lastName: 'Kalathil Thodikayil',
    phone: '8589810218',
    hostelCodes: ['LH'],
  },
  {
    currentEmail: 'ct_jubin@nitc.ac.in',
    newEmail: 'mbhostel@nitc.ac.in',
    firstName: 'Jubin',
    lastName: 'M',
    phone: '8136910173',
    hostelCodes: ['MBH1'],
  },
  {
    currentEmail: 'ct_prahul@nitc.ac.in',
    newEmail: 'centralcampushostel@nitc.ac.in',
    firstName: 'Prahul',
    lastName: 'E',
    phone: '9400391189',
    hostelCodes: ['A', 'B', 'C', 'D', 'E', 'F', 'GH', 'PGI', 'PGII', 'RSH'],
  },
  {
    currentEmail: 'ct_sreejisha@nitc.ac.in',
    newEmail: 'megahostel.ladies@nitc.ac.in',
    firstName: 'Sreejisha',
    lastName: 'P T',
    phone: '8075102961',
    hostelCodes: ['MHL'],
  },
  {
    currentEmail: 'ct_sajin@nitc.ac.in',
    // Same email as Prahul — can't use duplicate for login, keep unique email
    newEmail: null,  // Will be handled specially
    firstName: 'Sajin',
    lastName: 'Padikkottil',
    phone: '8848465005',
    hostelCodes: ['A', 'B', 'C', 'D', 'E', 'F', 'GH', 'PGI', 'PGII', 'RSH'],
  },
];

// Build hostelcode -> hostelid map
const hostels = await pool.query('SELECT hostelid, hostelcode, hostelname FROM hostels');
const hostelMap = {};
for (const h of hostels.rows) {
  hostelMap[h.hostelcode] = { id: h.hostelid, name: h.hostelname };
}

console.log('=== CORRECTING CARETAKER DATA ===\n');

for (const ct of CARETAKERS) {
  // Find the user (try current email, then new email in case script partially ran before)
  let userResult = await pool.query(
    'SELECT userid, firstname, lastname, email, phone, hostelid FROM users WHERE email = $1',
    [ct.currentEmail]
  );
  if (userResult.rows.length === 0 && ct.newEmail) {
    userResult = await pool.query(
      'SELECT userid, firstname, lastname, email, phone, hostelid FROM users WHERE email = $1',
      [ct.newEmail]
    );
  }

  if (userResult.rows.length === 0) {
    console.log(`  SKIP: ${ct.firstName} ${ct.lastName} — user not found with email ${ct.currentEmail}`);
    continue;
  }

  const user = userResult.rows[0];
  console.log(`\n--- ${ct.firstName} ${ct.lastName} (${ct.currentEmail}) ---`);

  // 1. Update email (if new email provided and different)
  if (ct.newEmail && ct.newEmail !== ct.currentEmail) {
    // Check if new email is already taken
    const existing = await pool.query('SELECT userid FROM users WHERE email = $1 AND userid != $2', [ct.newEmail, user.userid]);
    if (existing.rows.length > 0) {
      console.log(`  EMAIL: SKIPPED — ${ct.newEmail} already in use by another user`);
    } else {
      await pool.query('UPDATE users SET email = $1 WHERE userid = $2', [ct.newEmail, user.userid]);
      console.log(`  EMAIL: ${ct.currentEmail} → ${ct.newEmail}`);
    }
  } else if (!ct.newEmail) {
    console.log(`  EMAIL: Kept ${ct.currentEmail} (shared email conflict with centralcampushostel@nitc.ac.in)`);
  }

  // 2. Update name if needed
  if (user.firstname !== ct.firstName || user.lastname !== ct.lastName) {
    await pool.query('UPDATE users SET firstname = $1, lastname = $2 WHERE userid = $3',
      [ct.firstName, ct.lastName, user.userid]);
    console.log(`  NAME: ${user.firstname} ${user.lastname} → ${ct.firstName} ${ct.lastName}`);
  }

  // 3. Update phone if needed
  if (user.phone !== ct.phone) {
    await pool.query('UPDATE users SET phone = $1 WHERE userid = $2', [ct.phone, user.userid]);
    console.log(`  PHONE: ${user.phone} → ${ct.phone}`);
  }

  // 4. Set hostelid to first assigned hostel
  const primaryHostelCode = ct.hostelCodes[0];
  const primaryHostel = hostelMap[primaryHostelCode];
  if (primaryHostel && user.hostelid !== primaryHostel.id) {
    await pool.query('UPDATE users SET hostelid = $1 WHERE userid = $2', [primaryHostel.id, user.userid]);
    console.log(`  HOSTELID: ${user.hostelid || 'NULL'} → ${primaryHostel.name} (${primaryHostelCode})`);
  }

  // 5. Create hostelwardens entries for all assigned hostels
  // First, remove any existing entries
  const deleted = await pool.query('DELETE FROM hostelwardens WHERE userid = $1 RETURNING hostelwardenid', [user.userid]);
  if (deleted.rowCount > 0) {
    console.log(`  HOSTELWARDENS: Removed ${deleted.rowCount} old entries`);
  }

  for (const code of ct.hostelCodes) {
    const hostel = hostelMap[code];
    if (!hostel) {
      console.log(`  HOSTELWARDENS: SKIP — hostel code ${code} not found`);
      continue;
    }
    const isPrimary = code === primaryHostelCode;
    await pool.query(
      `INSERT INTO hostelwardens (hostelwardenid, hostelid, userid, role, isprimary, createdat, updatedat)
       VALUES (gen_random_uuid(), $1, $2, 'Caretaker', $3, NOW(), NOW())`,
      [hostel.id, user.userid, isPrimary]
    );
  }
  console.log(`  HOSTELWARDENS: Created ${ct.hostelCodes.length} assignment(s): ${ct.hostelCodes.map(c => hostelMap[c]?.name || c).join(', ')}`);
}

// Verify
console.log('\n\n=== VERIFICATION ===\n');

const finalCaretakers = await pool.query(`
  SELECT u.userid, u.firstname, u.lastname, u.email, u.phone,
         h.hostelname as primary_hostel, h.hostelcode as primary_code
  FROM users u
  JOIN userroles ur ON u.userid = ur.userid
  JOIN roles r ON ur.roleid = r.roleid
  LEFT JOIN hostels h ON u.hostelid = h.hostelid
  WHERE r.rolecode = 'CARETAKER'
  ORDER BY u.firstname
`);

for (const c of finalCaretakers.rows) {
  // Get all hostelwardens assignments
  const assignments = await pool.query(`
    SELECT h.hostelname, h.hostelcode
    FROM hostelwardens hw
    JOIN hostels h ON hw.hostelid = h.hostelid
    WHERE hw.userid = $1
    ORDER BY h.hostelname
  `, [c.userid]);

  const hostelList = assignments.rows.map(a => `${a.hostelname} (${a.hostelcode})`).join(', ');
  console.log(`  ${c.firstname} ${c.lastname}`);
  console.log(`    Email: ${c.email}`);
  console.log(`    Phone: ${c.phone}`);
  console.log(`    Primary Hostel: ${c.primary_hostel || 'NONE'}`);
  console.log(`    All Assignments: ${hostelList || 'NONE'}`);
  console.log('');
}

await pool.end();
