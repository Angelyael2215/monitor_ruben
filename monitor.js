const Docker = require('dockerode');
const sql = require('mssql');

const docker = new Docker();
const containerName = 'sqlserver_imdb';

async function checkContainerStatus() {
  try {
    const container = docker.getContainer(containerName);
    const data = await container.inspect();
    return data.State.Running;
  } catch (err) {
    console.error('Error al verificar contenedor:', err.message);
    return false;
  }
}

async function checkDbConnection() {
  const config = {
    server: process.env.DB_SERVER || 'localhost',
    port: parseInt(process.env.DB_PORT || '1433', 10),
    user: process.env.DB_USER || 'sa',
    password: process.env.DB_PASSWORD || 'SaPassword123!',
    database: process.env.DB_DATABASE || 'imdb',
    options: {
      encrypt: false,
      trustServerCertificate: true
    }
  };

  try {
    const pool = await sql.connect(config);
    await pool.request().query('SELECT 1');
    await pool.close();
    return true;
  } catch (err) {
    console.error('Error de conexión a SQL Server:', err.message);
    return false;
  }
}

async function initDatabase(config) {
  const dbName = (config.database || 'imdb').replace(/[^0-9A-Za-z_]/g, '');
  const masterConfig = { ...config, database: 'master' };

  const masterPool = await new sql.ConnectionPool(masterConfig).connect();
  await masterPool.request().query(
    `IF NOT EXISTS (SELECT name FROM sys.databases WHERE name = '${dbName}') CREATE DATABASE [${dbName}]`
  );
  await masterPool.close();

  const appPool = await new sql.ConnectionPool(config).connect();
  await appPool.request().query(`
    IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'Users' AND schema_id = SCHEMA_ID('dbo'))
    CREATE TABLE dbo.Users (
      id INT IDENTITY PRIMARY KEY,
      username NVARCHAR(50) NOT NULL UNIQUE,
      email NVARCHAR(100) NOT NULL UNIQUE,
      password NVARCHAR(255) NOT NULL,
      createdAt DATETIME2 DEFAULT SYSUTCDATETIME()
    );
  `);
  await appPool.close();
}

async function monitor() {
  const containerRunning = await checkContainerStatus();
  const dbConnected = await checkDbConnection();
  const timestamp = new Date().toLocaleString();

  if (!containerRunning) {
    console.log(`[${timestamp}] ❌ Contenedor apagado`);
  } else {
    console.log(`[${timestamp}] ✅ Contenedor activo`);
  }

  if (!dbConnected) {
    console.log(`[${timestamp}] ⚠️  SQL Server desconectado`);
  } else {
    console.log(`[${timestamp}] ✅ SQL Server conectado`);
  }
}

module.exports = { monitor, checkContainerStatus, checkDbConnection, initDatabase };
