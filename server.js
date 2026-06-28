require('dotenv').config();

const express = require('express');
const sql = require('mssql');
const bcrypt = require('bcryptjs');
const cors = require('cors');
const path = require('path');
const { exec } = require('child_process');
const si = require('systeminformation');
const ping = require('ping');
const mysql = require('mysql2');
const { MongoClient } = require('mongodb');
const { Client: PgClient } = require('pg');
const cassandra = require('cassandra-driver');
const app = express();
const PORT = process.env.PORT || 3000;
const containerName = 'sqlserver_imdb';

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));


const DB = {
  server: process.env.SQL_SERVER || process.env.DB_SERVER || 'localhost',
  user: process.env.SQL_USER || process.env.DB_USER,
  password: process.env.SQL_PASSWORD || process.env.DB_PASSWORD,
  database: process.env.SQL_DATABASE || process.env.DB_DATABASE || 'imdb',
  options: {
    encrypt: false,
    trustServerCertificate: true
  }
};

let pool;

async function connectDB() {
  pool = await sql.connect(DB);
}

app.get('/api/status-sgbd', async (req, res) => {
  const SGBD_Status = {
    sqlserver: { status: "OFFLINE", time: 0, error: null },
    mongodb: { status: "OFFLINE", time: 0, error: null },
    mysql: { status: "OFFLINE", time: 0, error: null },
    postgres: { status: "OFFLINE", time: 0, error: null },
    cassandra: { status: "OFFLINE", time: 0, error: null }
  };


  if (pool) {
    const start = Date.now();
    try {
      await pool.request().query('SELECT 1');
      SGBD_Status.sqlserver.status = "ONLINE";
      SGBD_Status.sqlserver.time = Date.now() - start;
    } catch (e) { SGBD_Status.sqlserver.error = e.message; }
  }


  if (process.env.MONGO_URI) {
    const start = Date.now();
    let mongoClient;
    try {
      mongoClient = new MongoClient(process.env.MONGO_URI, { serverSelectionTimeoutMS: 2000 });
      await mongoClient.connect();
      await mongoClient.db().command({ ping: 1 });
      SGBD_Status.mongodb.status = "ONLINE";
      SGBD_Status.mongodb.time = Date.now() - start;
    } catch (e) { SGBD_Status.mongodb.error = e.message; }
    finally { if (mongoClient) await mongoClient.close(); }
  }


  if (process.env.MYSQL_HOST) {
    const start = Date.now();
    try {
      const connection = mysql.createConnection({
        host: process.env.MYSQL_HOST,
        port: process.env.MYSQL_PORT || 3306,
        user: process.env.MYSQL_USER,
        password: process.env.MYSQL_PASSWORD,
        database: process.env.MYSQL_DATABASE,
        connectTimeout: 2000
      });
      
      await new Promise((resolve, reject) => {
        connection.ping((err) => {
          if (err) reject(err);
          else resolve();
        });
        connection.end();
      });

      SGBD_Status.mysql.status = "ONLINE";
      SGBD_Status.mysql.time = Date.now() - start;
    } catch (e) { SGBD_Status.mysql.error = e.message; }
  }


  if (process.env.POSTGRES_HOST) {
    const start = Date.now();
    const pgClient = new PgClient({
      host: process.env.POSTGRES_HOST,
      port: process.env.POSTGRES_PORT || 5432,
      user: process.env.POSTGRES_USER,
      password: process.env.POSTGRES_PASSWORD,
      database: process.env.POSTGRES_DATABASE,
      connectionTimeoutMillis: 2000
    });
    try {
      await pgClient.connect();
      await pgClient.query('SELECT 1');
      SGBD_Status.postgres.status = "ONLINE";
      SGBD_Status.postgres.time = Date.now() - start;
    } catch (e) { SGBD_Status.postgres.error = e.message; }
    finally { await pgClient.end().catch(() => {}); }
  }


  if (process.env.CASSANDRA_HOST) {
    const start = Date.now();
    const cassandraClient = new cassandra.Client({
      contactPoints: [process.env.CASSANDRA_HOST],
      localDataCenter: 'datacenter1',
      keyspace: process.env.CASSANDRA_KEYSPACE || 'system',
      protocolOptions: { port: parseInt(process.env.CASSANDRA_PORT || '9042') },
      socketOptions: { connectTimeout: 2000 }
    });
    try {
      await cassandraClient.connect();
      await cassandraClient.execute('SELECT now() FROM system.local');
      SGBD_Status.cassandra.status = "ONLINE";
      SGBD_Status.cassandra.time = Date.now() - start;
    } catch (e) { SGBD_Status.cassandra.error = e.message; }
    finally { await cassandraClient.shutdown().catch(() => {}); }
  }

  res.json(SGBD_Status);
});

