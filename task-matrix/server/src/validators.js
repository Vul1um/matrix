import { body, param } from 'express-validator';

const LOGIN_RE = /^[a-zA-Z0-9_]+$/;

export const isRealDate = (s) => {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  if (y < 1900 || y > 2100) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
};

const loginChain = () =>
  body('login').trim()
    .notEmpty().withMessage('Логин обязателен')
    .isLength({ min: 3, max: 50 }).withMessage('Логин: от 3 до 50 символов')
    .matches(LOGIN_RE).withMessage('Логин: только латинские буквы, цифры и «_»');

const passwordChain = () =>
  body('password').isString()
    .isLength({ min: 8, max: 72 }).withMessage('Пароль: от 8 до 72 символов')
    .matches(/[a-zA-Zа-яА-ЯёЁ]/).withMessage('Пароль должен содержать хотя бы одну букву')
    .matches(/\d/).withMessage('Пароль должен содержать хотя бы одну цифру');

export const registerRules = [loginChain(), passwordChain()];

export const loginRules = [
  body('login').trim().notEmpty().withMessage('Введите логин'),
  body('password').isString().notEmpty().withMessage('Введите пароль'),
];

export const taskRules = [
  body('task_name').trim()
    .notEmpty().withMessage('Название задачи обязательно')
    .isLength({ max: 100 }).withMessage('Название: не более 100 символов'),
  body('importance_id').isInt({ min: 1, max: 2 })
    .withMessage('Важность: допустимы только 1 (важная) или 2 (неважная)').toInt(),
  body('urgency_id').isInt({ min: 1, max: 2 })
    .withMessage('Срочность: допустимы только 1 (срочная) или 2 (несрочная)').toInt(),
  body('is_daily').optional().isBoolean()
    .withMessage('is_daily: true или false').toBoolean(),
  body('deadline').custom((value, { req }) => {
    const empty = value === null || value === undefined || value === '';
    if (Number(req.body.urgency_id) === 1) {
      if (empty) throw new Error('Для срочной задачи дедлайн обязателен');
      if (!isRealDate(value)) throw new Error('Дедлайн: корректная дата ГГГГ-ММ-ДД (год 1900–2100)');
      return true;
    }
    if (empty) return true;
    if (!isRealDate(value)) throw new Error('Плановая дата: корректная дата ГГГГ-ММ-ДД (год 1900–2100)');
    return true;
  }),
];

export const idRule = [
  param('id').isInt({ min: 1 }).withMessage('Некорректный id').toInt(),
];

// --- Админ-панель ---

export const adminCreateUserRules = [loginChain(), passwordChain()];

// При редактировании пароль можно оставить пустым — тогда он не меняется.
export const adminUpdateUserRules = [
  loginChain(),
  body('password').optional({ values: 'falsy' }).isString()
    .isLength({ min: 8, max: 72 }).withMessage('Пароль: от 8 до 72 символов')
    .matches(/[a-zA-Zа-яА-ЯёЁ]/).withMessage('Пароль должен содержать хотя бы одну букву')
    .matches(/\d/).withMessage('Пароль должен содержать хотя бы одну цифру'),
];

export const bulkIdsRules = [
  body('ids').isArray({ min: 1, max: 100 }).withMessage('Передайте массив ids (1–100)'),
  body('ids.*').isInt({ min: 1 }).withMessage('Некорректный id в списке').toInt(),
];

export const undoTokenRules = [
  body('undoToken').isString().notEmpty().withMessage('Нет токена восстановления'),
];

export const restoreTasksRules = [
  body('tasks').isArray({ min: 1, max: 200 }).withMessage('Нет задач для восстановления'),
  body('tasks.*.task_id').isInt({ min: 1 }).toInt(),
  body('tasks.*.user_id').isInt({ min: 1 }).toInt(),
  body('tasks.*.task_name').isString().trim().notEmpty().isLength({ max: 100 }),
  body('tasks.*.importance_id').isInt({ min: 1, max: 2 }).toInt(),
  body('tasks.*.urgency_id').isInt({ min: 1, max: 2 }).toInt(),
];