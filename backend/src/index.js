import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import mongoSanitize from 'express-mongo-sanitize';
import cookieParser from 'cookie-parser';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { connectDB } from './utils/db.js';
import { errorHandler } from './middleware/errorHandler.js';
import { verifyToken, requireRole } from './middleware/auth.js';
import { apiLimiter, loginLimiter } from './middleware/rateLimiters.js';
import authRoutes from './routes/auth.js';
import adminRoutes from './routes/admin.js';
import employeeRoutes from './routes/employees.js';
import shiftRoutes from './routes/shifts.js';
import attendanceRoutes from './routes/attendance.js';
import payrollRoutes from './routes/payroll.js';
import reportRoutes from './routes/reports.js';
import dashboardRoutes from './routes/dashboard.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Safety nets — a stray rejection must never take the whole server down silently
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Rejection:', reason);
});
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
  process.exit(1);
});

// Multer writes uploads here; crashes on boot if the folder is missing
const uploadsDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const app = express();
connectDB();

// 1. Security headers
app.use(helmet());

// 2. CORS — allow the deployed frontend plus localhost for local testing
const allowedOrigins = [
  process.env.FRONTEND_URL,
  'https://attendancepro-frontend.vercel.app',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
].filter(Boolean).map((origin) => origin.replace(/\/$/, ''));

app.use(cors({
  origin: (origin, callback) => {
    const normalizedOrigin = origin?.replace(/\/$/, '');
    if (!origin || allowedOrigins.includes(normalizedOrigin)) {
      callback(null, true);
    } else {
      callback(new Error('CORS policy: origin not allowed.'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// 3. Parse JSON with size limit
app.use(express.json({ limit: '10kb' }));

// 3b. Parse cookies (needed for refresh token)
app.use(cookieParser());

// 4. NoSQL injection prevention
app.use(mongoSanitize());

// 5. Health check (no auth, no rate limit)
app.get('/health', (req, res) => res.json({ status: 'ok' }));

// --- ROUTES ---
// Strict per-email+IP limiter on login only; other auth routes are cheap
app.use('/api/auth/login', loginLimiter);
app.use('/api/auth', authRoutes);

// apiLimiter sits AFTER verifyToken so it can key by userId instead of IP
// (an entire office behind one NAT would otherwise share a single bucket)

// Super admin only
app.use('/api/admin', verifyToken, apiLimiter, requireRole('super_admin'), adminRoutes);

// Company admin only
app.use('/api/employees', verifyToken, apiLimiter, requireRole('admin'), employeeRoutes);
app.use('/api/shifts', verifyToken, apiLimiter, requireRole('admin'), shiftRoutes);
app.use('/api/attendance', verifyToken, apiLimiter, requireRole('admin'), attendanceRoutes);
app.use('/api/payroll', verifyToken, apiLimiter, requireRole('admin'), payrollRoutes);
app.use('/api/reports', verifyToken, apiLimiter, requireRole('admin'), reportRoutes);
app.use('/api/dashboard', verifyToken, apiLimiter, requireRole('admin'), dashboardRoutes);

// 6. 404 for unknown routes (must be after all routes, before errorHandler)
app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.path} not found.` });
});

// 7. Global error handler (must be last)
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
