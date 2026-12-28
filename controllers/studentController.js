import { validateStudentProfile } from '../validation.js';
import * as studentModel from '../models/studentModel.js';
import * as departmentModel from '../models/departmentModel.js';
import * as sectorModel from '../models/sectorModel.js';
import * as matchModel from '../models/matchModel.js';
import * as settingModel from '../models/settingModel.js';
import { isPdfFile, deleteCvFile, sendCv } from '../services/cvService.js';

/** Loads the student of the logged-in user for every /student page. */
export async function loadOwnStudent(req, res, next) {
  req.student = await studentModel.findById(req.session.user.studentId);
  if (!req.student) return req.session.destroy(() => res.redirect('/login')); // account was deleted
  req.settings = await settingModel.getAll();
  next();
}

export async function dashboard(req, res) {
  const { student, settings } = req;
  const isProfileComplete = student.cgpa !== null && student.interviewLanguage !== null && student.sectors.length > 0;
  const matches = settings.isMatchingFinal ? await matchModel.findByStudent(student.id) : [];
  res.render('student/dashboard', { student, settings, isProfileComplete, matches });
}

async function renderProfile(req, res, { values, formErrors }) {
  const departments = await departmentModel.findAll();
  const sectors = await sectorModel.findAll();
  res.status(formErrors ? 400 : 200).render('student/profile', {
    student: req.student, settings: req.settings, departments, sectors, values, formErrors: formErrors ?? {},
  });
}

export async function showProfile(req, res) {
  await renderProfile(req, res, { values: req.student });
}

export async function updateProfile(req, res) {
  if (req.settings.isDeadlinePassed) {
    req.flash('danger', 'The application deadline has passed. Your profile can no longer be changed.');
    return res.redirect('/student/profile');
  }
  const formErrors = await validateStudentProfile(req);
  if (formErrors) return renderProfile(req, res, { values: req.body, formErrors });

  await studentModel.updateProfile(req.student.id, req.body);
  req.session.user.name = `${req.body.firstName} ${req.body.lastName}`;
  req.flash('success', 'Profile saved.');
  res.redirect('/student/profile');
}

export async function uploadOwnCv(req, res) {
  const uploadedFile = req.file;
  let problem = null;

  if (req.settings.isDeadlinePassed) problem = 'The application deadline has passed. The CV can no longer be changed.';
  else if (!problem && !uploadedFile) problem = 'Choose a PDF file first.';
  else if (!problem && !isPdfFile(uploadedFile.path)) problem = 'This file is not a real PDF document.';

  if (problem) {
    if (uploadedFile) deleteCvFile(uploadedFile.filename);
    req.flash('danger', problem);
    return res.redirect('/student/profile');
  }

  const isReplacing = req.student.cvFileName !== null;
  await studentModel.setCv(req.student.id, { fileName: uploadedFile.filename, originalName: uploadedFile.originalname.slice(0, 255) });
  deleteCvFile(req.student.cvFileName); // remove the old file
  req.flash('success', isReplacing ? 'Your CV was replaced.' : 'Your CV was uploaded.');
  res.redirect('/student/profile');
}

export function downloadOwnCv(req, res) {
  if (!req.student.cvFileName) return res.redirect('/student/profile');
  sendCv(res, req.student);
}

export async function results(req, res) {
  const matches = req.settings.isMatchingFinal ? await matchModel.findByStudent(req.student.id) : [];
  res.render('student/results', { settings: req.settings, matches });
}
