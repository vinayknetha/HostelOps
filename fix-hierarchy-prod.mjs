#!/usr/bin/env node

/**
 * Fix Hierarchy Page Data - Production Database Update
 * 
 * This script updates the hostels table to add campus assignments and conveners.
 * 
 * Usage:
 *   node fix-hierarchy-prod.mjs
 * 
 * Requirements:
 *   - DATABASE_URL environment variable must be set
 *   - PostgreSQL database credentials for production
 */

import pg from 'pg';
const { Client } = pg;

const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
  console.error('❌ ERROR: DATABASE_URL environment variable is not set');
  console.error('Please set it in Replit Secrets or your environment');
  process.exit(1);
}

console.log('🔧 Starting Hierarchy Page Fix...\n');

const client = new Client({
  connectionString: DATABASE_URL,
  ssl: DATABASE_URL.includes('neon.tech') ? { rejectUnauthorized: false } : undefined
});

async function runFix() {
  try {
    await client.connect();
    console.log('✅ Connected to database\n');

    // Step 0: Add missing columns if they don't exist
    console.log('🔧 Adding missing columns to hostels table...');
    
    try {
      // Add campus column
      await client.query(`
        ALTER TABLE hostels 
        ADD COLUMN IF NOT EXISTS campus INTEGER
      `);
      console.log('✅ campus column added/verified');
      
      // Add convener_id column
      await client.query(`
        ALTER TABLE hostels 
        ADD COLUMN IF NOT EXISTS convener_id UUID
      `);
      console.log('✅ convener_id column added/verified');
      
      // Add foreign key constraint
      await client.query(`
        DO $$
        BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM information_schema.table_constraints 
            WHERE constraint_name = 'fk_hostels_convener'
          ) THEN
            ALTER TABLE hostels 
            ADD CONSTRAINT fk_hostels_convener 
            FOREIGN KEY (convener_id) REFERENCES users(id) ON DELETE SET NULL;
          END IF;
        END $$;
      `);
      console.log('✅ Foreign key constraint added/verified');
      
      // Create indexes
      await client.query(`
        CREATE INDEX IF NOT EXISTS idx_hostels_campus ON hostels(campus)
      `);
      await client.query(`
        CREATE INDEX IF NOT EXISTS idx_hostels_convener ON hostels(convener_id)
      `);
      console.log('✅ Indexes created/verified\n');
      
    } catch (error) {
      console.error('⚠️  Warning adding columns:', error.message);
      console.log('Continuing with data updates...\n');
    }

    // Step 1: Check current state
    console.log('📊 Current State:');
    
    // First check what columns exist
    const columnsCheck = await client.query(`
      SELECT column_name 
      FROM information_schema.columns
      WHERE table_name = 'hostels' 
        AND column_name IN ('campus', 'convener_id', 'warden_id', 'caretaker_id')
      ORDER BY column_name
    `);
    
    const existingColumns = columnsCheck.rows.map(r => r.column_name);
    console.log('Existing columns:', existingColumns);
    
    // Build dynamic query based on existing columns
    const selectColumns = ['COUNT(*) as total_hostels'];
    if (existingColumns.includes('campus')) {
      selectColumns.push('COUNT(CASE WHEN campus IS NOT NULL THEN 1 END) as with_campus');
    }
    if (existingColumns.includes('convener_id')) {
      selectColumns.push('COUNT(CASE WHEN convener_id IS NOT NULL THEN 1 END) as with_convener');
    }
    if (existingColumns.includes('warden_id')) {
      selectColumns.push('COUNT(CASE WHEN warden_id IS NOT NULL THEN 1 END) as with_warden');
    }
    if (existingColumns.includes('caretaker_id')) {
      selectColumns.push('COUNT(CASE WHEN caretaker_id IS NOT NULL THEN 1 END) as with_caretaker');
    }
    
    const currentState = await client.query(`
      SELECT ${selectColumns.join(', ')}
      FROM hostels
    `);
    console.table(currentState.rows[0]);

    // Step 2: View hostels without campus assignment
    console.log('\n🏨 Hostels Missing Campus Assignment:');
    const unassigned = await client.query(`
      SELECT id, code, name, campus FROM hostels 
      WHERE campus IS NULL 
      ORDER BY name
      LIMIT 20
    `);
    if (unassigned.rows.length > 0) {
      console.table(unassigned.rows);
    } else {
      console.log('None - all hostels have campus assignment');
    }

    // Step 3: Update Central Campus hostels
    console.log('\n🔄 Updating Central Campus hostels...');
    const centralUpdate = await client.query(`
      UPDATE hostels
      SET campus = 1
      WHERE (
        UPPER(code) IN ('AHOSTEL', 'BHOSTEL', 'CHOSTEL', 'DHOSTEL', 'EHOSTEL', 
                        'PGHOSTEL1', 'PGHOSTEL2', 'MBH1', 'MBH2', 'GHL', 'RSH',
                        'A', 'B', 'C', 'D', 'E')
        OR UPPER(name) LIKE '%A HOSTEL%'
        OR UPPER(name) LIKE '%B HOSTEL%'
        OR UPPER(name) LIKE '%C HOSTEL%'
        OR UPPER(name) LIKE '%D HOSTEL%'
        OR UPPER(name) LIKE '%E HOSTEL%'
        OR UPPER(name) LIKE '%PG HOSTEL%'
        OR UPPER(name) LIKE '%MBH%'
      )
      AND (campus IS NULL OR campus != 1)
      RETURNING id, code, name
    `);
    console.log(`✅ Updated ${centralUpdate.rowCount} Central Campus hostel(s)`);
    if (centralUpdate.rows.length > 0) {
      console.table(centralUpdate.rows);
    }

    // Step 4: Update West Campus (Boys) hostels
    console.log('\n🔄 Updating West Campus hostels...');
    const westUpdate = await client.query(`
      UPDATE hostels
      SET campus = 2
      WHERE (
        UPPER(code) IN ('GUESTHOUSE', 'ATITHI', 'GH', 'ATITHIGH')
        OR UPPER(name) LIKE '%GUEST HOUSE%'
        OR UPPER(name) LIKE '%ATITHI%'
      )
      AND (campus IS NULL OR campus != 2)
      RETURNING id, code, name
    `);
    console.log(`✅ Updated ${westUpdate.rowCount} West Campus hostel(s)`);
    if (westUpdate.rows.length > 0) {
      console.table(westUpdate.rows);
    }

    // Step 5: Update West Campus (Ladies) hostels
    console.log('\n🔄 Updating West Campus Ladies hostels...');
    const westLadiesUpdate = await client.query(`
      UPDATE hostels
      SET campus = 3
      WHERE (
        UPPER(code) IN ('LH', 'LADIESHOSTEL', 'MHL', 'WLH')
        OR UPPER(name) LIKE '%LADIES%'
        OR UPPER(name) LIKE '%GIRLS%'
      )
      AND (campus IS NULL OR campus != 3)
      RETURNING id, code, name
    `);
    console.log(`✅ Updated ${westLadiesUpdate.rowCount} West Campus Ladies hostel(s)`);
    if (westLadiesUpdate.rows.length > 0) {
      console.table(westLadiesUpdate.rows);
    }

    // Step 6: Find and set conveners
    console.log('\n👥 Looking for Conveners...');
    
    // Find potential conveners
    const conveners = await client.query(`
      SELECT id, email, full_name, designation
      FROM users
      WHERE 
        email ILIKE ANY(ARRAY['%basil%', '%suresh%nadupuri%', '%lintu%rajan%'])
        OR full_name ILIKE ANY(ARRAY['%basil%kuriachen%', '%suresh%nadupuri%', '%lintu%rajan%'])
      ORDER BY email
    `);
    
    console.log(`Found ${conveners.rows.length} potential convener(s):`);
    if (conveners.rows.length > 0) {
      console.table(conveners.rows);
    }

    // Update conveners for each campus
    for (const convener of conveners.rows) {
      let campus = null;
      let campusName = '';
      
      if (convener.email.toLowerCase().includes('basil')) {
        campus = 1;
        campusName = 'Central';
      } else if (convener.email.toLowerCase().includes('suresh')) {
        campus = 2;
        campusName = 'West';
      } else if (convener.email.toLowerCase().includes('lintu')) {
        campus = 3;
        campusName = 'WestLadies';
      }
      
      if (campus !== null) {
        console.log(`\n🔄 Setting ${convener.full_name} as convener for ${campusName} Campus...`);
        const convenerUpdate = await client.query(`
          UPDATE hostels
          SET convener_id = $1
          WHERE campus = $2 AND (convener_id IS NULL OR convener_id != $1)
          RETURNING id, code, name
        `, [convener.id, campus]);
        
        console.log(`✅ Updated ${convenerUpdate.rowCount} hostel(s)`);
      }
    }

    // Step 7: Final verification
    console.log('\n📊 Final State:');
    const finalSelectColumns = ['COUNT(*) as total_hostels'];
    if (existingColumns.includes('campus')) {
      finalSelectColumns.push('COUNT(CASE WHEN campus IS NOT NULL THEN 1 END) as with_campus');
    }
    if (existingColumns.includes('convener_id')) {
      finalSelectColumns.push('COUNT(CASE WHEN convener_id IS NOT NULL THEN 1 END) as with_convener');
    }
    if (existingColumns.includes('warden_id')) {
      finalSelectColumns.push('COUNT(CASE WHEN warden_id IS NOT NULL THEN 1 END) as with_warden');
    }
    if (existingColumns.includes('caretaker_id')) {
      finalSelectColumns.push('COUNT(CASE WHEN caretaker_id IS NOT NULL THEN 1 END) as with_caretaker');
    }
    SelectCols = ['COUNT(*) as hostel_count'];
    if (existingColumns.includes('convener_id')) {
      campusSelectCols.push('COUNT(DISTINCT convener_id) as convener_count');
    }
    if (existingColumns.includes('warden_id')) {
      campusSelectCols.push('COUNT(DISTINCT warden_id) as warden_count');
    }
    if (existingColumns.includes('caretaker_id')) {
      campusSelectCols.push('COUNT(DISTINCT caretaker_id) as caretaker_count');
    }
    
    const campusBreakdown = await client.query(`
      SELECT 
        CASE campus 
          WHEN 1 THEN 'Central'
          WHEN 2 THEN 'West'
          WHEN 3 THEN 'WestLadies'
          ELSE 'Unassigned'
        END as campus_name,
        ${campusSelectCols.join(', ')}
          WHEN 1 THEN 'Central'
          WHEN 2 THEN 'West'
          WHEN 3 THEN 'WestLadies'
          ELSE 'Unassigned'
        END as campus_name,
        COUNT(*) as hostel_count,
        COUNT(DISTINCT convener_id) as convener_count,
        COUNT(DISTINCT warden_id) as warden_count,
        COUNT(DISTINCT caretaker_id) as caretaker_count
      FROM hostels
      GROUP BY campus
      ORDER BY campus
    `);
    console.table(campusBreakdown.rows);

    console.log('\n✅ Hierarchy Page Fix Complete!');
    console.log('🔄 Please refresh the hierarchy page in your browser: https://nitchostel.in/hierarchy');

  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.error(error.stack);
    process.exit(1);
  } finally {
    await client.end();
  }
}

runFix();
