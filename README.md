# Monitor de Bases de Datos equipo 2 
angelyael ortiz santiago
Sanchez Pacheco Eunice
Cruz Anaya Dulce Elena

Este proyecto ofrece un monitor de estado para varios sistemas gestores de bases de datos (SQL Server, MongoDB, MySQL, PostgreSQL y Cassandra) con un servidor Node.js y contenedores Docker.

## Estructura principal

- `docker-compose.yml`: define los servicios de contenedores para SQL Server, MongoDB, MySQL, PostgreSQL y Cassandra.
- `server.js`: backend Express que consulta el estado de cada SGBD y expone APIs.
- `.env`: variables de configuración del servidor y los SGBD.
- `public/`: archivos estáticos y frontend del tablero de monitoreo.

## Requisitos

- Node.js 18+ instalado
- Docker y Docker Compose instalados
- `npm` disponible

## Instalación

1. Clona o descarga el repositorio.
2. En la raíz del proyecto, instala dependencias:

```bash
npm install
```

## Configuración

Renombra `.env.example` a `.env` si existe, o edita el archivo `.env` con los valores de tu entorno.

Valores importantes:

- `PORT`: puerto donde corre el servidor Node.js.
- `MONGO_URI`: URI de conexión para MongoDB.
- `MYSQL_HOST`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE`, `MYSQL_PORT`.
- `POSTGRES_HOST`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DATABASE`, `POSTGRES_PORT`.
- `DB_SERVER`, `DB_USER`, `DB_PASSWORD`, `DB_DATABASE` para SQL Server.
- `CASSANDRA_HOST`, `CASSANDRA_PORT`, `CASSANDRA_KEYSPACE`.


## Levantar la aplicación

1. Inicia los contenedores Docker:

```bash
docker-compose up -d
```

2. Inicia el servidor Node.js:

```bash
npm start
```

3. Abre el navegador en:

```text
http://localhost:3000/dashboard.html
```

## Uso

- `dashboard.html`: panel principal para ver estado y tiempos de respuesta de los SGBD.
- `registro.html`: módulo de registro de usuarios/administradores.
- `crud.html`: panel para gestionar datos y probar el monitoreo.

## Detener el sistema

Para apagar el servidor Node.js, presiona `Ctrl + C` en la terminal donde se ejecuta.

Para detener los contenedores Docker:

```bash
docker-compose down
```

## Resolución de problemas

- Ejecuta `docker ps` para verificar que los contenedores estén activos.
- Usa `docker logs <container>` para revisar errores de un servicio específico.
- Verifica que las variables en `.env` coincidan con los puertos y credenciales definidos en `docker-compose.yml`.

## Notas

- No subas el archivo `.env` a repositorios públicos.
- Si el proyecto cambia credenciales o nombres de servicio, actualiza `docker-compose.yml` y `.env` en paralelo.
