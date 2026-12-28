import { pool } from '../dbpool.js';

export async function findByEmail(email) {
  const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
  return rows[0] ?? null;
}

export async function create({ email, passwordHash, role, fullName = null }, connection = pool) {
  const [result] = await connection.query(
    'INSERT INTO users (email, passwordHash, role, fullName) VALUES (?, ?, ?, ?)',
    [email, passwordHash, role, fullName]);
  return result.insertId;
}

export async function update(userId, { email, fullName }, connection = pool) {
  await connection.query('UPDATE users SET email = ?, fullName = ? WHERE id = ?', [email, fullName, userId]);
}

export async function updatePassword(userId, passwordHash, connection = pool) {
  await connection.query('UPDATE users SET passwordHash = ? WHERE id = ?', [passwordHash, userId]);
}

/** Deleting the account also deletes the student or company that belongs to it. */
export async function remove(userId) {
  await pool.query('DELETE FROM users WHERE id = ?', [userId]);
}
