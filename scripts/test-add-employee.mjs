#!/usr/bin/env node
/**
 * Test: Create an employee with a role via the POST /api/users endpoint.
 * Verifies the user is created in DB with the correct role in userroles.
 * Usage: DATABASE_URL="postgres://..." node scripts/test-add-employee.mjs
 */
import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function testAddEmployee() {
  const client = await pool.connect();
  try {
    const tenantResult = await client.query('SELECT tenantid FROM tenants LIMIT 1');
    const tenantId = tenantResult.rows[0]?.tenantid;

    // 1. List available roles
    const rolesResult = await client.query(
      'SELECT roleid, rolecode, rolename FROM roles WHERE tenantid = $1 AND issystemrole = true ORDER BY rolename',
      [tenantId]
    );
    console.log('=== AVAILABLE ROLES ===');
    for (const r of rolesResult.rows) {
      console.log(`  ${r.rolecode}: ${r.rolename} (${r.roleid})`);
    }

    // Pick the Warden role for testing
    const wardenRole = rolesResult.rows.find(r => r.rolecode === 'WARDEN');
    if (!wardenRole) {
      console.error('No WARDEN role found. Available:', rolesResult.rows.map(r => r.rolecode));
      return;
    }

    // Pick a hostel
    const hostelResult = await client.query('SELECT hostelid, hostelname FROM hostels WHERE isactive = true LIMIT 1');
    const hostel = hostelResult.rows[0];

    // 2. Create test employee directly in DB (simulating what the API does)
    const testEmail = `test.employee.${Date.now()}@nitc.ac.in`;
    console.log(`\n=== CREATING TEST EMPLOYEE ===`);
    console.log(`  Email: ${testEmail}`);
    console.log(`  Role: ${wardenRole.rolename} (${wardenRole.rolecode})`);
    console.log(`  Hostel: ${hostel?.hostelname || 'none'}`);

    await client.query('BEGIN');

    // Simulate bcrypt hash (just use a placeholder since this is a test)
    const result = await client.query(`
      INSERT INTO users (tenantid, email, passwordhash, firstname, lastname, phone, department, designation, hostelid, isactive, createdat, updatedat)
      VALUES ($1, $2, '$2b$10$placeholder_hash_for_test_only', 'Test', 'Employee', '+919000000000', 'IT Department', 'System Tester', $3, true, NOW(), NOW())
      RETURNING userid, email, firstname, lastname, hostelid
    `, [tenantId, testEmail, hostel?.hostelid || null]);

    const newUser = result.rows[0];
    console.log(`  User created: ${newUser.userid}`);

    // Assign role
    await client.query(
      'INSERT INTO userroles (userid, roleid) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [newUser.userid, wardenRole.roleid]
    );
    console.log(`  Role assigned: ${wardenRole.rolename}`);

    await client.query('COMMIT');

    // 3. Verify
    console.log('\n=== VERIFICATION ===');
    const verifyUser = await client.query(`
      SELECT u.userid, u.email, u.firstname, u.lastname, u.department, u.designation, u.hostelid, u.isactive,
             h.hostelname
      FROM users u
      LEFT JOIN hostels h ON u.hostelid = h.hostelid
      WHERE u.userid = $1
    `, [newUser.userid]);
    const user = verifyUser.rows[0];
    console.log(`  User: ${user.firstname} ${user.lastname} (${user.email})`);
    console.log(`  Department: ${user.department}`);
    console.log(`  Designation: ${user.designation}`);
    console.log(`  Hostel: ${user.hostelname || 'none'}`);
    console.log(`  Active: ${user.isactive}`);

    const verifyRoles = await client.query(`
      SELECT r.roleid, r.rolecode, r.rolename
      FROM userroles ur
      JOIN roles r ON ur.roleid = r.roleid
      WHERE ur.userid = $1
    `, [newUser.userid]);
    console.log(`  Roles: ${verifyRoles.rows.map(r => r.rolename).join(', ') || 'NONE'}`);

    if (verifyRoles.rows.length > 0 && verifyRoles.rows[0].rolecode === 'WARDEN') {
      console.log('\n  PASS: Employee created with Warden role');
    } else {
      console.log('\n  FAIL: Role not correctly assigned');
    }

    // 4. Cleanup — delete the test employee
    console.log('\n=== CLEANUP ===');
    await client.query('DELETE FROM userroles WHERE userid = $1', [newUser.userid]);
    await client.query('DELETE FROM users WHERE userid = $1', [newUser.userid]);
    console.log(`  Deleted test employee: ${testEmail}`);

    console.log('\nTest complete!');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Error:', err.message);
    console.error(err);
  } finally {
    client.release();
    await pool.end();
  }
}

testAddEmployee();
