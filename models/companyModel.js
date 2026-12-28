import { pool, withTransaction } from '../dbpool.js';
import * as userModel from './userModel.js';

const companySelect = `
  SELECT c.*, u.email, u.fullName AS representativeName,
         (SELECT COUNT(*) FROM matches m WHERE m.companyId = c.id) AS matchedCount
  FROM companies c
  JOIN users u ON u.id = c.userId`;

/** Adds company.sectors and company.departments (the preferences of the company). */
async function attachPreferences(companies) {
  if (companies.length === 0) return companies;
  const companyIds = companies.map((company) => company.id);

  const [sectorRows] = await pool.query(
    `SELECT cs.companyId, se.id, se.name FROM company_sectors cs
     JOIN sectors se ON se.id = cs.sectorId WHERE cs.companyId IN (?) ORDER BY se.name`, [companyIds]);
  const [departmentRows] = await pool.query(
    `SELECT cd.companyId, d.id, d.code, d.name FROM company_departments cd
     JOIN departments d ON d.id = cd.departmentId WHERE cd.companyId IN (?) ORDER BY d.code`, [companyIds]);

  for (const company of companies) {
    company.sectors = sectorRows.filter((row) => row.companyId === company.id);
    company.departments = departmentRows.filter((row) => row.companyId === company.id);
    company.sectorIds = company.sectors.map((sector) => sector.id);
    company.departmentIds = company.departments.map((department) => department.id);
    company.remainingQuota = company.quota - company.matchedCount;
  }
  return companies;
}

export async function findAll({ search = '' } = {}) {
  const where = search ? 'WHERE c.name LIKE ? OR u.fullName LIKE ? OR u.email LIKE ?' : '';
  const values = search ? [`%${search}%`, `%${search}%`, `%${search}%`] : [];
  const [rows] = await pool.query(`${companySelect} ${where} ORDER BY c.name`, values);
  return attachPreferences(rows);
}

export async function findById(id) {
  const [rows] = await pool.query(`${companySelect} WHERE c.id = ?`, [id]);
  return (await attachPreferences(rows))[0] ?? null;
}

export async function isNameTaken(name, exceptId = 0) {
  const [rows] = await pool.query('SELECT id FROM companies WHERE name = ? AND id <> ?', [name, exceptId]);
  return rows.length > 0;
}

/** Creates the login account of the representative and the company together. */
export async function create({ name, representativeName, email, passwordHash, website, description, interviewLanguage, quota }) {
  return withTransaction(async (connection) => {
    const userId = await userModel.create({ email, passwordHash, role: 'company', fullName: representativeName }, connection);
    const [result] = await connection.query(
      `INSERT INTO companies (userId, name, website, description, interviewLanguage, quota) VALUES (?, ?, ?, ?, ?, ?)`,
      [userId, name, website || null, description || null, interviewLanguage || 'Both', quota || 0]);
    return { userId, companyId: result.insertId };
  });
}

/** Company information: used by the administrator and by the company profile page. */
export async function updateInformation(company, { name, representativeName, email, website, description, interviewLanguage }) {
  await withTransaction(async (connection) => {
    await userModel.update(company.userId, { email, fullName: representativeName }, connection);
    await connection.query(
      'UPDATE companies SET name = ?, website = ?, description = ?, interviewLanguage = ? WHERE id = ?',
      [name, website || null, description || null, interviewLanguage, company.id]);
  });
}

/** Interview preferences: quota, minimum CGPA, preferred sectors and departments. */
export async function updatePreferences(id, { quota, minCgpa, sectorIds, departmentIds }) {
  if (minCgpa === "" || minCgpa == null) minCgpa = null;
  await withTransaction(async (connection) => {
    await connection.query('UPDATE companies SET quota = ?, minCgpa = ? WHERE id = ?', [quota, minCgpa, id]);
    await connection.query('DELETE FROM company_sectors WHERE companyId = ?', [id]);
    await connection.query('DELETE FROM company_departments WHERE companyId = ?', [id]);
    for (const sectorId of sectorIds) {
      await connection.query('INSERT INTO company_sectors (companyId, sectorId) VALUES (?, ?)', [id, sectorId]);
    }
    for (const departmentId of departmentIds) {
      await connection.query('INSERT INTO company_departments (companyId, departmentId) VALUES (?, ?)', [id, departmentId]);
    }
  });
}



export async function findByUserId(userId) {
  const [rows] = await pool.query('SELECT id FROM companies WHERE userId = ?', [userId]);
  return rows[0] ? findById(rows[0].id) : null;
}
