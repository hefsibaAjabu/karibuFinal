module.exports = (...allowedRoles) => {
  const normalizedRoles = allowedRoles.flatMap((role) => (Array.isArray(role) ? role : [role]));

  return (req, res, next) => {
    if (!req.user || !normalizedRoles.includes(req.user.role)) {
      return res.status(403).json({ message: "Access denied" });
    }

    next();
  };
};
