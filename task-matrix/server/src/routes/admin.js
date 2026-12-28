import { Router } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import pool from '../db.js';
import { auth, adminOnly } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  isRealDate, taskRules, idRule,
  adminCreateUserRules, adminUpdateUserRules,
  bulkIdsRules, undoTokenRules, restoreTasksRules,
} from '../validators.js';

const router = Router();
router.use(auth, adminOnly);

// Корзина восстановления: удалённый пользователь (с хешем пароля и задачами)
// живёт только на сервере 60 секунд и никогда не покидает его.
const undoStore = new Map();
function stash(payload) {
  const token = crypto.randomUUID();
  undoStore.set(token, payload);
  setTimeout(() => undoStore.delete(token), 60_000);
  return token;
}

const USER_ROW = `
  SELECT u.user_id, u.login, r.role_name,
         DATE_FORMAT(u.created_at, '%Y-%m-%d') AS created_at,
         COUNT(t.task_id) AS tasks_total,
         CAST(COALESCE(SUM(t.is_daily = 1), 0) AS SIGNED) AS tasks_daily
  FROM users u
  JOIN roles r ON r.role_id = u.role_id
  LEFT JOIN tasks t ON t.user_id = u.user_id`;
const USER_GROUP = ' GROUP BY u.user_id, u.login, r.role_name, u.created_at';

const TASK_ROW = `
  SELECT t.task_id, t.task_name,
         DATE_FORMAT(t.deadline, '%Y-%m-%d') AS deadline,
         t.importance_id, t.urgency_id, t.is_daily,
         DATE_FORMAT(t.done_date, '%Y-%m-%d') AS done_date,
         (t.done_date = CURDATE()) AS done_today,
         t.user_id AS owner_id, u.login AS owner_login
  FROM tasks t JOIN users u ON u.user_id = t.user_id`;

const TASK_RAW = `
  SELECT task_id, task_name,
         DATE_FORMAT(deadline, '%Y-%m-%d') AS deadline,
         is_daily, DATE_FORMAT(done_date, '%Y-%m-%d') AS done_date,
         urgency_id, importance_id, user_id
  FROM tasks`;

const VISIBLE = '(done_date IS NULL OR done_date < CURDATE())';

async function userRow(id) {
  const [rows] = await pool.execute(`${USER_ROW} WHERE u.user_id = ?${USER_GROUP}`, [id]);
  return rows[0] || null;
}
async function taskRow(id) {
  const [rows] = await pool.execute(`${TASK_ROW} WHERE t.task_id = ?`, [id]);
  return rows[0] || null;
}
const pad = (n) => String(n).padStart(2, '0');
const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// ======================= ОБЗОР =======================
router.get('/stats', async (req, res, next) => {
  try {
    const [[u]] = await pool.query('SELECT COUNT(*) AS c FROM users');
    const [[t]] = await pool.query('SELECT COUNT(*) AS c FROM tasks');
    const [[d]] = await pool.query('SELECT COUNT(*) AS c FROM tasks WHERE is_daily = 1');
    const [[dd]] = await pool.query('SELECT COUNT(*) AS c FROM tasks WHERE is_daily = 1 AND done_date = CURDATE()');
    const [[ov]] = await pool.query(`SELECT COUNT(*) AS c FROM tasks WHERE urgency_id = 1 AND deadline < CURDATE() AND ${VISIBLE}`);
    const [[td]] = await pool.query(`SELECT COUNT(*) AS c FROM tasks WHERE urgency_id = 1 AND deadline = CURDATE() AND ${VISIBLE}`);
    const [quadrants] = await pool.query(
      `SELECT importance_id, urgency_id, COUNT(*) AS c FROM tasks WHERE ${VISIBLE}
       GROUP BY importance_id, urgency_id`);
    const [registrations] = await pool.query(
      `SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS d, COUNT(*) AS c FROM users
       WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 13 DAY) GROUP BY d ORDER BY d`);
    const [recent] = await pool.query(`${USER_ROW}${USER_GROUP} ORDER BY u.created_at DESC, u.user_id DESC LIMIT 5`);
    res.json({
      users: u.c, tasks: t.c, daily: d.c, dailyDone: dd.c,
      overdue: ov.c, today: td.c, quadrants, registrations, recent,
    });
  } catch (e) { next(e); }
});

