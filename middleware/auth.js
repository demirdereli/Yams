export const homePages = { admin: '/admin', student: '/student', company: '/company' };

/** Makes the logged-in user and the current address available in every view. */
export function exposeCurrentUser(req, res, next) {
  res.locals.currentUser = req.session.user ?? null;
  res.locals.originalPath = req.originalUrl.split('?')[0].replace(/\/$/, '') || '/';
  next();
}

// Every page in a role uses this check before the controller runs.
function checkRole(req, res, next, role) {
  const user = req.session.user;
  if (!user) {
    req.flash('warning', 'Please log in to continue.');
    return res.redirect('/login');
  }
  if (user.role !== role) {
    return res.status(403).render('error', {
      title: 'Access denied', message: 'You are not allowed to view this page.'
    });
  }
  next();
}

export function checkAdmin(req, res, next) {
  checkRole(req, res, next, 'admin');
}
export function checkStudent(req, res, next) {
  checkRole(req, res, next, 'student');
}
export function checkCompany(req, res, next) {
  checkRole(req, res, next, 'company');
}

export function requireGuest(req, res, next) {
  if (req.session.user) return res.redirect(homePages[req.session.user.role]);
  next();
}
