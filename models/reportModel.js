import { pool } from '../dbpool.js';

/** Collects every number shown on the reports page and on the admin dashboard. */
export async function getReport() {
  const [[totals]] = await pool.query(
    `SELECT (SELECT COUNT(*) FROM students) AS totalStudents,
            (SELECT COUNT(*) FROM students WHERE evaluationScore IS NOT NULL) AS evaluatedStudents,
            (SELECT COUNT(*) FROM students WHERE cvFileName IS NOT NULL) AS studentsWithCv,
            (SELECT COUNT(*) FROM companies) AS totalCompanies,
            (SELECT COALESCE(SUM(quota), 0) FROM companies) AS totalQuota,
            (SELECT COUNT(*) FROM matches) AS totalInterviews,
            (SELECT COUNT(DISTINCT studentId) FROM matches) AS matchedStudents`);
  totals.totalQuota = Number(totals.totalQuota);
  totals.unmatchedStudents = totals.totalStudents - totals.matchedStudents;
  totals.remainingQuota = totals.totalQuota - totals.totalInterviews;

  const [companies] = await pool.query(
    `SELECT c.name, c.quota, COUNT(m.id) AS matchedCount, c.quota - COUNT(m.id) AS remainingQuota
     FROM companies c
     LEFT JOIN matches m ON m.companyId = c.id
     GROUP BY c.id
     ORDER BY c.name`);

  const [departments] = await pool.query(
    `SELECT d.code, d.name,
            COUNT(DISTINCT s.id) AS studentCount,
            COUNT(DISTINCT m.studentId) AS matchedStudents,
            COUNT(m.id) AS interviewCount,
            (SELECT ROUND(AVG(evaluationScore), 1) FROM students WHERE departmentId = d.id) AS averageScore
     FROM departments d
     LEFT JOIN students s ON s.departmentId = d.id
     LEFT JOIN matches m ON m.studentId = s.id
     GROUP BY d.id
     ORDER BY d.code`);

  const [sectors] = await pool.query(
    `SELECT se.name,
            (SELECT COUNT(*) FROM student_sectors ss WHERE ss.sectorId = se.id) AS studentCount,
            (SELECT COUNT(*) FROM company_sectors cs WHERE cs.sectorId = se.id) AS companyCount,
            (SELECT COALESCE(SUM(c.quota), 0) FROM company_sectors cs
             JOIN companies c ON c.id = cs.companyId WHERE cs.sectorId = se.id) AS totalQuota
     FROM sectors se
     ORDER BY se.name`);

  return { totals, companies, departments, sectors };
}
