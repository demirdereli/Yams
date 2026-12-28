import { pool, withTransaction } from '../dbpool.js';

const studentSelect = `
  SELECT s.*, u.email, d.code AS departmentCode, d.name AS departmentName
  FROM students s
  JOIN users u ON u.id = s.userId
  JOIN departments d ON d.id = s.departmentId`;

/** Adds the chosen sectors to every student: student.sectors = [{ id, name }]. */
async function attachSectors(students) {
  if (students.length === 0) return students;
  const [rows] = await pool.query(
    `SELECT ss.studentId, se.id, se.name
     FROM student_sectors ss
     JOIN sectors se ON se.id = ss.sectorId
     WHERE ss.studentId IN (?)
     ORDER BY se.name`,
    [students.map((student) => student.id)]);

  for (const student of students) {
    student.sectors = rows.filter((row) => row.studentId === student.id).map(({ id, name }) => ({ id, name }));
    student.sectorIds = student.sectors.map((sector) => sector.id);
  }
  return students;
}

export async function findAll({ search = '', departmentId = '', evaluation = '' } = {}) {
  const conditions = [];
  const values = [];

  if (search) {
    conditions.push(`(CONCAT(s.firstName, ' ', s.lastName) LIKE ? OR s.studentNumber LIKE ? OR u.email LIKE ?)`);
    values.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }
  if (departmentId) {
    conditions.push('s.departmentId = ?');
    values.push(departmentId);
  }
  if (evaluation === 'done') conditions.push('s.evaluationScore IS NOT NULL');
  if (evaluation === 'waiting') conditions.push('s.evaluationScore IS NULL');

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.query(`${studentSelect} ${where} ORDER BY s.firstName, s.lastName`, values);
  return attachSectors(rows);
}

export async function findById(id) {
  const [rows] = await pool.query(`${studentSelect} WHERE s.id = ?`, [id]);
  return (await attachSectors(rows))[0] ?? null;
}

export async function isStudentNumberTaken(studentNumber) {
  const [rows] = await pool.query('SELECT id FROM students WHERE studentNumber = ?', [studentNumber]);
  return rows.length > 0;
}

export async function create({ userId, studentNumber, firstName, lastName, departmentId }, connection = pool) {
  const [result] = await connection.query(
    'INSERT INTO students (userId, studentNumber, firstName, lastName, departmentId) VALUES (?, ?, ?, ?, ?)',
    [userId, studentNumber, firstName, lastName, departmentId]);
  return result.insertId;
}

export async function updateProfile(id, { firstName, lastName, departmentId, cgpa, interviewLanguage, sectorIds }) {
  await withTransaction(async (connection) => {
    await connection.query(
      `UPDATE students SET firstName = ?, lastName = ?, departmentId = ?, cgpa = ?, interviewLanguage = ? WHERE id = ?`,
      [firstName, lastName, departmentId, cgpa, interviewLanguage, id]);
    await connection.query('DELETE FROM student_sectors WHERE studentId = ?', [id]);
    for (const sectorId of sectorIds) {
      await connection.query('INSERT INTO student_sectors (studentId, sectorId) VALUES (?, ?)', [id, sectorId]);
    }
  });
}

export async function setCv(id, { fileName, originalName }) {
  await pool.query('UPDATE students SET cvFileName = ?, cvOriginalName = ?, cvUploadedAt = UTC_TIMESTAMP() WHERE id = ?',
    [fileName, originalName, id]);
}

export async function setEvaluation(id, { evaluationScore, evaluationNote }) {
  await pool.query(
    'UPDATE students SET evaluationScore = ?, evaluationNote = ?, evaluatedAt = UTC_TIMESTAMP() WHERE id = ?',
    [evaluationScore, evaluationNote || null, id]);
}

export async function findByUserId(userId) {
  const [rows] = await pool.query('SELECT id FROM students WHERE userId = ?', [userId]);
  return rows[0] ? findById(rows[0].id) : null;
}
