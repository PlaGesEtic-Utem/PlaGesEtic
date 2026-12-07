# Instalación local de plaGesEtic en Windows

Actividad 92 · Responsable documental: Catalina Araniz.

**Estado:** guía contrastada con los archivos del repositorio; pendiente de ejecución por Felipe en un computador limpio. Fuente: `develop`, commit `6af4733f56f325eaedd45c0186dbfcbe5a7dcf44`. No se han ejecutado Docker ni los flujos de navegador como parte de esta revisión documental.

## 1. Requisitos

- Windows compatible con Docker Desktop, con virtualización y WSL 2 configurados según los requisitos del instalador.
- Docker Desktop instalado desde su sitio oficial, abierto y con el motor en ejecución («Engine running»).
- Node.js 20 para reproducir la versión del backend del proyecto; usar el instalador oficial aprobado por el equipo. La imagen Docker fija `node:20-alpine`.
- Git, si se descargará el repositorio por clonación; alternativamente descargar y extraer el ZIP de la rama acordada.
- Conexión para descargar imágenes y dependencias.

Los comandos de esta guía se ejecutan en **PowerShell**. Abrir una terminal nueva después de instalar las herramientas:

```powershell
node --version
docker --version
docker compose version
```

Registrar las versiones usadas. No continuar si Docker no puede conectar con su motor.

## 2. Obtener el proyecto y ubicar la carpeta

Con Git:

```powershell
git clone --branch develop https://github.com/PlaGesEtic-Utem/PlaGesEtic.git
Set-Location PlaGesEtic
git rev-parse HEAD
Set-Location backend
Get-ChildItem docker-compose.yml, .env.example
```

Con ZIP: seleccionar `develop` en GitHub, descargar el ZIP, extraerlo y abrir PowerShell dentro de su carpeta `backend`. No trabajar dentro del ZIP. Para probar un PR, usar la rama y el commit que indique el equipo, y anotarlos en el registro de validación.

El directorio de trabajo para los siguientes pasos es **`backend/`**, donde está `docker-compose.yml`.

## 3. Configurar el archivo .env

En una instalación nueva:

```powershell
Copy-Item .env.example .env
notepad .env
```

Si ya existe `.env`, conservarlo y revisar su configuración; no reemplazarlo sin conocer las claves de los datos existentes.

Mantener `NODE_ENV=development`, `PORT=3000`, `DB_HOST=db`, `DB_PORT=5432` y `ORIGEN_PERMITIDO=http://localhost:8080` para seguir esta guía. Mantener los nombres de base y usuarios del ejemplo:

- `POSTGRES_DB=plagesetic`, `POSTGRES_USER=plagesetic_owner`.
- `DB_NAME=plagesetic`, `DB_USER=plagesetic_app`.

Cambiar `POSTGRES_PASSWORD` y `DB_PASSWORD` por contraseñas propias diferentes. No usar los valores de ejemplo. Para evitar problemas de interpretación del archivo, se pueden generar valores hexadecimales:

```powershell
node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"
```

Ejecutar una vez por contraseña. Generar también valores independientes para `JWT_SECRET` y `CLAVE_CIFRADO`:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Ejecutar dos veces y copiar una salida en cada variable. `CLAVE_CIFRADO` debe representar 32 bytes en base64. Guardar el archivo como `.env`, no `.env.txt`. No compartir capturas de sus valores.

**No cambiar la clave de cifrado de una base existente:** los datos cifrados dependen de ella. Cambiar las contraseñas del `.env` tampoco actualiza automáticamente los usuarios de un volumen PostgreSQL ya inicializado.

Si el puerto 5432 está ocupado, agregar `DB_PUERTO_HOST=5433` en `.env`; conservar `DB_PORT=5432`, que es el puerto interno. Mantener 3000 libre para la API de esta guía: cambiar únicamente `PORT` no garantiza una configuración coherente con el mapeo actual de Compose.

## 4. Iniciar API y base de datos

```powershell
docker compose up -d --build
docker compose ps
Invoke-RestMethod http://localhost:3000/salud
```

Esperar a que PostgreSQL esté saludable y la API esté en ejecución. El endpoint debe devolver `estado` y `base_datos` con valor `ok`. Si falla, revisar:

```powershell
docker compose logs --tail 80 db api
```

No compartir registros que contengan secretos. No continuar con los datos de prueba si los servicios no están disponibles.

Compose inicializa `db/init/` solo cuando el volumen de base de datos está vacío. Una instalación existente requiere revisar las migraciones de `db/actualizaciones/` con el responsable técnico; no ejecutarlas todas a ciegas.

## 5. Cargar datos sintéticos en una base nueva y descartable

**Este paso borra y recarga datos de prueba. No ejecutarlo en una base que contenga trabajo que deba conservarse.**

Desde `backend/`, con los nombres de base y propietario indicados en el paso 3:

```powershell
docker compose cp ./db/dev/datos_prueba.sql db:/tmp/datos_prueba.sql
docker compose exec -T db psql -X -U plagesetic_owner -d plagesetic -v ON_ERROR_STOP=1 -f /tmp/datos_prueba.sql
```

Comprobar que no aparezcan errores y que la transacción termine con `6af4733f56f325eaedd45c0186dbfcbe5a7dcf44`. Se usa `cp` y `-f` porque la redirección `< archivo.sql` de ejemplos Bash no funciona de la misma manera en PowerShell.

Si se cambiaron `POSTGRES_USER` o `POSTGRES_DB`, sustituir los argumentos `-U` y `-d` por los valores configurados. No usar el usuario restringido de la aplicación para esta carga.

