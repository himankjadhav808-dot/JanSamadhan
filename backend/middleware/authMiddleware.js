const jwt = require('jsonwebtoken');
const { User } = require('../models');
const asyncHandler = require('../utils/asyncHandler');

// Optional auth — populates req.user when a valid Bearer token is present,
// but never rejects the request when absent/invalid. Use on public routes
// (feed, stats) so role-aware behavior (reporter anonymization) works for
// logged-in users while anonymous visitors still get through.
const optionalAuth = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return next();

  const token = authHeader.split(' ')[1];
  if (!token) return next();

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded._id);
    if (user) req.user = user;
  } catch {
    // Invalid/expired token on a public route — continue anonymously
  }
  next();
});

const protect = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401);
    throw new Error('Not authorized. Missing Bearer token');
  }

  const token = authHeader.split(' ')[1];

  if (!token) {
    res.status(401);
    throw new Error('Not authorized. Missing Bearer token');
  }

  const decoded = jwt.verify(token, process.env.JWT_SECRET);
  const user = await User.findById(decoded._id);

  if (!user) {
    res.status(401);
    throw new Error('Not authorized. User no longer exists');
  }

  req.user = user;
  next();
});

const authorizeRoles = (...roles) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized',
    });
  }

  if (!roles.includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      message: `Access denied. Required role: ${roles.join(' or ')}`,
    });
  }

  next();
};

module.exports = { protect, optionalAuth, authorizeRoles };
