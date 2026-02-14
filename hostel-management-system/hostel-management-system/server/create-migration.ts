import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MIGRATIONS_DIR = path.join(__dirname, 'migrations');
const MIGRATION_PATTERN = /^(\d{3})_.*\.sql$/;

const description = process.argv[2];
if (!description) {
  console.error('Usage: npx tsx create-migration.ts <description>');
  console.error('Example: npx tsx create-migration.ts add_complaints_table');
  process.exit(1);
}

// Sanitize description: lowercase, underscores only
const sanitized = description.toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');

// Find the highest existing migration number
if (!fs.existsSync(MIGRATIONS_DIR)) {
  fs.mkdirSync(MIGRATIONS_DIR, { recursive: true });
}

const existing = fs.readdirSync(MIGRATIONS_DIR).filter(f => MIGRATION_PATTERN.test(f));
let nextNumber = 1;
if (existing.length > 0) {
  const numbers = existing.map(f => {
    const match = f.match(MIGRATION_PATTERN);
    return match ? parseInt(match[1], 10) : 0;
  });
  nextNumber = Math.max(...numbers) + 1;
}

const paddedNumber = String(nextNumber).padStart(3, '0');
const filename = `${paddedNumber}_${sanitized}.sql`;
const filePath = path.join(MIGRATIONS_DIR, filename);

const template = `-- Migration: ${paddedNumber}_${sanitized}
-- Created: ${new Date().toISOString().split('T')[0]}
-- Description: ${description}

`;

fs.writeFileSync(filePath, template);
console.log(`Created: migrations/${filename}`);
