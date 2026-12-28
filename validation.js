// Same body() / validationResult() approach as Labs 10 and 11.
// Simple form rules go before the controller. Database checks use normal if/await.
import { body, validationResult } from 'express-validator';
import * as userModel from './models/userModel.js';
import * as studentModel from './models/studentModel.js';
import * as companyModel from './models/companyModel.js';
import * as departmentModel from './models/departmentModel.js';
import * as sectorModel from './models/sectorModel.js';

const emailRule = body('email').trim().toLowerCase().isEmail()
  .withMessage('Enter a valid email address.').isLength({ max: 150 })
  .withMessage('Email can be at most 150 characters.');
const passwordRule = body('password').isString().isLength({ min: 8, max: 72 })
  .withMessage('Password must be 8-72 characters.')
  .matches(/[A-Za-z]/).withMessage('Password must contain a letter.')
  .matches(/\d/).withMessage('Password must contain a number.');
const firstNameRule = body('firstName').trim().notEmpty().withMessage('Name is required.')
  .isLength({ max: 60 }).withMessage('Name can be at most 60 characters.');
const lastNameRule = body('lastName').trim().notEmpty().withMessage('Surname is required.')
  .isLength({ max: 60 }).withMessage('Surname can be at most 60 characters.');
const companyNameRule = body('name').trim().notEmpty().withMessage('Company name is required.')
  .isLength({ max: 120 }).withMessage('Company name can be at most 120 characters.');
const representativeRule = body('representativeName').trim().notEmpty().withMessage('Representative name is required.')
  .isLength({ max: 120 }).withMessage('Representative name can be at most 120 characters.');
const languageRule = body('interviewLanguage').isIn(['Turkish', 'English', 'Both'])
  .withMessage('Choose an interview language.');
const departmentIdRule = body('departmentId').isInt({ min: 1 })
  .withMessage('Choose a department.').toInt();

