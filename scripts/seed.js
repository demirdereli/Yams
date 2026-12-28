// Run npm run db:reset only when you want to DELETE all data and reset the demo.
// Demo rows and CVs are provided with the project, so no random/PDF generator is needed.
import fs from 'fs';
import mysql from 'mysql2/promise';
import { databaseOptions } from '../dbpool.js';

async function resetDatabase() {
  const connection = await mysql.createConnection({
    ...databaseOptions,
    multipleStatements: true
  });
  try {
    const schema = fs.readFileSync('database/schema.sql', 'utf8');
    const data = fs.readFileSync('database/demo-data.sql', 'utf8');
    await connection.query(schema);
    await connection.query(data);

    // As before, allow applications for two weeks after a reset.
    const deadline = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    deadline.setMinutes(deadline.getMinutes() - deadline.getTimezoneOffset());
    await connection.query('UPDATE settings SET value = ? WHERE name = ?',
      [deadline.toISOString().slice(0, 16), 'applicationDeadline']);

    // Restore demo CVs even if one was replaced/deleted in an earlier demo.
    const demoFolder = 'database/demo-cvs';
    const cvFolder = 'uploads/cvs';
    if (!fs.existsSync(cvFolder)) fs.mkdirSync(cvFolder, { recursive: true });
    const files = fs.readdirSync(demoFolder);
    for (const file of files) {
      if (file.endsWith('.pdf')) fs.copyFileSync(demoFolder + '/' + file, cvFolder + '/' + file);
    }
    console.log('Demo database restored. Admin: admin@bilkent.edu.tr');
    console.log('Demo password: Yams2026!');
  } finally {
    await connection.end();
  }
}
resetDatabase().catch(error => {
  console.error('Database reset failed:', error.message);
  process.exitCode = 1;
});
