import path from 'path';
import fs from 'fs';
import { cvFolder } from '../middleware/upload.js';

// A PDF must start with %PDF-, not just have a .pdf extension.
export function isPdfFile(filePath) {
  const file = fs.readFileSync(filePath);
  return file.toString('latin1', 0, 5) === '%PDF-';
}

export function deleteCvFile(fileName) {
  if (!fileName) return;
  const filePath = path.join(cvFolder, fileName);
  if (fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
    } catch (error) {
      console.error('Could not delete CV:', error.message);
    }
  }
}

// CVs are not in public. The controller checks permissions first.
export function sendCv(res, student) {
  const downloadName = (`${student.studentNumber}_${student.firstName}_${student.lastName}_CV.pdf`).replaceAll(' ', '_');
  res.download(path.resolve(cvFolder, student.cvFileName), downloadName);
}
