import pg from 'pg';

const { Client } = pg;

const client = new Client({
  host: 'ep-odd-violet-ahabp88g.c-3.us-east-1.aws.neon.tech',
  database: 'neondb',
  user: 'neondb_owner',
  password: 'npg_IdQfl76jWMuT',
  ssl: { rejectUnauthorized: false }
});

async function main() {
  await client.connect();

  const tables = ['paymentlinks', 'notifications', 'notificationtemplates', 'bookingrooms', 'bookingguests'];

  for (const table of tables) {
    const result = await client.query(`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = 'public'
      AND table_name = '${table}'
      ORDER BY ordinal_position;
    `);

    console.log(`\n=== ${table.toUpperCase()} TABLE COLUMNS ===`);
    for (const row of result.rows) {
      console.log(`  ${row.column_name}`);
    }
  }

  await client.end();
}

main().catch(console.error);
