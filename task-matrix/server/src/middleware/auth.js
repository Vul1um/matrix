import jwt from 'jsonwebtoken';
import pool from '../db.js';

export function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: 'Требуется авторизация' });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET); // { id, login, role }
    next();
  } catch {
    return res.status(401).json({ message: 'Сессия истекла, войдите снова' });
  }
}

// Роль проверяется в БД, а не в токене: пониженный/удалённый админ
// теряет доступ сразу, не дожидаясь истечения JWT.
export async function adminOnly(req, res, next) {
  try {
    const [rows] = await pool.execute(
      `SELECT r.role_name FROM users u
       JOIN roles r ON r.role_id = u.role_id WHERE u.user_id = ?`, [req.user.id]);
    if (rows[0]?.role_name !== 'admin') {
      return res.status(403).json({ message: 'Доступ только для администратора' });
    }
    next();
  } catch (e) { next(e); }
}