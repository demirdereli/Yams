import { validateCompanyProfile, validateCompanyPreferences } from '../validation.js';
import * as companyModel from '../models/companyModel.js';
import * as studentModel from '../models/studentModel.js';
import * as departmentModel from '../models/departmentModel.js';
import * as sectorModel from '../models/sectorModel.js';
import * as matchModel from '../models/matchModel.js';
import * as settingModel from '../models/settingModel.js';
import { sendCv } from '../services/cvService.js';

/** Loads the company of the logged-in representative for every /company page. */
export async function loadOwnCompany(req, res, next) {
  req.company = await companyModel.findById(req.session.user.companyId);
  if (!req.company) return req.session.destroy(() => res.redirect('/login')); // account was deleted
  req.settings = await settingModel.getAll();
  next();
}

export async function dashboard(req, res) {
  const matches = req.settings.isMatchingFinal ? await matchModel.findByCompany(req.company.id) : [];
  res.render('company/dashboard', { company: req.company, settings: req.settings, matches });
}

export function showProfile(req, res) {
  res.render('company/profile', { company: req.company, values: req.company, formErrors: {} });
}

export async function updateProfile(req, res) {
  const formErrors = await validateCompanyProfile(req);
  if (formErrors) return res.status(400).render('company/profile', { company: req.company, values: req.body, formErrors });

  await companyModel.updateInformation(req.company, req.body);
  req.session.user.name = req.body.representativeName;
  req.session.user.companyName = req.body.name;
  req.session.user.email = req.body.email;
  req.flash('success', 'Company profile saved.');
  res.redirect('/company/profile');
}

async function renderPreferences(req, res, { values, formErrors }) {
  const sectors = await sectorModel.findAll();
  const departments = await departmentModel.findAll();
  res.status(formErrors ? 400 : 200).render('company/preferences', {
    company: req.company, settings: req.settings, sectors, departments, values, formErrors: formErrors ?? {},
  });
}

export async function showPreferences(req, res) {
  await renderPreferences(req, res, { values: req.company });
}

export async function updatePreferences(req, res) {
  if (req.settings.isMatchingFinal) {
    req.flash('danger', 'The matching is finalized. Preferences can no longer be changed.');
    return res.redirect('/company/preferences');
  }
  const formErrors = await validateCompanyPreferences(req);
  if (formErrors) return renderPreferences(req, res, { values: req.body, formErrors });

  await companyModel.updatePreferences(req.company.id, { ...req.body, minCgpa: req.body.minCgpa === "" || req.body.minCgpa == null ? null : req.body.minCgpa });
  req.flash('success', 'Interview preferences saved.');
  res.redirect('/company/preferences');
}

export async function assignedStudents(req, res) {
  const matches = req.settings.isMatchingFinal ? await matchModel.findByCompany(req.company.id) : [];
  res.render('company/students', { company: req.company, settings: req.settings, matches });
}

/** A company can only download the CVs of students it is matched with. */
export async function downloadStudentCv(req, res) {
  const student = await studentModel.findById(req.params.studentId);
  const isAllowed = student !== null && req.settings.isMatchingFinal
    && await matchModel.exists(student.id, req.company.id);

  if (!isAllowed || !student.cvFileName) {
    return res.status(404).render('error', { title: 'CV not found', message: 'This CV is not available.' });
  }
  sendCv(res, student);
}
