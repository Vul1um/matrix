import mysql from 'mysql2/promise';

const pool = mysql.createPool({
  host: 'localhost',
  user: 'root',
  password: '1111',
  database: 'task_meneger',
  waitForConnections: true,
  connectionLimit: 10
});

export default pool;