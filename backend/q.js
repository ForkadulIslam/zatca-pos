const mysql = require('./node_modules/mysql2/promise');
(async () => {
  const conn = await mysql.createConnection({ host:'127.0.0.1', port:3306, user:'root', password:'', database:'zatca_pos' });
  const [rows] = await conn.execute('SELECT COUNT(*) AS c FROM customer_balance');
  console.log('count', rows);
  const [r2] = await conn.execute('SELECT * FROM customer_balance LIMIT 10');
  console.log(JSON.stringify(r2, null, 2));
  await conn.end();
})();