export const loginRules = [
  emailRule,
  body('password').isString().notEmpty().withMessage('Enter your password.')
];
export const studentRegisterRules = [
  body('studentNumber').trim().matches(/^\d{8}$/).withMessage('Student ID must be 8 digits.'),
  firstNameRule, lastNameRule, departmentIdRule, emailRule,
  body('email').matches(/@(ug\.)?bilkent\.edu\.tr$/).withMessage('Use your Bilkent email address (…@ug.bilkent.edu.tr).'),
  passwordRule
];
export const companyRegisterRules = [
  companyNameRule, representativeRule, emailRule, passwordRule
];
export const studentProfileRules = [
  firstNameRule, lastNameRule, departmentIdRule,
  body('cgpa').trim().notEmpty().withMessage('CGPA is required.')
    .isFloat({ min: 0, max: 4 }).withMessage('CGPA must be between 0.00 and 4.00.').toFloat(),
  languageRule
];
export const departmentRules = [
  body('code').trim().notEmpty().withMessage('Code is required.')
    .isLength({ max: 10 }).withMessage('Code can be at most 10 characters.')
    .toUpperCase().matches(/^[A-Z]+$/).withMessage('Code can only contain letters.'),
  body('name').trim().notEmpty().withMessage('Name is required.')
    .isLength({ max: 100 }).withMessage('Name can be at most 100 characters.')
];
export const sectorRules = [
  body('name').trim().notEmpty().withMessage('Name is required.')
    .isLength({ max: 100 }).withMessage('Name can be at most 100 characters.'),
  body('description').trim().isLength({ max: 255 }).withMessage('Description can be at most 255 characters.')
];
const companyInformationRules = [
  companyNameRule, representativeRule, emailRule,
  body('website').trim().optional({ values: 'falsy' })
    .isURL({ protocols: ['http', 'https'], require_protocol: true })
    .withMessage('Website must start with http:// or https://')
    .isLength({ max: 200 }).withMessage('Website can be at most 200 characters.'),
  body('description').trim().isLength({ max: 2000 }).withMessage('Description can be at most 2000 characters.'),
  languageRule
];
export const companyPreferenceRules = [
  body('quota').trim().isInt({ min: 0, max: 200 })
    .withMessage('Quota must be a whole number between 0 and 200.').toInt(),
  body('minCgpa').trim().optional({ values: 'falsy' })
    .isFloat({ min: 0, max: 4 }).withMessage('Minimum CGPA must be between 0.00 and 4.00.').toFloat()
];
export const companyProfileRules = companyInformationRules;
export const companyCreateRules = [
  ...companyInformationRules, ...companyPreferenceRules, passwordRule
];
export const companyUpdateRules = [
  ...companyInformationRules, ...companyPreferenceRules,
  body('password').optional({ values: 'falsy' }).isString()
    .isLength({ min: 8, max: 72 }).withMessage('Password must be 8-72 characters.')
    .matches(/[A-Za-z]/).withMessage('Password must contain a letter.')
    .matches(/\d/).withMessage('Password must contain a number.')
];
export const evaluationRules = [
  body('evaluationScore').trim().notEmpty().withMessage('Score is required.')
    .isFloat({ min: 0, max: 100 }).withMessage('Score must be between 0 and 100.').toFloat(),
  body('evaluationNote').trim().isLength({ max: 500 }).withMessage('Note can be at most 500 characters.')
];
export const settingsRules = [
  body('applicationDeadline').matches(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
    .withMessage('Choose a date and time.'),
  body('interviewsPerStudent').isInt({ min: 1, max: 5 })
    .withMessage('Interviews per student must be between 1 and 5.').toInt()
];
export const manualMatchRules = [
  body('studentId').isInt().withMessage('Choose a student.').toInt(),
  body('companyId').isInt().withMessage('Choose a company.').toInt()
];

// errors.mapped() is the same method used in Lab 10.
// EJS receives field names and messages, so a bad form stays filled in.
export function getFormErrors(req) {
  const result = validationResult(req);
  if (result.isEmpty()) return null;
  const mapped = result.mapped();
  const errors = {};
  for (const field in mapped) {
    errors[field] = mapped[field].msg;
  }
  return errors;
}

function finish(errors) {
  if (Object.keys(errors).length === 0) return null;
  return errors;
}

// Additional checks use normal if statements and SQL model functions.
async function checkEmail(req, errors, ownUserId) {
  if (!errors.email) {
    const user = await userModel.findByEmail(req.body.email);
    if (user && user.id !== ownUserId) errors.email = 'This email is already registered.';
  }
}

function checkPasswords(req, errors) {
  const password = req.body.password || '';
  const confirm = req.body.passwordConfirm || '';
  if (password !== confirm) errors.passwordConfirm = 'The two passwords are not the same.';
  // Bcrypt accepts at most 72 bytes, including non-ASCII characters.
  if (!errors.password && typeof password === 'string' && Buffer.byteLength(password) > 72) {
    errors.password = 'Password must be at most 72 bytes.';
  }
}

async function checkDepartmentId(req, errors) {
  if (!errors.departmentId) {
    const department = await departmentModel.findById(req.body.departmentId);
    if (!department) errors.departmentId = 'Choose a department.';
  }
}

// A form sends a single checkbox as text and several as an array.
// Always turn them into an array for the form and model.
function readIds(value) {
  if (value == null) return [];
  if (!Array.isArray(value)) value = [value];
  const ids = [];
  for (const item of value) {
    const id = Number(item);
    if (!ids.includes(id)) ids.push(id);
  }
  return ids;
}
function checkIds(ids, rows, min, max, label) {
  if (ids.length < min) return 'Choose at least ' + min + ' ' + label + '.';
  if (ids.length > max) return 'Choose at most ' + max + ' ' + label + 's.';
  const existingIds = rows.map(row => row.id);
  for (const id of ids) {
    if (!existingIds.includes(id)) return 'Unknown ' + label + ' selected.';
  }
  return null;
}

export async function validateStudentRegistration(req) {
  const errors = getFormErrors(req) || {};
  if (!errors.studentNumber && await studentModel.isStudentNumberTaken(req.body.studentNumber)) {
    errors.studentNumber = 'This student ID is already registered.';
  }
  await checkEmail(req, errors, 0);
  await checkDepartmentId(req, errors);
  checkPasswords(req, errors);
  return finish(errors);
}

export async function validateCompanyRegistration(req) {
  const errors = getFormErrors(req) || {};
  if (!errors.name && await companyModel.isNameTaken(req.body.name)) {
    errors.name = 'This company is already registered.';
  }
  await checkEmail(req, errors, 0);
  checkPasswords(req, errors);
  return finish(errors);
}

export async function validateStudentProfile(req) {
  const errors = getFormErrors(req) || {};
  await checkDepartmentId(req, errors);
  req.body.sectorIds = readIds(req.body.sectorIds);
  const sectors = await sectorModel.findAll();
  const error = checkIds(req.body.sectorIds, sectors, 1, 5, 'sector');
  if (error) errors.sectorIds = error;
  return finish(errors);
}

export async function validateDepartment(req) {
  const errors = getFormErrors(req) || {};
  const id = req.params.id || 0;
  if (!errors.code && await departmentModel.isTaken('code', req.body.code, id)) {
    errors.code = 'This code is already used.';
  }
  if (!errors.name && await departmentModel.isTaken('name', req.body.name, id)) {
    errors.name = 'This department already exists.';
  }
  return finish(errors);
}

export async function validateSector(req) {
  const errors = getFormErrors(req) || {};
  if (!errors.name && await sectorModel.isNameTaken(req.body.name, req.params.id || 0)) {
    errors.name = 'This sector already exists.';
  }
  return finish(errors);
}

async function checkCompanyInfo(req, errors) {
  let companyId = 0;
  let userId = 0;
  if (req.company) {
    companyId = req.company.id;
    userId = req.company.userId;
  }
  if (!errors.name && await companyModel.isNameTaken(req.body.name, companyId)) {
    errors.name = 'This company name is already used.';
  }
  await checkEmail(req, errors, userId);
}

async function checkCompanyPreferences(req, errors) {
  if (req.company && !errors.quota && req.body.quota < req.company.matchedCount) {
    errors.quota = 'Quota cannot be lower than the number of students already matched.';
  }
  req.body.sectorIds = readIds(req.body.sectorIds);
  req.body.departmentIds = readIds(req.body.departmentIds);
  const sectors = await sectorModel.findAll();
  const departments = await departmentModel.findAll();
  const sectorError = checkIds(req.body.sectorIds, sectors, 1, 20, 'sector');
  const departmentError = checkIds(req.body.departmentIds, departments, 0, 50, 'department');
  if (sectorError) errors.sectorIds = sectorError;
  if (departmentError) errors.departmentIds = departmentError;
}

export async function validateCompanyProfile(req) {
  const errors = getFormErrors(req) || {};
  await checkCompanyInfo(req, errors);
  return finish(errors);
}
export async function validateCompanyPreferences(req) {
  const errors = getFormErrors(req) || {};
  await checkCompanyPreferences(req, errors);
  return finish(errors);
}
// Admin's add/edit form contains both the information and the preferences.
export async function validateAdminCompany(req) {
  const errors = getFormErrors(req) || {};
  await checkCompanyInfo(req, errors);
  await checkCompanyPreferences(req, errors);
  checkPasswords(req, errors);
  return finish(errors);
}
export function validateSettings(req) {
  const errors = getFormErrors(req) || {};
  if (!errors.applicationDeadline && Number.isNaN(new Date(req.body.applicationDeadline).getTime())) {
    errors.applicationDeadline = 'Choose a valid date and time.';
  }
  return finish(errors);
}
