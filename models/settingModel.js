import { pool } from '../dbpool.js';

/** Returns the program settings as one object with ready-to-use values. */
export async function getAll() {
  const [rows] = await pool.query('SELECT name, value FROM settings');
  const values = {};
  for (const row of rows) {
    values[row.name] = row.value;
  }
  const deadline = new Date(values.applicationDeadline);

  return {
    applicationDeadline: values.applicationDeadline, // text for the date input
    deadline,                                        // same moment as a Date
    isDeadlinePassed: Date.now() > deadline.getTime(),
    matchingStatus: values.matchingStatus ?? 'none', // none, draft or final
    isMatchingFinal: values.matchingStatus === 'final',
    interviewsPerStudent: Number(values.interviewsPerStudent) || 1,
  };
}

export async function set(name, value, connection = pool) {
  await connection.query(
    'INSERT INTO settings (name, value) VALUES (?, ?) ON DUPLICATE KEY UPDATE value = VALUES(value)',
    [name, String(value)]);
}
