import rateLimit from 'express-rate-limit';

// Rate limiting is a production concern — never throttle local development,
// where the dashboard fires many parallel requests on every reload.
const skipInDev = () => process.env.NODE_ENV !== 'production';

// General API limiter — 300 requests per 15 min per user.
// Mounted AFTER verifyToken so authenticated requests are keyed by userId
// (all users behind one office NAT/proxy would otherwise share one IP bucket).
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  skip: skipInDev,
  keyGenerator: (req) => req.user?.userId || req.ip,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please try again in 15 minutes.' },
});

// Login limiter — 10 attempts per 15 min per email+IP combo, so one attacker
// can't lock out an office and one office can't lock out an account.
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  skip: skipInDev,
  keyGenerator: (req) => {
    const email = req.body?.email?.toLowerCase().trim() || '';
    return `${email}_${req.ip}`;
  },
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Please try again in 15 minutes.' },
});

// File upload limiter — 20 imports per hour per user.
export const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 20,
  skip: skipInDev,
  keyGenerator: (req) => req.user?.userId || req.ip,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many file uploads. Please wait before importing again.' },
});
