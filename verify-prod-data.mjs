import pg from 'pg';
const { Client } = pg;

const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
  console.error('❌ DATABASE_URL environment variable is not set');
  process.exit(1);
}

const client = new Client({ connectionString: DATABASE_URL });

try {
  await client.connect();
  console.log('✅ Connected to PRODUCTION database\n');
  
  // 1. Check campus distribution
  console.log('📊 CAMPUS DISTRIBUTION:');
  const campusStats = await client.query(`
    SELECT 
      CASE campus 
        WHEN 1 THEN 'Central'
        WHEN 2 THEN 'West'
        WHEN 3 THEN 'WestLadies'
        ELSE 'Unassigned'
      END as campus_name,
      COUNT(*) as hostel_count,
      STRING_AGG(hostelcode, ', ' ORDER BY hostelcode) as hostels
    FROM hostels
    GROUP BY campus
    ORDER BY campus
  `);
  console.table(campusStats.rows);
  
  // 2. Check staff assignments
  console.log('\n👥 STAFF ASSIGNMENTS:');
  const staffStats = await client.query(`
    SELECT 
      COUNT(*) as total_hostels,
      COUNT(wardenid) as with_warden,
      COUNT(caretakerid) as with_caretaker,
      COUNT(convener_id) as with_convener,
      COUNT(campus) as with_campus
    FROM hostels
  `);
  console.table(staffStats.rows);
  
  // 3. Check conveners per campus
  console.log('\n🎓 CONVENERS BY CAMPUS:');
  const conveners = await client.query(`
    SELECT 
      CASE h.campus 
        WHEN 1 THEN 'Central'
        WHEN 2 THEN 'West'
        WHEN 3 THEN 'WestLadies'
      END as campus_name,
      u.email,
      u.firstname || ' ' || COALESCE(u.lastname, '') as full_name,
      COUNT(h.hostelid) as hostel_count
    FROM hostels h
    JOIN users u ON h.convener_id = u.userid
    WHERE h.campus IS NOT NULL
    GROUP BY h.campus, u.userid, u.email, u.firstname, u.lastname
    ORDER BY h.campus
  `);
  console.table(conveners.rows);
  
  // 4. Spot check - get sample hostels with full details
  console.log('\n🏨 SAMPLE HOSTELS (Full Details):');
  const samples = await client.query(`
    SELECT 
      h.hostelcode,
      h.hostelname,
      CASE h.campus 
        WHEN 1 THEN 'Central'
        WHEN 2 THEN 'West'
        WHEN 3 THEN 'WestLadies'
      END as campus,
      w.firstname || ' ' || COALESCE(w.lastname, '') as warden_name,
      c.firstname || ' ' || COALESCE(c.lastname, '') as caretaker_name,
      conv.firstname || ' ' || COALESCE(conv.lastname, '') as convener_name
    FROM hostels h
    LEFT JOIN users w ON h.wardenid = w.userid
    LEFT JOIN users c ON h.caretakerid = c.userid
    LEFT JOIN users conv ON h.convener_id = conv.userid
    WHERE h.hostelcode IN ('A-HOSTEL', 'E-HOSTEL', 'LH', 'ATITHI', 'F-HOSTEL')
    ORDER BY h.hostelcode
  `);
  console.table(samples.rows);
  
  // 5. Check for issues
  console.log('\n⚠️  POTENTIAL ISSUES:');
  const issues = await client.query(`
    SELECT 
      hostelcode,
      hostelname,
      CASE 
        WHEN campus IS NULL THEN 'Missing campus'
        WHEN convener_id IS NULL THEN 'Missing convener'
        WHEN wardenid IS NULL THEN 'Missing warden'
        WHEN caretakerid IS NULL THEN 'Missing caretaker'
      END as issue_type
    FROM hostels
    WHERE campus IS NULL OR convener_id IS NULL OR wardenid IS NULL OR caretakerid IS NULL
    ORDER BY hostelcode
  `);
  
  if (issues.rowCount > 0) {
    console.table(issues.rows);
  } else {
    console.log('✅ No issues found - all hostels have complete data!');
  }
  
  // 6. Database column check
  console.log('\n🔍 DATABASE COLUMN VERIFICATION:');
  const colCheck = await client.query(`
    SELECT column_name, data_type 
    FROM information_schema.columns 
    WHERE table_name = 'hostels' 
    AND column_name IN ('wardenid', 'caretakerid', 'convener_id', 'campus')
    ORDER BY column_name
  `);
  console.table(colCheck.rows);
  
  console.log('\n✅ Production database verification complete!');
  
} catch (error) {
  console.error('\n❌ Error:', error.message);
  console.error(error.stack);
  process.exit(1);
} finally {
  await client.end();
}
