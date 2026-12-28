import mysql from 'mysql2/promise';

// Same user and password as in docker-compose.yml
export const databaseOptions = {
  host: 'localhost',
  port: 3306,
  user: 'root',
  password: 'root',
  database: 'yams',
  allowPublicKeyRetrieval: true, // MySQL 8.4 login method; safe because the database is on this computer
  timezone: 'Z',        // MySQL in Docker works with UTC
  decimalNumbers: true, // DECIMAL columns come as numbers, not as text
};

export const pool = mysql.createPool({
  ...databaseOptions,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

/** Runs several queries as one unit: either all of them are saved or none of them. */
export async function withTransaction(work) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await work(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}
