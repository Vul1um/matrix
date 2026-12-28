export const QUADRANTS = [
  { key: 'q1', num: 1, importance_id: 1, urgency_id: 1, icon: 'flame',
    title: 'Срочно и важно',
    strategy: 'Кризисы и дедлайны. Сделайте это прямо сейчас.' },
  { key: 'q2', num: 2, importance_id: 2, urgency_id: 1, icon: 'send',
    title: 'Срочно, но неважно',
    strategy: 'Рутина и чужие приоритеты. Делегируйте или минимизируйте.' },
  { key: 'q3', num: 3, importance_id: 1, urgency_id: 2, icon: 'calendar',
    title: 'Несрочно, но важно',
    strategy: 'Цели и рост. За день до плановой даты задача станет срочной.' },
  { key: 'q4', num: 4, importance_id: 2, urgency_id: 2, icon: 'archive',
    title: 'Несрочно и неважно',
    strategy: 'Пожиратели времени. Безжалостно сокращайте.' },
];

export const quadrantOf = (t) =>
  QUADRANTS.find((q) => q.importance_id === t.importance_id && q.urgency_id === t.urgency_id)?.key ?? 'q4';