// One-time messages that survive a redirect ("Department added", "Wrong password", ...).
export function flash(req, res, next) {
  res.locals.flashMessages = req.session.flashMessages ?? [];
  delete req.session.flashMessages;

  req.flash = (type, text) => {
    if (!req.session.flashMessages) req.session.flashMessages = [];
    req.session.flashMessages.push({ type, text });
  };
  next();
}
