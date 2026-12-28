import bcrypt from 'bcrypt';
import { withTransaction } from '../dbpool.js';
import { homePages } from '../middleware/auth.js';
import { getFormErrors, validateStudentRegistration, validateCompanyRegistration } from '../validation.js';
import * as userModel from '../models/userModel.js';
import * as studentModel from '../models/studentModel.js';
import * as companyModel from '../models/companyModel.js';
import * as departmentModel from '../models/departmentModel.js';

const passwordHashRounds = 10;

/** Stores the logged-in user in the session. */
async function startSession(req, user) {
  const sessionUser = { id: user.id, email: user.email, role: user.role, name: user.fullName };

  if (user.role === 'student') {
    const student = await studentModel.findByUserId(user.id);
    sessionUser.studentId = student.id;
    sessionUser.name = `${student.firstName} ${student.lastName}`;
  }
  if (user.role === 'company') {
    const company = await companyModel.findByUserId(user.id);
    sessionUser.companyId = company.id;
    sessionUser.companyName = company.name;
  }

  req.session.user = sessionUser;
}

export function home(req, res) {
  res.redirect(req.session.user ? homePages[req.session.user.role] : '/login');
}

export function showLogin(req, res) {
  res.render('auth/login', { values: {}, formErrors: {} });
}

export async function login(req, res) {
  const values = { email: req.body.email };
  const formErrors = getFormErrors(req);
  if (formErrors) return res.status(400).render('auth/login', { values, formErrors });

  const user = await userModel.findByEmail(req.body.email);
  const isPasswordCorrect = user !== null && await bcrypt.compare(req.body.password, user.passwordHash);
  if (!isPasswordCorrect) {
    return res.status(401).render('auth/login', { values, formErrors: { password: 'Email or password is incorrect.' } });
  }

  await startSession(req, user);
  res.redirect(homePages[user.role]);
}

export function logout(req, res, next) {
  req.session.destroy((error) => {
    if (error) return next(error);
    res.clearCookie('connect.sid');
    res.redirect('/login');
  });
}

export async function showStudentRegister(req, res) {
  res.render('auth/registerStudent', { values: {}, formErrors: {}, departments: await departmentModel.findAll() });
}

export async function registerStudent(req, res) {
  const formErrors = await validateStudentRegistration(req);
  if (formErrors) {
    return res.status(400).render('auth/registerStudent',
      { values: req.body, formErrors, departments: await departmentModel.findAll() });
  }

  const passwordHash = await bcrypt.hash(req.body.password, passwordHashRounds);
  const userId = await withTransaction(async (connection) => {
    const newUserId = await userModel.create({ email: req.body.email, passwordHash, role: 'student' }, connection);
    await studentModel.create({ ...req.body, userId: newUserId }, connection);
    return newUserId;
  });

  await startSession(req, { id: userId, email: req.body.email, role: 'student' });
  req.flash('success', 'Welcome to YAMS! Complete your profile and upload your CV to apply.');
  res.redirect('/student/profile');
}

export function showCompanyRegister(req, res) {
  res.render('auth/registerCompany', { values: {}, formErrors: {} });
}

export async function registerCompany(req, res) {
  const formErrors = await validateCompanyRegistration(req);
  if (formErrors) return res.status(400).render('auth/registerCompany', { values: req.body, formErrors });

  const passwordHash = await bcrypt.hash(req.body.password, passwordHashRounds);
  const { userId } = await companyModel.create({ ...req.body, passwordHash });

  await startSession(req, { id: userId, email: req.body.email, role: 'company', fullName: req.body.representativeName });
  req.flash('success', 'Welcome to YAMS! Set your interview quota and preferences to join the matching.');
  res.redirect('/company/preferences');
}

export { passwordHashRounds };
