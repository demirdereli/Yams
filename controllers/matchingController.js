import { getFormErrors } from '../validation.js';
import * as companyModel from '../models/companyModel.js';
import * as studentModel from '../models/studentModel.js';
import * as matchModel from '../models/matchModel.js';
import * as settingModel from '../models/settingModel.js';
import {
  runMatching, getUnmatchedReason, countSharedSectors, isEligible,
} from '../services/matchingService.js';

// Count each student once, even if they have more than one interview.
function getMatchedStudentIds(matches) {
  const ids = [];
  for (const match of matches) {
    if (!ids.includes(match.studentId)) ids.push(match.studentId);
  }
  return ids;
}

/** Shows the suggested matches of every company and the students that have none. */
export async function showMatching(req, res) {
  const settings = await settingModel.getAll();
  const companies = await companyModel.findAll();
  const students = await studentModel.findAll();
  const matches = await matchModel.findAll();

  for (const company of companies) {
    company.matches = matches.filter((match) => match.companyId === company.id);
  }
  const matchedStudentIds = getMatchedStudentIds(matches);
  const unmatchedStudents = students
    .filter((student) => !matchedStudentIds.includes(student.id))
    .map((student) => ({ ...student, reason: getUnmatchedReason(student, companies) }));

  res.render('admin/matching', {
    settings, companies, students, unmatchedStudents,
    totalInterviews: matches.length,
    matchedStudentCount: matchedStudentIds.length,
    values: req.session.matchFormValues ?? {},
  });
  delete req.session.matchFormValues;
}

export async function runAutomaticMatching(req, res) {
  const settings = await settingModel.getAll();
  if (settings.isMatchingFinal) {
    req.flash('danger', 'The matching is finalized. Reopen it before running the algorithm again.');
    return res.redirect('/admin/matching');
  }

  const students = await studentModel.findAll();
  const companies = await companyModel.findAll();
  const matches = runMatching(students, companies, settings.interviewsPerStudent);
  await matchModel.replaceAll(matches);

  const matchedStudentCount = getMatchedStudentIds(matches).length;
  req.flash('success', `The algorithm suggested ${matches.length} interviews for ${matchedStudentCount} students. Review them and finalize.`);
  res.redirect('/admin/matching');
}

export async function addManualMatch(req, res) {
  req.session.matchFormValues = req.body; // keeps the selections if something is wrong
  const settings = await settingModel.getAll();
  const formErrors = getFormErrors(req);

  let problem = null;
  if (settings.isMatchingFinal) problem = 'The matching is finalized. Reopen it to make changes.';
  else if (formErrors) problem = Object.values(formErrors)[0];

  const student = problem ? null : await studentModel.findById(req.body.studentId);
  const company = problem ? null : await companyModel.findById(req.body.companyId);

  if (!problem) {
    if (!student || !company) problem = 'Choose a student and a company.';
    else if (await matchModel.exists(student.id, company.id)) problem = 'This student is already matched with this company.';
    else if ((await matchModel.findByStudent(student.id)).length >= settings.interviewsPerStudent) {
      problem = 'This student has reached the interview limit.';
    }
    else if (company.remainingQuota <= 0) problem = `${company.name} has no quota left.`;
    else if (countSharedSectors(student, company) === 0) problem = `${company.name} is not in one of the sectors this student selected.`;
  }
  if (problem) {
    req.flash('danger', problem);
    return res.redirect('/admin/matching');
  }

  await matchModel.addManual(student.id, company.id);
  if (settings.matchingStatus === 'none') await settingModel.set('matchingStatus', 'draft');
  delete req.session.matchFormValues;

  const studentName = `${student.firstName} ${student.lastName}`;
  if (isEligible(student, company)) req.flash('success', `${studentName} matched with ${company.name}.`);
  else req.flash('warning', `${studentName} matched with ${company.name}, but the interview language or minimum CGPA does not fit.`);
  res.redirect('/admin/matching');
}

export async function removeMatch(req, res) {
  const settings = await settingModel.getAll();
  if (settings.isMatchingFinal) {
    req.flash('danger', 'The matching is finalized. Reopen it to make changes.');
  } else {
    await matchModel.remove(req.params.id);
    req.flash('success', 'Match removed.');
  }
  res.redirect('/admin/matching');
}

export async function finalizeMatching(req, res) {
  const matches = await matchModel.findAll();
  if (matches.length === 0) {
    req.flash('danger', 'There are no matches to finalize. Run the algorithm first.');
  } else {
    const settings = await settingModel.getAll();
    const students = await studentModel.findAll();
    const companies = await companyModel.findAll();
    const counts = {};
    for (const match of matches) {
      const student = students.find(s => s.id === match.studentId);
      const company = companies.find(c => c.id === match.companyId);
      counts[match.studentId] = (counts[match.studentId] || 0) + 1;
      let problem;
      if (!student || !company) problem = 'A student or company is missing.';
      else if (company.remainingQuota < 0) problem = 'Company quota exceeded.';
      else if (counts[match.studentId] > settings.interviewsPerStudent) problem = 'Student interview limit exceeded.';
      else if (!countSharedSectors(student, company)) problem = 'No shared sector.';
      else if (match.source === 'auto' && !isEligible(student, company)) problem = 'Language or CGPA requirements changed.';
      if (problem) {
        req.flash('danger', match.studentNumber + ' / ' + match.companyName + ': ' + problem + ' Review the draft or run matching again.');
        return res.redirect('/admin/matching');
      }
    }
    await settingModel.set('matchingStatus', 'final');
    req.flash('success', 'Matching finalized. Students and companies can now see their results.');
  }
  res.redirect('/admin/matching');
}

export async function reopenMatching(req, res) {
  await settingModel.set('matchingStatus', 'draft');
  req.flash('warning', 'Matching reopened. Results are hidden from students and companies until you finalize again.');
  res.redirect('/admin/matching');
}
