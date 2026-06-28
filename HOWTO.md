*Guía de Uso*

# A: Encendido del Sistema

abre tu terminal dentro de la carpeta `monitor_ruben` y ejecuta los siguientes comandos en orden:

# 1. Levantar Docker

Este comando descargará y encenderá los 5 manejadores de bases de datos SQL Server, MongoDB, MySQL, PostgreSQL y Cassandra:
*docker-compose up -d*

# 2. Iniciar el servidor del Monitor (Node.js)

Una vez que los contenedores estén corriendo, arranca el backend de la aplicación:
*npm start*
(Si estás desarrollando y quieres que el servidor se reinicie automáticamente al hacer cambios, usa: npm run dev)

# B:  Acceso a la Interfaz Gráfica

Con el servidor encendido, abre tu navegador web e ingresa a la siguiente dirección:
*http://localhost:3000/dashboard.html*

Módulos Disponibles en la Aplicación:
Dashboard (dashboard.html): Panel principal donde verás las tarjetas de estado, consumo de memoria y tiempos de respuesta de cada uno de los 5 SGBD.

Módulo de Registro (registro.html): Interfaz para dar de alta nuevos administradores o usuarios encargados del monitoreo.

Módulo de Control (crud.html): Panel para gestionar y simular datos dentro de los manejadores para probar las alertas del monitor.

# C: Verificación de Estado (Solución de Problemas)
Si en el Dashboard alguna base de datos aparece como "Desconectada" o "Offline", utiliza estos comandos rápidos en tu terminal para revisar qué pasa:

# Verificar qué contenedores están vivos:
*docker ps*
Asegúrate de ver en la lista los contenedores: sqlserver_imdb, mongo_monitor, mysql_monitor, postgres_monitor y cassandra_monitor.

# Ver los logs de una base de datos específica:
Si sospechas que un manejador falló (por ejemplo, por una contraseña incorrecta en el .env), revisa sus mensajes internos con:

# Ejemplo para ver los logs de MySQL
*docker logs mysql_monitor*

# D:  Apagado Seguro del Sistema
Cuando termines de usar  es sumamente importante apagar todo correctamente para liberar los recursos

En la terminal donde corre Node.js, presiona Ctrl + C para detener el servidor.

Para apagar y dormir por completo los contenedores de Docker, ejecuta:

*docker-compose down*