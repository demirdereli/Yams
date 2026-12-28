import { pool } from '../dbpool.js';

export async function findAll() {
  const [rows] = await pool.query(
    `SELECT se.*,
            (SELECT COUNT(*) FROM student_sectors ss WHERE ss.sectorId = se.id) AS studentCount,
            (SELECT COUNT(*) FROM company_sectors cs WHERE cs.sectorId = se.id) AS companyCount
     FROM sectors se
     ORDER BY se.name`);
  return rows;
}

export async function findById(id) {
  const [rows] = await pool.query('SELECT * FROM sectors WHERE id = ?', [id]);
  return rows[0] ?? null;
}

export async function isNameTaken(name, exceptId = 0) {
  const [rows] = await pool.query('SELECT id FROM sectors WHERE name = ? AND id <> ?', [name, exceptId]);
  return rows.length > 0;
}

export async function create({ name, description }) {
  await pool.query('INSERT INTO sectors (name, description) VALUES (?, ?)', [name, description || null]);
}

export async function update(id, { name, description }) {
  await pool.query('UPDATE sectors SET name = ?, description = ? WHERE id = ?', [name, description || null, id]);
}

export async function remove(id) {
  await pool.query('DELETE FROM sectors WHERE id = ?', [id]);
}
