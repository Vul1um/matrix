import bcrypt from 'bcryptjs';
import pool from './db.js';

const pad = (n) => String(n).padStart(2, '0');
const iso = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// [название, importance_id, urgency_id, сдвиг дедлайна в днях]
const TASKS = [
  ['Отправить правки по договору', 1, 1, -1],
  ['Подготовить квартальный отчёт для руководства', 1, 1, 0],
  ['Исправить критический баг на проде', 1, 1, 0],
  ['Оплатить счёт хостинга — отключают завтра', 1, 1, 1],
  ['Забронировать переговорку для чужой встречи', 2, 1, 0],
  ['Согласовать макет визиток с типографией', 2, 1, 1],
  ['Ответить на рассылку о корпоративе', 2, 1, 2],
  ['Продумать архитектуру нового модуля', 1, 2, 10],
  ['Записаться на профосмотр', 1, 2, 14],
  ['Составить план обучения на квартал', 1, 2, 21],
  ['Разобрать папку «Загрузки»', 2, 2, 30],
  ['Пересмотреть старые закладки в браузере', 2, 2, 45],
];

try {
  const [existing] = await pool.execute('SELECT user_id FROM users WHERE login = ?', ['demo']);
  let userId;
  if (existing.length) {
    userId = existing[0].user_id;
    console.log('Пользователь demo уже существует — обновляю его задачи.');
  } else {
    const hash = await bcrypt.hash('Demo12345', 10);
    const [result] = await pool.execute(
      'INSERT INTO users (login, password, role_id) VALUES (?, ?, 1)', ['demo', hash]);
    userId = result.insertId;
    console.log('Создан пользователь demo.');
  }
  await pool.execute('DELETE FROM tasks WHERE user_id = ?', [userId]);
  for (const [name, importance, urgency, offset] of TASKS) {
    await pool.execute(
      'INSERT INTO tasks (task_name, deadline, importance_id, urgency_id, user_id) VALUES (?, ?, ?, ?, ?)',
      [name, iso(offset), importance, urgency, userId]);
  }
  console.log(`Готово: ${TASKS.length} задач. Вход: demo / Demo12345`);
} catch (e) {
  console.error('Ошибка сида:', e.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}