`datos_demo.sql` es opcional para escenarios específicos de la demo, no necesario para comprobar la instalación básica. Revisar sus requisitos y el historial de la actividad 83 antes de utilizarlo.

**Vigencias:** el archivo contiene fechas fijas en cuentas, membresías, protocolos y autorizaciones. Un permiso vencido puede producir un rechazo legítimo aunque la instalación esté correcta. Registrar el caso y pedir al responsable que actualice los datos sintéticos; no desactivar los controles de vigencia.

## 6. Preparar las cuentas y el segundo factor

```powershell
docker compose exec api node scripts/usuarios-prueba.js
```

Este script prepara las cuentas `@uxlab.test` existentes, modifica sus contraseñas y regenera los códigos de recuperación. No crea los usuarios si falta la carga SQL. Su salida contiene información de acceso de prueba: no incorporarla a capturas públicas.

Para la primera comprobación usar `test_investigador@uxlab.test`, con la contraseña sintética definida por el script: `Plagesetic.2026`. Esta contraseña pública es exclusivamente para un entorno local de prueba.

Obtener el código de seis dígitos de esa cuenta:

```powershell
docker compose exec api node scripts/codigo-totp.js test_investigador@uxlab.test
```

Usarlo enseguida. También se puede configurar el autenticador con el secreto de prueba o usar el celular simulado de la interfaz. Estos mecanismos de demostración no sustituyen la configuración segura de cuentas reales.

## 7. Levantar la interfaz

Abrir otra terminal en la raíz del proyecto:

```powershell
Set-Location frontend
node demo-flujo.js
```

Mantener la terminal abierta. Entrar a `http://localhost:8080`, ingresar con la cuenta del paso anterior y completar el segundo factor. No abrir `prototipo.html` directamente: el servidor local carga la integración y reenvía `/api` al backend.

El frontend no requiere `npm install`: este servidor utiliza módulos incluidos en Node.js. Su configuración predeterminada es interfaz 8080, API `http://localhost:3000` y escucha `127.0.0.1`.

## 8. Comprobación mínima

- API y base de datos responden en `/salud`.
- La página abre en el puerto 8080.
- La cuenta permite entrar con contraseña y segundo factor.
- Mis estudios carga desde la API; comprobar un estudio al que la cuenta tenga membresía vigente.
- Registrar cualquier rechazo o mensaje inesperado, el paso y la captura sin secretos.

Esto comprueba el arranque básico. No certifica todos los roles, flujos, medidas de seguridad ni una puesta en producción.

## 9. Problemas comunes

| Problema | Qué revisar |
|---|---|
| Docker no conecta o está apagado | Abrir Docker Desktop y esperar «Engine running». |
| `no configuration file provided` | Ejecutar desde `backend/`, comprobando que exista `docker-compose.yml`. |
| Puerto 5432 ocupado | Configurar `DB_PUERTO_HOST=5433`; no cambiar el puerto interno `DB_PORT`. |
| Puerto 3000 u 8080 ocupado | Identificar y detener solo el servicio local que se pueda cerrar; no terminar procesos desconocidos. |
| Faltan variables o credenciales de base incorrectas | Revisar `.env`, su extensión y si el volumen fue creado con otras contraseñas. |
| No hay usuarios de prueba | Verificar que la carga SQL finalizó antes de ejecutar `usuarios-prueba.js`. |
| «Demasiados intentos» | Dejar de reintentar, esperar la ventana de bloqueo y verificar cuenta/clave/código; no desactivar el límite. |
| Código MFA incorrecto | Generar uno nuevo para la misma cuenta y comprobar fecha y hora de Windows y contenedores. |
| Reloj desfasado después de suspender Windows | Guardar trabajo y detener servicios; cerrar Docker Desktop, ejecutar `wsl --shutdown` y volver a abrir Docker. Esto detiene también otras sesiones WSL. |
| Acceso denegado a un estudio | Revisar rol, membresía, permisos y fechas de vigencia; no implica por sí solo un fallo de instalación. |
| `npm.ps1` bloqueado en PowerShell | Usar `npm.cmd` para los comandos npm; no es necesario desactivar políticas del equipo. |

## 10. Detener o eliminar el entorno

Detener el frontend con `Ctrl+C`. Desde `backend/`, detener contenedores conservando los datos:

```powershell
docker compose down
```

**Solo para eliminar una instalación local descartable:** el siguiente comando borra tanto los datos de PostgreSQL como los archivos subidos en los volúmenes de este proyecto Compose. Comprobar antes que no se necesita conservar ninguno.

```powershell
docker compose down -v
Remove-Item .env
```

No se ejecutó esta limpieza durante la preparación documental. Si se usó un nombre de proyecto `-p`, usar el mismo nombre para detenerlo o eliminarlo; no mezclar proyectos.

## 11. Validación de Felipe — pendiente

Completar después de ejecutar la guía sin ayuda del equipo:

| Dato | Resultado |
|---|---|
| Responsable y fecha | Pendiente |
| Rama y commit instalado | Pendiente |
| Windows, Node.js, Docker Desktop y Compose | Pendiente |
| Computador sin instalación previa | Pendiente de confirmar |
| Hora inicial, final y duración | Pendiente |
| Salud API/base de datos | Pendiente |
| Interfaz, ingreso y MFA | Pendiente |
| Consulta de estudios | Pendiente |
| Errores, paso afectado y evidencias | Pendiente |
| Correcciones realizadas por Catalina | Pendiente |
| Nueva comprobación y conclusión | Pendiente |

El cierre requiere resultados reales, corrección de los problemas detectados y revisión del líder. Conservar capturas sin contraseñas, tokens, códigos MFA ni contenido de `.env`.
