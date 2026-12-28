import bcrypt from 'bcrypt';
import { validateSettings, validateDepartment, validateSector, validateAdminCompany, getFormErrors } from '../validation.js';
import * as departmentModel from '../models/departmentModel.js';
import * as sectorModel from '../models/sectorModel.js';
import * as companyModel from '../models/companyModel.js';
import * as studentModel from '../models/studentModel.js';
import * as userModel from '../models/userModel.js';
import * as settingModel from '../models/settingModel.js';
import * as reportModel from '../models/reportModel.js';
import { deleteCvFile, sendCv } from '../services/cvService.js';
import { passwordHashRounds } from './authController.js';

const showNotFound = (res, what) => res.status(404)
  .render('error', { title: `${what} not found`, message: `This ${what.toLowerCase()} does not exist anymore.` });

/** MySQL refuses to delete a row that other rows still point to. */
const isStillInUse = (error) => error.code === 'ER_ROW_IS_REFERENCED_2';

// ---------- Dashboard, reports and settings ----------

export async function dashboard(req, res) {
  const report = await reportModel.getReport();
  const settings = await settingModel.getAll();
  res.render('admin/dashboard', { totals: report.totals, settings });
}

export async function reports(req, res) {
  res.render('admin/reports', { ...(await reportModel.getReport()), settings: await settingModel.getAll() });
}

export async function showSettings(req, res) {
  const settings = await settingModel.getAll();
  res.render('admin/settings', { values: settings, formErrors: {}, settings });
}

export async function updateSettings(req, res) {
  const formErrors = validateSettings(req);
  if (formErrors) {
    return res.status(400).render('admin/settings', { values: req.body, formErrors, settings: await settingModel.getAll() });
  }
  await settingModel.set('applicationDeadline', req.body.applicationDeadline);
  await settingModel.set('interviewsPerStudent', req.body.interviewsPerStudent);
  req.flash('success', 'Settings saved.');
  res.redirect('/admin/settings');
}

// ---------- Departments ----------

export async function listDepartments(req, res) {
  res.render('admin/departments', { departments: await departmentModel.findAll() });
}

export function newDepartment(req, res) {
  res.render('admin/departmentForm', { department: null, values: {}, formErrors: {} });
}

export async function createDepartment(req, res) {
  const formErrors = await validateDepartment(req);
  if (formErrors) return res.status(400).render('admin/departmentForm', { department: null, values: req.body, formErrors });

  await departmentModel.create(req.body);
  req.flash('success', `Department "${req.body.name}" added.`);
  res.redirect('/admin/departments');
}

export async function editDepartment(req, res) {
  const department = await departmentModel.findById(req.params.id);
  if (!department) return showNotFound(res, 'Department');
  res.render('admin/departmentForm', { department, values: department, formErrors: {} });
}

export async function updateDepartment(req, res) {
  const department = await departmentModel.findById(req.params.id);
  if (!department) return showNotFound(res, 'Department');

  const formErrors = await validateDepartment(req);
  if (formErrors) return res.status(400).render('admin/departmentForm', { department, values: req.body, formErrors });

  await departmentModel.update(department.id, req.body);
  req.flash('success', `Department "${req.body.name}" updated.`);
  res.redirect('/admin/departments');
}

export async function deleteDepartment(req, res) {
  try {
    await departmentModel.remove(req.params.id);
    req.flash('success', 'Department deleted.');
  } catch (error) {
    if (!isStillInUse(error)) throw error;
    req.flash('danger', 'This department cannot be deleted because students or companies still use it.');
  }
  res.redirect('/admin/departments');
}

// ---------- Sectors ----------

export async function listSectors(req, res) {
  res.render('admin/sectors', { sectors: await sectorModel.findAll() });
}

export function newSector(req, res) {
  res.render('admin/sectorForm', { sector: null, values: {}, formErrors: {} });
}

export async function createSector(req, res) {
  const formErrors = await validateSector(req);
  if (formErrors) return res.status(400).render('admin/sectorForm', { sector: null, values: req.body, formErrors });

  await sectorModel.create(req.body);
  req.flash('success', `Sector "${req.body.name}" added.`);
  res.redirect('/admin/sectors');
}

export async function editSector(req, res) {
  const sector = await sectorModel.findById(req.params.id);
  if (!sector) return showNotFound(res, 'Sector');
  res.render('admin/sectorForm', { sector, values: sector, formErrors: {} });
}

