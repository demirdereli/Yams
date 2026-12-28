export function isLanguageCompatible(studentLanguage, companyLanguage) {
  return studentLanguage === 'Both' || companyLanguage === 'Both' || studentLanguage === companyLanguage;
}

export function countSharedSectors(student, company) {
  return student.sectorIds.filter((sectorId) => company.sectorIds.includes(sectorId)).length;
}

/** A company without preferred departments accepts every department equally. */
export function isPreferredDepartment(student, company) {
  return company.departmentIds.length === 0 || company.departmentIds.includes(student.departmentId);
}

/** A student can enter the matching after the profile is filled and a score is given. */
export function isReadyForMatching(student) {
  return student.evaluationScore !== null && student.cgpa !== null
    && student.interviewLanguage !== null && student.sectorIds.length > 0;
}

/** The hard rules: sector, interview language and minimum CGPA. */
export function isEligible(student, company) {
  return countSharedSectors(student, company) > 0 && meetsRequirements(student, company);
}

function meetsRequirements(student, company) {
  return isLanguageCompatible(student.interviewLanguage, company.interviewLanguage)
    && (company.minCgpa === null || student.cgpa >= company.minCgpa);
}


function chooseCompany(student, companyIds, companies, preferredOnly) {
  let best = null;
  let bestCount = 0;
  for (const company of companies) {
    if (company.quota <= 0 || companyIds.includes(company.id)) continue;
    if (preferredOnly && !isPreferredDepartment(student, company)) continue;
    if (!meetsRequirements(student, company)) continue;

    const count = countSharedSectors(student, company);
    if (!count || count < bestCount) continue;
    if (count === bestCount) {
      if (company.quota < best.quota) continue;
      if (company.quota === best.quota && company.id >= best.id) continue;
    }
    best = company;
    bestCount = count;
  }
  return best;
}

export function runMatching(students, companies, interviewsPerStudent = 1) {
  const ranked = students.filter(isReadyForMatching);
  ranked.sort((a, b) => b.evaluationScore - a.evaluationScore
    || b.cgpa - a.cgpa || a.id - b.id);

  // Only the local copies lose quota during a run.
  const available = companies.map(company => ({ ...company }));
  const applications = ranked.map(student => ({ student, companyIds: [] }));
  const matches = [];

  // Finish all preferred-department rounds before filling the remaining places.
  for (const preferredOnly of [true, false]) {
    for (let round = 1; round <= interviewsPerStudent; round++) {
      for (const { student, companyIds } of applications) {
        if (companyIds.length >= round) continue;
        const company = chooseCompany(student, companyIds, available, preferredOnly);
        if (!company) continue;

        company.quota--;
        companyIds.push(company.id);
        matches.push({ studentId: student.id, companyId: company.id });
      }
    }
  }
  return matches;
}

export function getUnmatchedReason(student, companies) {
  if (student.cgpa === null || student.interviewLanguage === null || student.sectorIds.length === 0) {
    return 'Profile is not complete';
  }
  if (student.evaluationScore === null) return 'Not evaluated yet';
  if (!companies.some((company) => countSharedSectors(student, company) > 0)) return 'No company in the chosen sectors';
  if (!companies.some((company) => isEligible(student, company))) return 'Language or minimum CGPA does not fit';
  return 'No place assigned under the current quotas and department priorities';
}
