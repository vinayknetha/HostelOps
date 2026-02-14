import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { Pool } from 'pg';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MIGRATIONS_DIR = path.join(__dirname, 'migrations');
const MIGRATION_PATTERN = /^\d{3}_.*\.sql$/;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 5000,
});

async function ensureMigrationsTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id SERIAL PRIMARY KEY,
      version VARCHAR(255) NOT NULL UNIQUE,
      filename VARCHAR(255) NOT NULL,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      checksum VARCHAR(64)
    );
  `);
}

function discoverMigrations(): string[] {
  if (!fs.existsSync(MIGRATIONS_DIR)) return [];
  return fs.readdirSync(MIGRATIONS_DIR)
    .filter(f => MIGRATION_PATTERN.test(f))
    .sort();
}

function checksumFile(filePath: string): string {
  const content = fs.readFileSync(filePath, 'utf-8');
  return crypto.createHash('sha256').update(content).digest('hex');
}

async function getAppliedMigrations(): Promise<Map<string, { checksum: string | null; applied_at: Date }>> {
  const result = await pool.query('SELECT version, checksum, applied_at FROM schema_migrations ORDER BY version');
  const map = new Map<string, { checksum: string | null; applied_at: Date }>();
  for (const row of result.rows) {
    map.set(row.version, { checksum: row.checksum, applied_at: row.applied_at });
  }
  return map;
}

async function showStatus() {
  await ensureMigrationsTable();
  const applied = await getAppliedMigrations();
  const files = discoverMigrations();

  if (files.length === 0) {
    console.log('No migration files found.');
    return;
  }

  for (const file of files) {
    const version = file.replace(/\.sql$/, '');
    const entry = applied.get(version);
    if (entry) {
      const filePath = path.join(MIGRATIONS_DIR, file);
      const currentChecksum = checksumFile(filePath);
      const modified = entry.checksum && entry.checksum !== currentChecksum ? ' (MODIFIED!)' : '';
      console.log(`  [APPLIED]  ${file}  (${entry.applied_at.toISOString()})${modified}`);
    } else {
      console.log(`  [PENDING]  ${file}`);
    }
  }
}

async function runMigrations(dryRun: boolean) {
  await ensureMigrationsTable();
  const applied = await getAppliedMigrations();
  const files = discoverMigrations();

  // Warn about modified applied migrations
  for (const file of files) {
    const version = file.replace(/\.sql$/, '');
    const entry = applied.get(version);
    if (entry?.checksum) {
      const currentChecksum = checksumFile(path.join(MIGRATIONS_DIR, file));
      if (entry.checksum !== currentChecksum) {
        console.warn(`[migrate] WARNING: Applied migration ${file} has been modified since it was applied!`);
      }
    }
  }

  const pending = files.filter(f => !applied.has(f.replace(/\.sql$/, '')));

  if (pending.length === 0) {
    console.log('[migrate] No pending migrations.');
    return;
  }

  console.log(`[migrate] ${pending.length} pending migration(s)${dryRun ? ' (dry run)' : ''}:`);
  for (const file of pending) {
    console.log(`  - ${file}`);
  }

  if (dryRun) return;

  for (const file of pending) {
    const filePath = path.join(MIGRATIONS_DIR, file);
    const sql = fs.readFileSync(filePath, 'utf-8');
    const checksum = checksumFile(filePath);
    const version = file.replace(/\.sql$/, '');

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query(
        'INSERT INTO schema_migrations (version, filename, checksum) VALUES ($1, $2, $3)',
        [version, file, checksum]
      );
      await client.query('COMMIT');
      console.log(`[migrate] Applied: ${file}`);
    } catch (error) {
      await client.query('ROLLBACK');
      console.error(`[migrate] FAILED: ${file}`);
      console.error(error);
      process.exit(1);
    } finally {
      client.release();
    }
  }

  console.log('[migrate] All migrations applied successfully.');
}

// CLI
const args = process.argv.slice(2);

if (args.includes('--status')) {
  showStatus().then(() => pool.end());
} else {
  const dryRun = args.includes('--dry-run');
  runMigrations(dryRun).then(() => pool.end());
}
