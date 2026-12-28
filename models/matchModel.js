import { pool, withTransaction } from '../dbpool.js';

const matchSelect = `
  SELECT m.id, m.source, m.studentId, m.companyId,
         s.firstName, s.lastName, s.studentNumber, s.cgpa, s.evaluationScore, s.cvFileName,
         s.interviewLanguage AS studentLanguage, su.email AS studentEmail,
         d.code AS departmentCode, d.name AS departmentName,
         c.name AS companyName, c.website, c.interviewLanguage AS companyLanguage, c.description AS companyDescription,
         EXISTS (SELECT 1 FROM company_departments cd
                 WHERE cd.companyId = c.id AND cd.departmentId = s.departmentId) AS isPreferredDepartment
  FROM matches m
  JOIN students s ON s.id = m.studentId
  JOIN users su ON su.id = s.userId
  JOIN departments d ON d.id = s.departmentId
  JOIN companies c ON c.id = m.companyId`;

export async function findAll() {
  const [rows] = await pool.query(`${matchSelect} ORDER BY c.name, s.evaluationScore DESC`);
  return rows;
}

export async function findByStudent(studentId) {
  const [rows] = await pool.query(`${matchSelect} WHERE m.studentId = ? ORDER BY c.name`, [studentId]);
  return rows;
}

export async function findByCompany(companyId) {
  const [rows] = await pool.query(`${matchSelect} WHERE m.companyId = ? ORDER BY s.evaluationScore DESC`, [companyId]);
  return rows;
}

export async function exists(studentId, companyId) {
  const [rows] = await pool.query('SELECT id FROM matches WHERE studentId = ? AND companyId = ?', [studentId, companyId]);
  return rows.length > 0;
}

/** Replaces every match with the result of the algorithm and marks the matching as a draft. */
export async function replaceAll(matches) {
  await withTransaction(async (connection) => {
    await connection.query('DELETE FROM matches');
    for (const match of matches) {
      await connection.query('INSERT INTO matches (studentId, companyId, source) VALUES (?, ?, ?)',
        [match.studentId, match.companyId, 'auto']);
    }
    await connection.query(`UPDATE settings SET value = 'draft' WHERE name = 'matchingStatus'`);
  });
}

export async function addManual(studentId, companyId) {
  await pool.query('INSERT INTO matches (studentId, companyId, source) VALUES (?, ?, ?)', [studentId, companyId, 'manual']);
}

export async function remove(id) {
  await pool.query('DELETE FROM matches WHERE id = ?', [id]);
}
