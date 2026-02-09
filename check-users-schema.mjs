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
  
  // Get users table columns
  const columns = await client.query(`
    SELECT column_name, data_type, is_nullable 
    FROM information_schema.columns 
    WHERE table_name = 'users'
    ORDER BY ordinal_position
  `);
  
  console.log('📋 users table columns:');
  console.table(columns.rows);
  
  // Get sample users
  const users = await client.query(`SELECT * FROM users LIMIT 3`);
  console.log('\n👥 Sample users:');
  console.table(users.rows);
  
} catch (error) {
  console.error('❌ Error:', error.message);
  throw error;
} finally {
  await client.end();
}