// ======================= ПОЛЬЗОВАТЕЛИ =======================
router.get('/users', async (req, res, next) => {
  try {
    const [rows] = await pool.query(`${USER_ROW}${USER_GROUP} ORDER BY u.created_at DESC, u.user_id DESC`);
    res.json({ users: rows });
  } catch (e) { next(e); }
});

router.post('/users', adminCreateUserRules, validate, async (req, res, next) => {
  try {
    const { login, password } = req.body;
    const [dup] = await pool.execute('SELECT user_id FROM users WHERE login = ?', [login]);
    if (dup.length) {
      return res.status(409).json({
        message: 'Этот логин уже занят',
        errors: [{ field: 'login', message: 'Этот логин уже занят' }],
      });
    }
    const hash = await bcrypt.hash(password, 10);
    // Роль всегда 'user': админ в системе ровно один.
    const [result] = await pool.execute(
      'INSERT INTO users (login, password, role_id) VALUES (?, ?, 1)', [login, hash]);
    res.status(201).json({ user: await userRow(result.insertId) });
  } catch (e) { next(e); }
});

router.put('/users/:id', idRule, adminUpdateUserRules, validate, async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      `SELECT u.user_id, u.role_id FROM users u WHERE u.user_id = ?`, [req.params.id]);
    const target = rows[0];
    if (!target) return res.status(404).json({ message: 'Пользователь не найден' });
    if (target.role_id === 2 && target.user_id !== req.user.id) {
      return res.status(403).json({ message: 'Чужой аккаунт администратора менять нельзя' });
    }
    const { login, password } = req.body;
    const [dup] = await pool.execute(
      'SELECT user_id FROM users WHERE login = ? AND user_id <> ?', [login, target.user_id]);
    if (dup.length) {
      return res.status(409).json({
        message: 'Этот логин уже занят',
        errors: [{ field: 'login', message: 'Этот логин уже занят' }],
      });
    }
    if (password) {
      const hash = await bcrypt.hash(password, 10);
      await pool.execute('UPDATE users SET login = ?, password = ? WHERE user_id = ?',
        [login, hash, target.user_id]);
    } else {
      await pool.execute('UPDATE users SET login = ? WHERE user_id = ?', [login, target.user_id]);
    }
    res.json({ user: await userRow(target.user_id) });
  } catch (e) { next(e); }
});

router.delete('/users/:id', idRule, validate, async (req, res, next) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM users WHERE user_id = ?', [req.params.id]);
    const target = rows[0];
    if (!target) return res.status(404).json({ message: 'Пользователь не найден' });
    if (target.role_id === 2) {
      return res.status(400).json({ message: 'Администратора удалить нельзя — он в системе один' });
    }
    const [tasks] = await pool.execute(
      'SELECT task_id, task_name, deadline, is_daily, done_date, urgency_id, importance_id, user_id FROM tasks WHERE user_id = ?',
      [target.user_id]);
    const undoToken = stash({ user: target, tasks });
    await pool.execute('DELETE FROM users WHERE user_id = ?', [target.user_id]); // задачи — каскадом
    res.json({
      undoToken,
      user: { user_id: target.user_id, login: target.login },
      tasksCount: tasks.length,
    });
  } catch (e) { next(e); }
});

