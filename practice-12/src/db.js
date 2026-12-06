import pg from 'pg';

export function createPool(databaseUrl) {
  const pool = new pg.Pool({ connectionString: databaseUrl, max: 10 });
  pool.on('error', error => {
    console.error('pg pool error:', error.code ?? 'UNKNOWN');
  });
  return pool;
}

export async function pingPool(pool) {
  await pool.query('SELECT 1 AS ok');
}