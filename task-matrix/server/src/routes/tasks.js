import { Router } from 'express';
import pool from '../db.js';
import { auth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { taskRules, idRule } from '../validators.js';

const router = Router();
router.use(auth);

// DATE_FORMAT отдаёт deadline строкой 'ГГГГ-ММ-ДД' (или null у несрочных).
const SELECT_TASK = `
  SELECT t.task_id, t.task_name,
         DATE_FORMAT(t.deadline, '%Y-%m-%d') AS deadline,
         t.importance_id, t.urgency_id, t.is_daily,
         i.i_status, u.u_status
  FROM tasks t
  JOIN importance i ON i.importance_id = t.importance_id
  JOIN urgency u ON u.urgency_id = t.urgency_id`;

// Ежедневная задача, выполненная сегодня, скрыта до завтра.
const VISIBLE = '(t.done_date IS NULL OR t.done_date < CURDATE())';

async function findTask(id, userId) {
  const [rows] = await pool.execute(
    `${SELECT_TASK} WHERE t.task_id = ? AND t.user_id = ? AND ${VISIBLE}`, [id, userId]);
  return rows[0] || null;
}

// Нормализация тела запроса: у несрочных дедлайн NULL,
// плановая дата допустима только у важных несрочных (для автопереноса).
function normalizeTask(body) {
  const importance_id = Number(body.importance_id);
  const urgency_id = Number(body.urgency_id);
  let deadline = null;
  if (urgency_id === 1) deadline = body.deadline;
  else if (importance_id === 1 && body.deadline) deadline = body.deadline;
  return {
    task_name: body.task_name,
    deadline,
    importance_id,
    urgency_id,
    is_daily: body.is_daily ? 1 : 0,
  };
}

// Ежедневное обслуживание задач пользователя:
//  1) ежедневные, выполненные вчера, возвращаются с сегодняшним днём;
//  2) ежедневные невыполненные — дедлайн переносится на сегодня (без накопления);
//  3) важные несрочные за ≤1 день до плановой даты становятся срочными.
async function maintainTasks(userId) {
  await pool.execute(
    `UPDATE tasks
     SET done_date = NULL,
         deadline = IF(urgency_id = 1, CURDATE(), deadline)
     WHERE user_id = ? AND is_daily = 1 AND done_date IS NOT NULL AND done_date < CURDATE()`,
    [userId]);
  await pool.execute(
    `UPDATE tasks SET deadline = CURDATE()
     WHERE user_id = ? AND is_daily = 1 AND urgency_id = 1 AND done_date IS NULL
       AND deadline IS NOT NULL AND deadline < CURDATE()`,
    [userId]);
  const [soon] = await pool.execute(
    `SELECT task_id, task_name FROM tasks
     WHERE user_id = ? AND importance_id = 1 AND urgency_id = 2
       AND deadline IS NOT NULL AND deadline <= DATE_ADD(CURDATE(), INTERVAL 1 DAY)`,
    [userId]);
  if (soon.length) {
    await pool.execute(
      `UPDATE tasks SET urgency_id = 1
       WHERE user_id = ? AND importance_id = 1 AND urgency_id = 2
         AND deadline IS NOT NULL AND deadline <= DATE_ADD(CURDATE(), INTERVAL 1 DAY)`,
      [userId]);
  }
  return soon; // список перенесённых — клиент покажет уведомление
}

router.get('/', async (req, res, next) => {
  try {
    const promoted = await maintainTasks(req.user.id);
    const [rows] = await pool.execute(
      `${SELECT_TASK} WHERE t.user_id = ? AND ${VISIBLE}
       ORDER BY t.deadline IS NULL, t.deadline ASC, t.task_id DESC`,
      [req.user.id]);
    res.json({ tasks: rows, promoted });
  } catch (e) { next(e); }
});

router.post('/', taskRules, validate, async (req, res, next) => {
  try {
    const t = normalizeTask(req.body);
    const [result] = await pool.execute(
      'INSERT INTO tasks (task_name, deadline, importance_id, urgency_id, is_daily, user_id) VALUES (?, ?, ?, ?, ?, ?)',
      [t.task_name, t.deadline, t.importance_id, t.urgency_id, t.is_daily, req.user.id]);
    await maintainTasks(req.user.id); // созданная «несрочная» с близкой датой сразу станет срочной
    res.status(201).json({ task: await findTask(result.insertId, req.user.id) });
  } catch (e) { next(e); }
});

router.put('/:id', idRule, taskRules, validate, async (req, res, next) => {
  try {
    const existing = await findTask(req.params.id, req.user.id);
    if (!existing) return res.status(404).json({ message: 'Задача не найдена' });
    const t = normalizeTask(req.body);
    await pool.execute(
      'UPDATE tasks SET task_name = ?, deadline = ?, importance_id = ?, urgency_id = ?, is_daily = ? WHERE task_id = ? AND user_id = ?',
      [t.task_name, t.deadline, t.importance_id, t.urgency_id, t.is_daily, req.params.id, req.user.id]);
    await maintainTasks(req.user.id);
    res.json({ task: await findTask(req.params.id, req.user.id) });
  } catch (e) { next(e); }
});

router.delete('/:id', idRule, validate, async (req, res, next) => {
  try {
    const existing = await findTask(req.params.id, req.user.id);
    if (!existing) return res.status(404).json({ message: 'Задача не найдена' });
    if (existing.is_daily) {
      // Ежедневную не удаляем, а помечаем выполненной — завтра она вернётся.
      await pool.execute(
        'UPDATE tasks SET done_date = CURDATE() WHERE task_id = ? AND user_id = ?',
        [req.params.id, req.user.id]);
      return res.json({ deleted: existing, daily: true });
    }
    await pool.execute('DELETE FROM tasks WHERE task_id = ? AND user_id = ?',
      [req.params.id, req.user.id]);
    res.json({ deleted: existing, daily: false });
  } catch (e) { next(e); }
});

// Отмена выполнения ежедневной задачи (кнопка «Вернуть» в тосте).
router.post('/:id/restore', idRule, validate, async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      'SELECT task_id FROM tasks WHERE task_id = ? AND user_id = ? AND is_daily = 1',
      [req.params.id, req.user.id]);
    if (!rows.length) return res.status(404).json({ message: 'Задача не найдена' });
    await pool.execute(
      'UPDATE tasks SET done_date = NULL WHERE task_id = ? AND user_id = ?',
      [req.params.id, req.user.id]);
    res.json({ task: await findTask(req.params.id, req.user.id) });
  } catch (e) { next(e); }
});

export default router;