router.post('/users/restore', undoTokenRules, validate, async (req, res, next) => {
  const payload = undoStore.get(req.body.undoToken);
  if (!payload) return res.status(410).json({ message: 'Время восстановления истекло' });
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const { user, tasks } = payload;
    await conn.execute(
      'INSERT INTO users (user_id, login, password, role_id, created_at) VALUES (?, ?, ?, ?, ?)',
      [user.user_id, user.login, user.password, user.role_id, user.created_at]);
    for (const t of tasks) {
      await conn.execute(
        'INSERT INTO tasks (task_id, task_name, deadline, is_daily, done_date, urgency_id, importance_id, user_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [t.task_id, t.task_name, t.deadline, t.is_daily, t.done_date, t.urgency_id, t.importance_id, t.user_id]);
    }
    await conn.commit();
    undoStore.delete(req.body.undoToken);
    res.json({ user: await userRow(user.user_id) });
  } catch (e) {
    await conn.rollback();
    if (e.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Логин или id уже заняты — восстановление невозможно' });
    }
    next(e);
  } finally {
    conn.release();
  }
});

// ======================= ЗАДАЧИ =======================
router.get('/tasks', async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `${TASK_ROW} ORDER BY t.deadline IS NULL, t.deadline ASC, t.task_id DESC`);
    res.json({ tasks: rows });
  } catch (e) { next(e); }
});

router.put('/tasks/:id', idRule, taskRules, validate, async (req, res, next) => {
  try {
    const [rows] = await pool.execute('SELECT * FROM tasks WHERE task_id = ?', [req.params.id]);
    const existing = rows[0];
    if (!existing) return res.status(404).json({ message: 'Задача не найдена' });
    const importance_id = Number(req.body.importance_id);
    const urgency_id = Number(req.body.urgency_id);
    const is_daily = req.body.is_daily ? 1 : 0;
    let deadline = null;
    if (urgency_id === 1) deadline = req.body.deadline;
    else if (importance_id === 1 && req.body.deadline) deadline = req.body.deadline;
    // Выключили «ежедневную» — снимаем отметку выполнения, чтобы задача не пряталась.
    const done_date = is_daily ? existing.done_date : null;
    await pool.execute(
      'UPDATE tasks SET task_name = ?, deadline = ?, importance_id = ?, urgency_id = ?, is_daily = ?, done_date = ? WHERE task_id = ?',
      [req.body.task_name, deadline, importance_id, urgency_id, is_daily, done_date, req.params.id]);
    res.json({ task: await taskRow(req.params.id) });
  } catch (e) { next(e); }
});

// Одиночное удаление — тот же маршрут с массивом из одного id.
router.post('/tasks/bulk-delete', bulkIdsRules, validate, async (req, res, next) => {
  try {
    const ids = req.body.ids;
    const [rows] = await pool.query(`${TASK_RAW} WHERE task_id IN (?)`, [ids]);
    if (!rows.length) return res.status(404).json({ message: 'Задачи не найдены' });
    await pool.query('DELETE FROM tasks WHERE task_id IN (?)', [ids]);
    res.json({ deleted: rows }); // строки без секретов — клиент хранит их для undo
  } catch (e) { next(e); }
});

router.post('/tasks/restore', restoreTasksRules, validate, async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const rows = req.body.tasks;
    const ownerIds = [...new Set(rows.map((r) => r.user_id))];
    const [owners] = await conn.query('SELECT user_id FROM users WHERE user_id IN (?)', [ownerIds]);
    const alive = new Set(owners.map((o) => o.user_id));
    await conn.beginTransaction();
    let restored = 0;
    for (const r of rows) {
      if (!alive.has(r.user_id)) continue; // владелец удалён — задачу не возвращаем
      const is_daily = r.is_daily ? 1 : 0;
      const deadline = isRealDate(r.deadline) ? r.deadline
        : (r.urgency_id === 1 ? todayStr() : null);
      const done_date = is_daily && isRealDate(r.done_date) ? r.done_date : null;
      const [result] = await conn.execute(
        'INSERT IGNORE INTO tasks (task_id, task_name, deadline, is_daily, done_date, urgency_id, importance_id, user_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [r.task_id, r.task_name, deadline, is_daily, done_date, r.urgency_id, r.importance_id, r.user_id]);
      restored += result.affectedRows;
    }
    await conn.commit();
    res.json({ restored });
  } catch (e) {
    await conn.rollback();
    next(e);
  } finally {
    conn.release();
  }
});

export default router;