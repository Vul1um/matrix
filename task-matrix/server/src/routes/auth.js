import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import pool from '../db.js';
import { auth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { registerRules, loginRules } from '../validators.js';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Слишком много попыток. Попробуйте через 15 минут' },
});

const sign = (u) =>
  jwt.sign({ id: u.user_id, login: u.login, role: u.role_name },
    process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES || '7d' });

const publicUser = (u) => ({ user_id: u.user_id, login: u.login, role_name: u.role_name });

const pad = (n) => String(n).padStart(2, '0');
const iso = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// Стартовый набор для нового аккаунта: [название, важность, срочность, сдвиг даты|null, ежедневная]
// «Записаться к стоматологу» (+1 день) при первой загрузке автоматически
// перенесётся в «Сделать немедленно» — демонстрация автопереноса.
const STARTER_TASKS = [
  ['Подготовить отчёт для руководителя', 1, 1, 0, 0],
  ['Ответить на письмо клиента', 1, 1, 1, 0],
  ['Делать зарядку', 2, 1, 0, 1],
  ['Разобрать входящие письма', 2, 1, 0, 0],
  ['Забронировать переговорку для встречи', 2, 1, 2, 0],
  ['Пройти урок онлайн-курса по Vue', 1, 2, 14, 0],
  ['Записаться к стоматологу', 1, 2, 1, 0],
  ['Пересмотреть старые закладки в браузере', 2, 2, null, 0],
  ['Разобрать папку «Загрузки»', 2, 2, null, 0],
];

router.post('/register', authLimiter, registerRules, validate, async (req, res, next) => {
  try {
    const { login, password } = req.body;
    const [exists] = await pool.execute('SELECT user_id FROM users WHERE login = ?', [login]);
    if (exists.length) {
      return res.status(409).json({
        message: 'Этот логин уже занят',
        errors: [{ field: 'login', message: 'Этот логин уже занят' }],
      });
    }
    const hash = await bcrypt.hash(password, 10);
    const [result] = await pool.execute(
      'INSERT INTO users (login, password, role_id) VALUES (?, ?, 1)', [login, hash]);
    const [rows] = await pool.execute(
      `SELECT u.user_id, u.login, r.role_name FROM users u
       JOIN roles r ON r.role_id = u.role_id WHERE u.user_id = ?`, [result.insertId]);
    const user = rows[0];
    try {
      for (const [name, imp, urg, off, daily] of STARTER_TASKS) {
        await pool.execute(
          'INSERT INTO tasks (task_name, deadline, importance_id, urgency_id, is_daily, user_id) VALUES (?, ?, ?, ?, ?, ?)',
          [name, off === null ? null : iso(off), imp, urg, daily, user.user_id]);
      }
    } catch (seedErr) {
      console.error('Стартовые задачи не созданы:', seedErr.message);
    }
    res.status(201).json({ token: sign(user), user: publicUser(user) });
  } catch (e) { next(e); }
});

router.post('/login', authLimiter, loginRules, validate, async (req, res, next) => {
  try {
    const { login, password } = req.body;
    const [rows] = await pool.execute(
      `SELECT u.user_id, u.login, u.password, r.role_name FROM users u
       JOIN roles r ON r.role_id = u.role_id WHERE u.login = ?`, [login]);
    const user = rows[0];
    const ok = user ? await bcrypt.compare(password, user.password) : false;
    if (!ok) return res.status(401).json({ message: 'Неверный логин или пароль' });
    res.json({ token: sign(user), user: publicUser(user) });
  } catch (e) { next(e); }
});

router.get('/me', auth, async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      `SELECT u.user_id, u.login, r.role_name FROM users u
       JOIN roles r ON r.role_id = u.role_id WHERE u.user_id = ?`, [req.user.id]);
    if (!rows.length) return res.status(401).json({ message: 'Пользователь не найден' });
    res.json({ user: publicUser(rows[0]) });
  } catch (e) { next(e); }
});

export default router;