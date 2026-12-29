import mysql from 'mysql2/promise';
import fs from 'node:fs';

// Все параметры подключения берутся из переменных окружения:
// локально — из server/.env, на хостинге — из панели (Environment Variables).
let ssl;
if (process.env.DB_SSL_CA) {
  // DB_SSL_CA — содержимое PEM-сертификата ИЛИ путь к файлу ca.pem (если у БД свой CA)
  const ca = process.env.DB_SSL_CA.includes('BEGIN CERTIFICATE')
    ? process.env.DB_SSL_CA
    : fs.readFileSync(process.env.DB_SSL_CA, 'utf8');
  ssl = { ca };
} else if (process.env.DB_SSL === 'true') {
  // TiDB Cloud и другие сервисы с публичным TLS-сертификатом
  ssl = { minVersion: 'TLSv1.2' };
}

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD ?? '1111', // дефолт только для локальной разработки
  database: process.env.DB_NAME || 'task_meneger',
  waitForConnections: true,
  // filess.io разрешает максимум 5 соединений на базу — там задайте DB_POOL_LIMIT=4
  connectionLimit: Number(process.env.DB_POOL_LIMIT || 10),
  ...(ssl ? { ssl } : {}),
});

export default pool;