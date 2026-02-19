const { Client } = require('pg');

const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
  console.error('❌ DATABASE_URL environment variable is not set');
  process.exit(1);
}

const client = new Client({
  connectionString: DATABASE_URL,
  ssl: DATABASE_URL.includes('neon.tech') ? { rejectUnauthorized: false } : undefined
});

async function main() {
  try {
    console.log('Connecting to production database...');
    await client.connect();
    
    console.log('\n📋 Current caretaker assignments:');
    const result = await client.query(`
      SELECT 
        u.userid, u.firstname, u.lastname, u.email,
        COUNT(h.hostelid) as hostel_count,
        STRING_AGG(h.hostelname, ', ') as hostels
      FROM users u
      LEFT JOIN userroles ur ON u.userid = ur.userid
      LEFT JOIN roles r ON ur.roleid = r.roleid
      LEFT JOIN hostels h ON h.caretakerid = u.userid
      WHERE r.rolecode = 'CARETAKER'
      GROUP BY u.userid, u.firstname, u.lastname, u.email
      ORDER BY u.firstname;
    `);
    
    console.log('\n' + '='.repeat(80));
    result.rows.forEach(row => {
      console.log(`${row.firstname} ${row.lastname} (${row.email})`);
      console.log(`  → Assigned hostels: ${row.hostels || 'NONE'}`);
    });
    
    console.log('\n' + '='.repeat(80));
    console.log('\n📊 Hostels needing caretaker assignment:');
    const hostelResult = await client.query(`
      SELECT hostelid, hostelname, caretakerid FROM hostels 
      WHERE caretakerid IS NULL AND isactive = TRUE
      ORDER BY hostelname;
    `);
    
    if (hostelResult.rows.length === 0) {
      console.log('✅ All hostels already have caretakers assigned!');
    } else {
      console.log(`Found ${hostelResult.rows.length} hostels without caretakers:`);
      hostelResult.rows.forEach(h => {
        console.log(`  - ${h.hostelname}`);
      });
    }
    
    console.log('\n📈 Summary:');
    console.log(`  Caretakers with assignments: ${result.rows.filter(r => r.hostel_count > 0).length}`);
    console.log(`  Caretakers without assignments: ${result.rows.filter(r => r.hostel_count === 0).length}`);
    console.log(`  Hostels needing caretakers: ${hostelResult.rows.length}`);
    
  } catch (err) {
    console.error('Error:', err.message);
  } finally {
    await client.end();
  }
}

main();
