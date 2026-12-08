import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import pool from './config/db.js';
import { globalErrorHandler, notFoundHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import investorRoutes from './routes/investorRoutes.js';
import rentalRoutes from './routes/rentalRoutes.js';
import sessionRoutes from './routes/sessionRoutes.js';
import spotRoutes from './routes/spotRoutes.js';
import statsRoutes from './routes/statsRoutes.js';
import subscriptionRoutes from './routes/subscriptionRoutes.js';
import userRoutes from './routes/userRoutes.js';
import zoneRoutes from './routes/zoneRoutes.js';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Origin tidak diizinkan oleh kebijakan CORS'));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

app.use(express.json({ limit: '5mb' }));

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ success: true, message: 'Sungailiat BizMap API aktif & terhubung ke MySQL' });
  } catch (err) {
    res.status(500).json({ success: false, message: `Koneksi MySQL gagal: ${err.message}` });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/zones', zoneRoutes);
app.use('/api/spots', spotRoutes);
app.use('/api/investors', investorRoutes);
app.use('/api/rentals', rentalRoutes);
app.use('/api/users', userRoutes);
app.use('/api/sessions', sessionRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/subscriptions', subscriptionRoutes);

app.use('/api/*', notFoundHandler);
app.use(globalErrorHandler);

app.listen(PORT, () => {
  console.log(`Sungailiat BizMap Backend berjalan di http://localhost:${PORT}`);
});
