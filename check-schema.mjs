#!/usr/bin/env node

/**
 * Check Database Schema - Hostels Table
 */

import pg from 'pg';
const { Client } = pg;

const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
  console.error('❌ ERROR: DATABASE_URL environment variable is not set');
  process.exit(1);
}

const client = new Client({
  connectionString: DATABASE_URL,
  ssl: DATABASE_URL.includes('neon.tech') ? { rejectUnauthorized: false } : undefined
});

async function checkSchema() {
  try {
    await client.connect();
    console.log('✅ Connected to database\n');

    // Check what tables exist
    console.log('📊 Tables in database:');
    const tables = await client.query(`
      SELECT tablename 
      FROM pg_tables 
      WHERE schemaname = 'public' 
      ORDER BY tablename
    `);
    console.table(tables.rows);

    // Check hostels table structure
    console.log('\n📋 Hostels table columns:');
    const columns = await client.query(`
      SELECT 
        column_name, 
        data_type, 
        is_nullable,
        column_default
      FROM information_schema.columns
      WHERE table_name = 'hostels'
      ORDER BY ordinal_position
    `);
    console.table(columns.rows);

    // Check sample data
    console.log('\n📦 Sample hostel data (first 3 rows):');
    const sample = await client.query(`SELECT * FROM hostels LIMIT 3`);
    console.log(JSON.stringify(sample.rows, null, 2));

  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.error(error.stack);
    process.exit(1);
  } finally {
    await client.end();
  }
}

checkSchema();
