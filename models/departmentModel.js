import { pool } from '../dbpool.js';

export async function findAll() {
  const [rows] = await pool.query(
    `SELECT d.*, COUNT(s.id) AS studentCount
     FROM departments d
     LEFT JOIN students s ON s.departmentId = d.id
     GROUP BY d.id
     ORDER BY d.name`);
  return rows;
}

export async function findById(id) {
  const [rows] = await pool.query('SELECT * FROM departments WHERE id = ?', [id]);
  return rows[0] ?? null;
}

/** Used by the forms to check that a code or name is not taken by another department. */
export async function isTaken(field, value, exceptId = 0) {
  if (field === 'code') {
    const [rows] = await pool.query('SELECT id FROM departments WHERE code = ? AND id <> ?', [value, exceptId]);
    return rows.length > 0;
  }
  const [rows] = await pool.query('SELECT id FROM departments WHERE name = ? AND id <> ?', [value, exceptId]);
  return rows.length > 0;
}

export async function create({ code, name }) {
  await pool.query('INSERT INTO departments (code, name) VALUES (?, ?)', [code, name]);
}

export async function update(id, { code, name }) {
  await pool.query('UPDATE departments SET code = ?, name = ? WHERE id = ?', [code, name, id]);
}

export async function remove(id) {
  await pool.query('DELETE FROM departments WHERE id = ?', [id]);
}
