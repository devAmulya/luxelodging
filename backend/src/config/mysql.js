const mysql = require('mysql2/promise');

const poolConfig = {
  host: process.env.MYSQL_HOST,
  port: process.env.MYSQL_PORT || 3306,
  user: process.env.MYSQL_USER,
  password: process.env.MYSQL_PASSWORD,
  database: process.env.MYSQL_DATABASE,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  connectTimeout: 30000, // scale-to-zero databases can be slow on the first connection
};

// Managed MySQL providers (Aiven, etc.) require SSL/TLS — a local install doesn't.
// This only activates when a CA certificate is actually provided, so local
// development is completely unaffected.
if (process.env.MYSQL_SSL_CA) {
  poolConfig.ssl = {
    ca: process.env.MYSQL_SSL_CA,
    rejectUnauthorized: true,
  };
} else if (process.env.MYSQL_SSL === 'true') {
  // Servers signed by a public CA (like TiDB Cloud) work with Node's built-in trust store
  poolConfig.ssl = { 
    minVersion: 'TLSv1.2',
    rejectUnauthorized: true 
  };
}

const pool = mysql.createPool(poolConfig);

const testConnection = async () => {
  try {
    const connection = await pool.getConnection();
    console.log('✅ MySQL Connected');
    connection.release();
  } catch (error) {
    console.error('❌ MySQL Connection Failed:', error.message);
  }
};

const getConnection = async () => {
  return await pool.getConnection();
};

module.exports = { pool, testConnection, getConnection };