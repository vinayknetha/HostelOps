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
  
  // Find Central Campus convener
  const convener = await client.query(`
    SELECT userid, email, firstname || ' ' || COALESCE(lastname, '') as full_name
    FROM users
    WHERE email = 'convener.central@nitc.ac.in'
  `);
  
  if (convener.rows.length === 0) {
    console.error('❌ Central Campus convener not found');
    process.exit(1);
  }
  
  console.log('👤 Central Campus Convener:', convener.rows[0].full_name);
  
  // Update F-HOSTEL
  const result = await client.query(`
    UPDATE hostels
    SET campus = 1, convener_id = $1
    WHERE hostelcode = 'F-HOSTEL'
    RETURNING hostelcode, hostelname, campus, convener_id
  `, [convener.rows[0].userid]);
  
  if (result.rowCount > 0) {
    console.log('\n✅ F-HOSTEL updated successfully:');
    console.table(result.rows);
  } else {
    console.log('⚠️  No rows updated - F-HOSTEL not found');
  }
  
  // Show final campus summary
  const summary = await client.query(`
    SELECT 
      CASE campus 
        WHEN 1 THEN 'Central'
        WHEN 2 THEN 'West'
        WHEN 3 THEN 'WestLadies'
        ELSE 'Unassigned'
      END as campus_name,
      COUNT(*) as hostel_count,
      COUNT(DISTINCT convener_id) as convener_count
    FROM hostels
    GROUP BY campus
    ORDER BY campus
  `);
  
  console.log('\n📊 Final Campus Summary:');
  console.table(summary.rows);
  
} catch (error) {
  console.error('❌ Error:', error.message);
  throw error;
} finally {
  await client.end();
}
