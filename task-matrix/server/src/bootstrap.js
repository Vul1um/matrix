import bcrypt from 'bcryptjs';
import pool from './db.js';

// Выполняется при каждом старте сервера. На Alwaysdata сайт стартует сам —
// значит, справочники и единственный админ появляются без ручных команд.
export async function ensureSingleAdmin() {
  // Справочники (страховка для импорта SQL без сидов)
  await pool.execute("INSERT IGNORE INTO roles (role_id, role_name) VALUES (1, 'user'), (2, 'admin')");
  await pool.execute("INSERT IGNORE INTO importance (importance_id, i_status) VALUES (1, 'важная'), (2, 'неважная')");
  await pool.execute("INSERT IGNORE INTO urgency (urgency_id, u_status) VALUES (1, 'срочная'), (2, 'несрочная')");

  const login = (process.env.ADMIN_LOGIN || 'admin').trim();
  const password = process.env.ADMIN_PASSWORD || 'Admin12345';

  const [admins] = await pool.execute(
    'SELECT user_id, login FROM users WHERE role_id = 2 ORDER BY user_id ASC');

  if (!admins.length) {
    const [dup] = await pool.execute('SELECT user_id FROM users WHERE login = ?', [login]);
    if (dup.length) {
      await pool.execute('UPDATE users SET role_id = 2 WHERE user_id = ?', [dup[0].user_id]);
      console.log(`Админ-панель: пользователь «${login}» повышен до администратора (единственный).`);
    } else {
      const hash = await bcrypt.hash(password, 10);
      await pool.execute('INSERT INTO users (login, password, role_id) VALUES (?, ?, 2)', [login, hash]);
      console.log(`Админ-панель: создан администратор ${login} / ${password}. Смените пароль после первого входа!`);
    }
    return;
  }

  // Админ есть — гарантируем, что он один
  for (const a of admins.slice(1)) {
    await pool.execute('UPDATE users SET role_id = 1 WHERE user_id = ?', [a.user_id]);
    console.log(`Админ-панель: «${a.login}» понижен до пользователя — админ должен быть один.`);
  }
  console.log(`Админ-панель: администратор — «${admins[0].login}».`);
}