export async function updateSector(req, res) {
  const sector = await sectorModel.findById(req.params.id);
  if (!sector) return showNotFound(res, 'Sector');

  const formErrors = await validateSector(req);
  if (formErrors) return res.status(400).render('admin/sectorForm', { sector, values: req.body, formErrors });

  await sectorModel.update(sector.id, req.body);
  req.flash('success', `Sector "${req.body.name}" updated.`);
  res.redirect('/admin/sectors');
}

export async function deleteSector(req, res) {
  try {
    await sectorModel.remove(req.params.id);
    req.flash('success', 'Sector deleted.');
  } catch (error) {
    if (!isStillInUse(error)) throw error;
    req.flash('danger', 'This sector cannot be deleted because students or companies still use it.');
  }
  res.redirect('/admin/sectors');
}

// ---------- Companies ----------

/** Runs before the routes with :id, so validators and actions can use req.company. */
export async function loadCompany(req, res, next) {
  req.company = await companyModel.findById(req.params.id);
  if (!req.company) return showNotFound(res, 'Company');
  next();
}

async function renderCompanyForm(res, { company, values, formErrors }) {
  const sectors = await sectorModel.findAll();
  const departments = await departmentModel.findAll();
  res.status(formErrors ? 400 : 200)
    .render('admin/companyForm', { company, values, formErrors: formErrors ?? {}, sectors, departments });
}

export async function listCompanies(req, res) {
  const search = (req.query.search ?? '').toString().trim();
  res.render('admin/companies', { companies: await companyModel.findAll({ search }), search });
}

export async function newCompany(req, res) {
  await renderCompanyForm(res, { company: null, values: { interviewLanguage: 'Both', quota: 3 } });
}

export async function createCompany(req, res) {
  const formErrors = await validateAdminCompany(req);
  if (formErrors) return renderCompanyForm(res, { company: null, values: req.body, formErrors });

  const passwordHash = await bcrypt.hash(req.body.password, passwordHashRounds);
  const { companyId } = await companyModel.create({ ...req.body, passwordHash });
  await companyModel.updatePreferences(companyId, req.body);

  req.flash('success', `Company "${req.body.name}" added.`);
  res.redirect('/admin/companies');
}

export async function editCompany(req, res) {
  await renderCompanyForm(res, { company: req.company, values: req.company });
}

export async function updateCompany(req, res) {
  const formErrors = await validateAdminCompany(req);
  if (formErrors) return renderCompanyForm(res, { company: req.company, values: req.body, formErrors });

  await companyModel.updateInformation(req.company, req.body);
  await companyModel.updatePreferences(req.company.id, req.body);
  if (req.body.password) {
    await userModel.updatePassword(req.company.userId, await bcrypt.hash(req.body.password, passwordHashRounds));
  }

  req.flash('success', `Company "${req.body.name}" updated.`);
  res.redirect('/admin/companies');
}

export async function deleteCompany(req, res) {
  await userModel.remove(req.company.userId); // the company and its matches are deleted with the account
  req.flash('success', `Company "${req.company.name}" deleted.`);
  res.redirect('/admin/companies');
}

// ---------- Students and evaluation ----------

export async function loadStudent(req, res, next) {
  req.student = await studentModel.findById(req.params.id);
  if (!req.student) return showNotFound(res, 'Student');
  next();
}

export async function listStudents(req, res) {
  const filters = {
    search: (req.query.search ?? '').toString().trim(),
    departmentId: (req.query.departmentId ?? '').toString(),
    evaluation: (req.query.evaluation ?? '').toString(),
  };
  const students = await studentModel.findAll(filters);
  const departments = await departmentModel.findAll();
  res.render('admin/students', { students, departments, filters });
}

export function showStudent(req, res) {
  res.render('admin/studentDetail', { student: req.student, values: req.student, formErrors: {} });
}

export async function evaluateStudent(req, res) {
  const formErrors = getFormErrors(req);
  if (formErrors) {
    return res.status(400).render('admin/studentDetail', { student: req.student, values: req.body, formErrors });
  }
  await studentModel.setEvaluation(req.student.id, req.body);
  req.flash('success', `Score ${req.body.evaluationScore} saved for ${req.student.firstName} ${req.student.lastName}.`);
  res.redirect('/admin/students');
}

export function downloadStudentCv(req, res) {
  if (!req.student.cvFileName) return showNotFound(res, 'CV');
  sendCv(res, req.student);
}

export async function deleteStudent(req, res) {
  await userModel.remove(req.student.userId);
  deleteCvFile(req.student.cvFileName);
  req.flash('success', `Student ${req.student.firstName} ${req.student.lastName} deleted.`);
  res.redirect('/admin/students');
}