app.post('/login', async (req, res) => {
  if (!pool) return res.status(503).json({ error: 'La base de datos no está disponible.' });
  try {
    const { username, password } = req.body;
    const r = await pool.request()
      .input('u', sql.VarChar, username)
      .query('SELECT * FROM UsuariosSistema WHERE username=@u');

    const user = r.recordset[0];
    if (!user) return res.status(404).json({ error: 'usuario no existe' });

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) return res.status(401).json({ error: 'password incorrecto' });

    res.json({ username: user.username, role: user.role || 'admin' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/status', async (req, res) => {
  try {
    const cpu = await si.currentLoad();
    const mem = await si.mem();
    const pingRes = await ping.promise.probe('8.8.8.8');
    res.json({
      cpu: Math.round(cpu.currentLoad),
      ram: Math.round((mem.active / mem.total) * 100),
      ping: pingRes.time || 0
    });
  } catch {
    res.json({ cpu: 0, ram: 0, ping: 0 });
  }
});

app.post('/docker/start', (req, res) => {
  exec(`docker start ${containerName}`, err => {
    if (err) return res.status(500).json({ ok: false });
    res.json({ ok: true });
  });
});

app.post('/docker/stop', (req, res) => {
  exec(`docker stop ${containerName}`, err => {
    if (err) return res.status(500).json({ ok: false });
    res.json({ ok: true });
  });
});

app.post('/docker/restart', (req, res) => {
  exec(`docker restart ${containerName}`, err => {
    if (err) return res.status(500).json({ ok: false });
    res.json({ ok: true });
  });
});

app.get('/docker/status', (req, res) => {
  exec(`docker ps --filter name=${containerName} --format "{{.Names}}"`, (err, out) => {
    if (err) return res.json({ running: false });
    res.json({ running: out.includes(containerName) });
  });
});

app.get('/tables', async (req, res) => {
  if (!pool) return res.status(503).json({ error: 'Base de datos no disponible.' });
  try {
    const r = await pool.request().query(`SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES`);
    res.json(r.recordset);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/titulos', async (req, res) => {
  if (!pool) return res.status(503).json({ error: 'Base de datos no disponible.' });
  try {
    const r = await pool.request().query(`
      SELECT TOP 100 id_titulo, titulo_principal, anio_inicio FROM Titulos ORDER BY anio_inicio DESC
    `);
    res.json(r.recordset);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/titulos', async (req, res) => {
  if (!pool) return res.status(503).json({ error: 'Base de datos no disponible.' });
  try {
    const { id, titulo, anio } = req.body;
    await pool.request()
      .input('id', sql.VarChar, id)
      .input('t', sql.VarChar, titulo)
      .input('a', sql.Int, anio)
      .query(`INSERT INTO Titulos (id_titulo, titulo_principal, anio_inicio) VALUES (@id, @t, @a)`);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete('/titulos/:id', async (req, res) => {
  if (!pool) return res.status(503).json({ error: 'Base de datos no disponible.' });
  try {
    await pool.request()
      .input('id', sql.VarChar, req.params.id)
      .query(`DELETE FROM Titulos WHERE id_titulo = @id`);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/security/users', async (req, res) => {
  try {
    const r = await pool.request().query(`
      SELECT name FROM sys.database_principals
      WHERE type = 'S' AND name NOT IN ('dbo','guest','INFORMATION_SCHEMA','sys')
    `);
    res.json(r.recordset);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/security/lector/create-user', async (req, res) => {
  try {
    await pool.request().batch(`
      IF NOT EXISTS(SELECT * FROM sys.server_principals WHERE name='lector_app')
      BEGIN CREATE LOGIN lector_app WITH PASSWORD='Lector123!'; END
      IF NOT EXISTS(SELECT * FROM sys.database_principals WHERE name='lector_app')
      BEGIN CREATE USER lector_app FOR LOGIN lector_app; END
      GRANT SELECT ON Titulos TO lector_app;
    `);
    res.json({ ok: true, message: 'Usuario lector_app inicializado con SELECT.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/security/app/create-user', async (req, res) => {
  try {
    await pool.request().batch(`
      IF NOT EXISTS(SELECT * FROM sys.server_principals WHERE name='app_user')
      BEGIN CREATE LOGIN app_user WITH PASSWORD='App1234!'; END
      IF NOT EXISTS(SELECT * FROM sys.database_principals WHERE name='app_user')
      BEGIN CREATE USER app_user FOR LOGIN app_user; END
    `);
    res.json({ ok: true, message: 'Usuario app_user creado sin privilegios base.' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/security/alter-permission/:tipo/:action/:usuario', async (req, res) => {
  const { tipo, action, usuario } = req.params;
  const sqlAction = action.toUpperCase();
  
  const accionesValidas = ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'DROP'];
  if (!accionesValidas.includes(sqlAction)) return res.status(400).json({ error: 'Accion invalida.' });
  if (usuario !== 'lector_app' && usuario !== 'app_user') return res.status(400).json({ error: 'Usuario no permitido.' });

  try {
    const comando = tipo.toUpperCase() === 'GRANT' ? 'GRANT' : 'REVOKE';
    const conector = tipo.toUpperCase() === 'GRANT' ? 'TO' : 'FROM';
    
    if (sqlAction === 'DROP') {
      await pool.request().query(`${comando} ALTER ON Titulos ${conector} ${usuario}`);
    } else {
      await pool.request().query(`${comando} ${sqlAction} ON Titulos ${conector} ${usuario}`);
    }
    res.json({ ok: true, message: `${comando} ${sqlAction} ejecutado para ${usuario}.` });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

function obtenerPasswordDeUsuario(usuario) {
  if (usuario === 'lector_app') return 'Lector123!';
  if (usuario === 'app_user') return 'App1234!';
  return null;
}

function evaluarErrorPermiso(error) {
  const msg = error.message.toLowerCase();
  if (msg.includes('permission') || msg.includes('denied') || msg.includes('prohibio') || msg.includes('denego')) {
    return false; 
  }
  return true; 
}

app.get('/security/test-select/:usuario', async (req, res) => {
  const { usuario } = req.params;
  const pass = obtenerPasswordDeUsuario(usuario);
  let testPool;
  try {
    testPool = new sql.ConnectionPool({
      server: process.env.SQL_SERVER || process.env.DB_SERVER, user: usuario, password: pass, database: process.env.SQL_DATABASE || process.env.DB_DATABASE,
      options: { encrypt: false, trustServerCertificate: true },
      connectionTimeout: 2000, requestTimeout: 2000
    });
    await testPool.connect();
    await testPool.request().query('SELECT TOP 1 id_titulo FROM Titulos');
    await testPool.close();
    res.json({ permitido: true });
  } catch (e) {
    if (testPool) { try { await testPool.close(); } catch(_) {} }
    res.json({ permitido: evaluarErrorPermiso(e), error: e.message });
  }
});

app.get('/security/test-insert/:usuario', async (req, res) => {
  const { usuario } = req.params;
  const pass = obtenerPasswordDeUsuario(usuario);
  let testPool;
  try {
    testPool = new sql.ConnectionPool({
      server: process.env.SQL_SERVER || process.env.DB_SERVER, user: usuario, password: pass, database: process.env.SQL_DATABASE || process.env.DB_DATABASE,
      options: { encrypt: false, trustServerCertificate: true },
      connectionTimeout: 2000, requestTimeout: 2000
    });
    await testPool.connect();
    await testPool.request().query('BEGIN TRANSACTION; INSERT INTO Titulos (id_titulo, titulo_principal, anio_inicio) VALUES (\'test_s\',\'Test\',2026); ROLLBACK;');
    await testPool.close();
    res.json({ permitido: true });
  } catch (e) {
    if (testPool) { try { await testPool.close(); } catch(_) {} }
    res.json({ permitido: evaluarErrorPermiso(e), error: e.message });
  }
});

app.get('/security/test-update/:usuario', async (req, res) => {
  const { usuario } = req.params;
  const pass = obtenerPasswordDeUsuario(usuario);
  let testPool;
  try {
    testPool = new sql.ConnectionPool({
      server: process.env.SQL_SERVER || process.env.DB_SERVER, user: usuario, password: pass, database: process.env.SQL_DATABASE || process.env.DB_DATABASE,
      options: { encrypt: false, trustServerCertificate: true },
      connectionTimeout: 2000, requestTimeout: 2000
    });
    await testPool.connect();
    await testPool.request().query('BEGIN TRANSACTION; UPDATE Titulos SET anio_inicio=2026 WHERE 1=0; ROLLBACK;');
    await testPool.close();
    res.json({ permitido: true });
  } catch (e) {
    if (testPool) { try { await testPool.close(); } catch(_) {} }
    res.json({ permitido: evaluarErrorPermiso(e), error: e.message });
  }
});

app.get('/security/test-delete/:usuario', async (req, res) => {
  const { usuario } = req.params;
  const pass = obtenerPasswordDeUsuario(usuario);
  let testPool;
  try {
    testPool = new sql.ConnectionPool({
      server: process.env.SQL_SERVER || process.env.DB_SERVER, user: usuario, password: pass, database: process.env.SQL_DATABASE || process.env.DB_DATABASE,
      options: { encrypt: false, trustServerCertificate: true },
      connectionTimeout: 2000, requestTimeout: 2000
    });
    await testPool.connect();
    await testPool.request().query('DELETE FROM Titulos WHERE 1=0');
    await testPool.close();
    res.json({ permitido: true });
  } catch (e) {
    if (testPool) { try { await testPool.close(); } catch(_) {} }
    res.json({ permitido: evaluarErrorPermiso(e), error: e.message });
  }
});

app.get('/security/test-drop/:usuario', async (req, res) => {
  const { usuario } = req.params;
  const pass = obtenerPasswordDeUsuario(usuario);
  let testPool;
  try {
    testPool = new sql.ConnectionPool({
      server: process.env.SQL_SERVER || process.env.DB_SERVER, user: usuario, password: pass, database: process.env.SQL_DATABASE || process.env.DB_DATABASE,
      options: { encrypt: false, trustServerCertificate: true },
      connectionTimeout: 2000, requestTimeout: 2000
    });
    await testPool.connect();
    const resultado = await testPool.request().query("SELECT HAS_PERMS_BY_NAME('Titulos', 'OBJECT', 'ALTER') AS tiene_permiso");
    await testPool.close();
    const tienePermiso = resultado.recordset[0].tiene_permiso === 1;
    res.json({ permitido: tienePermiso });
  } catch (e) {
    if (testPool) { try { await testPool.close(); } catch(_) {} }
    res.json({ permitido: false, error: e.message });
  }
});

async function iniciarAplicacion() {
  try {
    console.log("Intentando conectar a SQL Server...");
    await connectDB();
    console.log("Conexion exitosa a SQL Server");
  } catch (e) {
    console.log("Alerta: El monitor no se pudo conectar a la base de datos base.");
  }
  app.listen(PORT, () => {
    console.log(`Monitor corriendo en http://localhost:${PORT}`);
  });
}

iniciarAplicacion();