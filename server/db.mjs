import pg from 'pg';
export const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:5,connectionTimeoutMillis:10000});
pool.on('error',()=>console.error('Database connection interrupted'));

export async function findAccount(userId) {
  const {rows}=await pool.query('SELECT * FROM upsight_accounts WHERE user_id=$1',[userId]);
  return rows[0];
}

export async function ensureAccount(userId) {
  await pool.query('INSERT INTO upsight_accounts (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING',[userId]);
  return findAccount(userId);
}
