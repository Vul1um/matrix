export const rules = {
  login(v) {
    v = (v || '').trim();
    if (!v) return 'Введите логин';
    if (v.length < 3 || v.length > 50) return 'От 3 до 50 символов';
    if (!/^[a-zA-Z0-9_]+$/.test(v)) return 'Только латинские буквы, цифры и «_»';
    return '';
  },
  password(v) {
    v = v || '';
    if (!v) return 'Введите пароль';
    if (v.length < 8 || v.length > 72) return 'От 8 до 72 символов';
    if (!/[a-zA-Zа-яА-ЯёЁ]/.test(v)) return 'Нужна хотя бы одна буква';
    if (!/\d/.test(v)) return 'Нужна хотя бы одна цифра';
    return '';
  },
  taskName(v) {
    v = (v || '').trim();
    if (!v) return 'Введите название задачи';
    if (v.length > 100) return 'Не более 100 символов';
    return '';
  },
  // required = true для срочных; для плановой даты важных несрочных — false
  deadline(v, required = true) {
    if (!v) return required ? 'Укажите дедлайн' : '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return 'Формат даты: ГГГГ-ММ-ДД';
    const [y, m, d] = v.split('-').map(Number);
    if (y < 1900 || y > 2100) return 'Год должен быть в диапазоне 1900–2100';
    const dt = new Date(y, m - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return 'Такой даты не существует';
    return '';
  },
};