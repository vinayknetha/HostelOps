#!/usr/bin/env node
import pg from 'pg';
import bcrypt from 'bcrypt';
const { Pool } = pg;

const connStr = process.env.DATABASE_URL;
const useSSL = connStr && (connStr.includes('neon.tech') || connStr.includes('sslmode=require'));
const pool = new Pool({ connectionString: connStr, ssl: useSSL ? { rejectUnauthorized: false } : false });

const newPassword = 'Welcome@123';
const hash = await bcrypt.hash(newPassword, 10);
console.log('Generated bcrypt hash for', newPassword);

const result = await pool.query(
  'UPDATE users SET passwordhash = $1 WHERE length(passwordhash) < 30 RETURNING email',
  [hash]
);

console.log(`\nReset ${result.rowCount} users to "${newPassword}":`);
for (const r of result.rows) {
  console.log(' ', r.email);
}

await pool.end();
