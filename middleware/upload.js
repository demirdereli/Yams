import path from 'path';
import multer from 'multer';

export const cvFolder = 'uploads/cvs/'; // not inside public, so nobody can open a CV directly

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, cvFolder);
  },
  filename: (req, file, cb) => {
    cb(null, `${Date.now()}-${req.student.studentNumber}.pdf`);
  },
});

// Runs before the file is saved: cb(null, true) accepts it, cb(error) rejects it.
const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  if (ext === '.pdf' && file.mimetype === 'application/pdf') {
    cb(null, true);
  } else {
    cb(new Error('Only PDF files are allowed.'));
  }
};

export const uploadCv = multer({
  storage,
  fileFilter,
  defParamCharset: 'utf8', // Turkish characters in file names
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
});

/** Shows upload problems on the profile page instead of the general error page. */
export function handleUploadError(err, req, res, next) {
  let message = err.message;
  if (err instanceof multer.MulterError) {
    message = err.code === 'LIMIT_FILE_SIZE' ? 'File too large (max 5 MB).' : `Upload error: ${err.code}`;
  } else if (message !== 'Only PDF files are allowed.') {
    return next(err); // not an upload problem
  }
  req.flash('danger', message);
  res.redirect('/student/profile');
}
