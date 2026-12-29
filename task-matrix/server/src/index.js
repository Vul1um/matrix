import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pool from './db.js';
import { ensureSingleAdmin } from './bootstrap.js';
import authRoutes from './routes/auth.js';
import taskRoutes from './routes/tasks.js';
import adminRoutes from './routes/admin.js';

if (!process.env.JWT_SECRET) {
  console.error('Задайте JWT_SECRET в файле .env');
  process.exit(1);
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.join(__dirname, '../public'); // сюда vite собирает клиент (build.outDir)

const app = express();
app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '100kb' }));

// --- API ---
app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/admin', adminRoutes);
app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api', (req, res) => res.status(404).json({ message: 'Маршрут не найден' }));

// --- Статика Vue + SPA-фолбэк для vue-router ---
app.use(express.static(clientDist));
app.get('*', (req, res) => res.sendFile(path.join(clientDist, 'index.html')));

app.use((err, req, res, next) => {
  console.error(err);
  if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'Такая запись уже существует' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Некорректный JSON в запросе' });
  res.status(500).json({ message: 'Внутренняя ошибка сервера' });
});

try {
  await pool.query('SELECT 1');
  console.log('MySQL: подключение установлено');
  await ensureSingleAdmin();
} catch (e) {
  console.error('Старт не удался (БД или bootstrap). Проверьте db.js и сервер MySQL.\n', e.message);
  process.exit(1);
}

// Хостинг подставляет IP/PORT (Alwaysdata, Render и др.); локально — PORT/0.0.0.0.
const port = Number(process.env.PORT || process.env.ALWAYSDATA_HTTPD_PORT) || 3000;
const host = process.env.IP || process.env.HOST || process.env.ALWAYSDATA_HTTPD_IP || '0.0.0.0';
app.listen(port, host, () => console.log(`Сервер запущен на ${host}:${port}`));