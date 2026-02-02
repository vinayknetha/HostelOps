import { Pool, PoolClient } from 'pg';

let cachedTenantId: string | null = null;

/**
 * Returns the single tenant ID for this deployment.
 * Queries on first call, then returns cached value.
 * Acceptable for single-tenant Replit deployment (NITC only).
 */
export async function getTenantId(pool: Pool | PoolClient): Promise<string> {
  if (cachedTenantId) {
    return cachedTenantId;
  }

  const result = await pool.query('SELECT tenantid FROM tenants LIMIT 1');
  const tenantId = result.rows[0]?.tenantid;

  if (!tenantId) {
    throw new Error('No tenant found in database');
  }

  cachedTenantId = tenantId;
  return cachedTenantId;
}

/** Clear the cache (useful for testing). */
export function clearTenantCache(): void {
  cachedTenantId = null;
}
