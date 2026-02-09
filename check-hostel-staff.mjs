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
  console.log('✅ Connected to database\n');
  
  // Check if wardenid, caretakerid, convener_id columns have data
  const staffQuery = await client.query(`
    SELECT 
      hostelcode,
      hostelname,
      campus,wardenid,
      caretakerid,
      convener_id,
      CASE 
        WHEN wardenid IS NOT NULL THEN 'Yes'
        ELSE 'No'
      END as has_warden,
      CASE 
        WHEN caretakerid IS NOT NULL THEN 'Yes'
        ELSE 'No'
      END as has_caretaker,
      CASE 
        WHEN convener_id IS NOT NULL THEN 'Yes'
        ELSE 'No'
      END as has_convener
    FROM hostels
    ORDER BY campus, hostelname
  `);
  
  console.log('🏨 Hostel Staff Status:');
  console.table(staffQuery.rows);
  
  // Count summary
  const summary = await client.query(`
    SELECT 
      COUNT(*) as total_hostels,
      COUNT(wardenid) as with_warden,
      COUNT(caretakerid) as with_caretaker,
      COUNT(convener_id) as with_convener,
      COUNT(campus) as with_campus
    FROM hostels
  `);
  
  console.log('\n📊 Summary:');
  console.table(summary.rows);
  
} catch (error) {
  console.error('❌ Error:', error.message);
  throw error;
} finally {
  await client.end();
}
