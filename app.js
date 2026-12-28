import express from 'express';
import session from 'express-session';
import { flash } from './middleware/flash.js';
import 'dotenv/config';
import { exposeCurrentUser, requireGuest, checkAdmin, checkStudent, checkCompany } from './middleware/auth.js';
import { uploadCv, handleUploadError } from './middleware/upload.js';
import * as authController from './controllers/authController.js';
import * as adminController from './controllers/adminController.js';
import * as studentController from './controllers/studentController.js';
import * as companyController from './controllers/companyController.js';
import * as matchingController from './controllers/matchingController.js';
import {
  loginRules, studentRegisterRules, companyRegisterRules,
  departmentRules, sectorRules, companyCreateRules, companyUpdateRules,
  evaluationRules, settingsRules, manualMatchRules, studentProfileRules,
  companyProfileRules, companyPreferenceRules
} from './validation.js';

const app = express();

app.set('view engine', 'ejs');

// Helper for the views: shows a date like "14 Dec 2026, 08:30".
app.locals.formatDate = (date) => new Date(date).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

app.use(express.static('public'));
app.use('/vendor/bootstrap', express.static('node_modules/bootstrap/dist'));
app.use('/vendor/icons', express.static('node_modules/bootstrap-icons/font'));
app.use(express.urlencoded({ extended: true }));

app.use(session({
  secret: process.env.SESSION_SECRET || 'yams-local-demo-secret',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', maxAge: 2 * 60 * 60 * 1000 },
}));
app.use(flash);
app.use(exposeCurrentUser);

// Login and registration

app.get('/', authController.home);
app.get('/login', requireGuest, authController.showLogin);
app.post('/login', requireGuest, loginRules, authController.login);
app.post('/logout', authController.logout);

app.get('/register/student', requireGuest, authController.showStudentRegister);
app.post('/register/student', requireGuest, studentRegisterRules, authController.registerStudent);
app.get('/register/company', requireGuest, authController.showCompanyRegister);
app.post('/register/company', requireGuest, companyRegisterRules, authController.registerCompany);


// Admin pages
app.use('/admin', checkAdmin);

app.get('/admin', adminController.dashboard);
app.get('/admin/reports', adminController.reports);
app.get('/admin/settings', adminController.showSettings);
app.post('/admin/settings', settingsRules, adminController.updateSettings);

app.get('/admin/departments', adminController.listDepartments);
app.get('/admin/departments/add', adminController.newDepartment);
app.post('/admin/departments/add', departmentRules, adminController.createDepartment);
app.get('/admin/departments/edit/:id', adminController.editDepartment);
app.post('/admin/departments/edit/:id', departmentRules, adminController.updateDepartment);
app.post('/admin/departments/delete/:id', adminController.deleteDepartment);

app.get('/admin/sectors', adminController.listSectors);
app.get('/admin/sectors/add', adminController.newSector);
app.post('/admin/sectors/add', sectorRules, adminController.createSector);
app.get('/admin/sectors/edit/:id', adminController.editSector);
app.post('/admin/sectors/edit/:id', sectorRules, adminController.updateSector);
app.post('/admin/sectors/delete/:id', adminController.deleteSector);

app.get('/admin/companies', adminController.listCompanies);
app.get('/admin/companies/add', adminController.newCompany);
app.post('/admin/companies/add', companyCreateRules, adminController.createCompany);
app.get('/admin/companies/edit/:id', adminController.loadCompany, adminController.editCompany);
app.post('/admin/companies/edit/:id', adminController.loadCompany, companyUpdateRules, adminController.updateCompany);
app.post('/admin/companies/delete/:id', adminController.loadCompany, adminController.deleteCompany);

app.get('/admin/students', adminController.listStudents);
app.get('/admin/students/:id', adminController.loadStudent, adminController.showStudent);
app.get('/admin/students/:id/cv', adminController.loadStudent, adminController.downloadStudentCv);
app.post('/admin/students/:id/evaluation', adminController.loadStudent, evaluationRules, adminController.evaluateStudent);
app.post('/admin/students/delete/:id', adminController.loadStudent, adminController.deleteStudent);

app.get('/admin/matching', matchingController.showMatching);
app.post('/admin/matching/run', matchingController.runAutomaticMatching);
app.post('/admin/matching/add', manualMatchRules, matchingController.addManualMatch);
app.post('/admin/matching/finalize', matchingController.finalizeMatching);
app.post('/admin/matching/reopen', matchingController.reopenMatching);
app.post('/admin/matching/delete/:id', matchingController.removeMatch);


// Student pages
app.use('/student', checkStudent, studentController.loadOwnStudent);

app.get('/student', studentController.dashboard);
app.get('/student/profile', studentController.showProfile);
app.post('/student/profile', studentProfileRules, studentController.updateProfile);
app.post('/student/cv', uploadCv.single('cv'), studentController.uploadOwnCv, handleUploadError);
app.get('/student/cv', studentController.downloadOwnCv);
app.get('/student/results', studentController.results);


// Company pages
app.use('/company', checkCompany, companyController.loadOwnCompany);

app.get('/company', companyController.dashboard);
app.get('/company/profile', companyController.showProfile);
app.post('/company/profile', companyProfileRules, companyController.updateProfile);
app.get('/company/preferences', companyController.showPreferences);
app.post('/company/preferences', companyPreferenceRules, companyController.updatePreferences);
app.get('/company/students', companyController.assignedStudents);
app.get('/company/students/:studentId/cv', companyController.downloadStudentCv);

app.use((req, res) => {
  res.status(404).render('error', { title: 'Page not found', message: 'The page you are looking for does not exist.' });
});

// Express calls this when a route throws an error.
app.use((error, req, res, next) => {
  console.error(error);
  if (res.headersSent) return next(error);
  res.status(500).render('error', { title: 'Something went wrong', message: 'An unexpected error occurred. Please try again.' });
});

const port = Number(process.env.PORT || 3000);
app.listen(port, () => {
  console.log('YAMS is running at http://localhost:' + port);
});
