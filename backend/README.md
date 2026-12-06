# plaGesEtic · Backend

API en Node.js 20 + Express y PostgreSQL 16. Documentación operativa de la actividad 92, revisada contra `develop`, commit `6af4733f56f325eaedd45c0186dbfcbe5a7dcf44`.

## Levantar el entorno

Para una primera instalación, seguir la [guía de Windows](../docs/instalacion.md), que incluye configuración de secretos, carga SQL y cuentas de prueba.

Desde `backend/`, con `.env` ya configurado:

```powershell
docker compose up -d --build
docker compose ps
Invoke-RestMethod http://localhost:3000/salud
```

`db` ejecuta PostgreSQL y `api` ejecuta el servidor. Los scripts `db/init/` se aplican solo al crear el volumen vacío. No confundir reiniciar contenedores con migrar una base existente.

## Variables de entorno

Copiar `.env.example` a `.env` solo en un entorno nuevo. El archivo `.env` es local y no se publica.

| Variable | Uso |
|---|---|
| `NODE_ENV` | `development` para la instalación y los scripts sintéticos de esta guía. |
| `PORT` | Mantener 3000 con el mapeo de puertos actual de Compose. |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | Base, propietario y contraseña usados al inicializar PostgreSQL. |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Base y usuario restringido de la aplicación. |
| `DB_HOST`, `DB_PORT` | Compose fija el host `db`; puerto interno 5432. |
| `DB_PUERTO_HOST` | Puerto publicado en Windows; permite usar 5433 si 5432 está ocupado. |
| `JWT_SECRET`, `JWT_EXPIRA_EN` | Secreto propio de firma y duración máxima configurada del token. |
| `CLAVE_CIFRADO` | Clave propia de 32 bytes en base64; conservarla mientras existan datos cifrados con ella. |
| `ORIGEN_PERMITIDO` | Origen de la interfaz; ejemplo local `http://localhost:8080`. |
| `ALMACENAMIENTO_DIR` | Compose fija `/app/almacenamiento`, persistido en volumen. |
| `DOMINIOS_PERMITIDOS` | Lista opcional separada por comas que lee la configuración; revisar su uso antes de restringir cuentas. |

En producción, la configuración rechaza secretos de ejemplo y JWT demasiado corto. El servidor frontend de demo y las utilidades de cuentas sintéticas son exclusivamente de desarrollo. Esta guía no certifica un despliegue productivo.

## Organización y datos

- `src/routes/`, `controllers/`, `services/` y `repositories/`: rutas, solicitudes, reglas de negocio y acceso SQL.
- `src/middlewares/`: autenticación, permisos, auditoría, privacidad y errores.
- `db/init/`: inicialización de una base nueva.
- `db/actualizaciones/`: cambios para bases existentes; revisar con el responsable técnico.
- `db/dev/`: datos sintéticos; la carga puede borrar registros de prueba anteriores.
- `scripts/`: preparación de cuentas, códigos de prueba y verificadores.
- `test/`: pruebas automatizadas; `pruebas/`: casos HTTP y archivos auxiliares.

El esquema actual ya incluye cambios de inicialización. No ejecutar todas las actualizaciones sobre una instalación nueva por defecto. Para una base antigua, registrar la versión de origen y aplicar únicamente las migraciones que correspondan.

## Pruebas

Desde `backend/`, instalar dependencias locales y ejecutar la suite:

```powershell
npm.cmd ci
npm.cmd test
```

La imagen de la API no copia la carpeta `test/`; no se debe asumir que `docker compose exec api npm test` ejecuta esta suite. La prueba de base real requiere configuración adicional:

```powershell
$env:DB_HOST = 'localhost'
$env:DB_PORT = '5432'
$env:TEST_BD_REAL = '1'
node --env-file=.env --test
Remove-Item Env:TEST_BD_REAL
Remove-Item Env:DB_HOST
Remove-Item Env:DB_PORT
```

Si se configuró `DB_PUERTO_HOST=5433`, usar 5433 en la variable de esta terminal. Utilizar solo una base de desarrollo: esta prueba inserta auditoría persistente. Revisar los resultados y registrar commit, entorno y evidencias; esta edición documental no ejecutó la suite ni acredita su aprobación.

## Documentación relacionada

- [Instalación paso a paso](../docs/instalacion.md).
- [Interfaz](../frontend/README.md).
- [Decisiones de arquitectura](../docs/decisiones/README.md).
- [Controles de seguridad](../docs/seguridad/controles.md).

## Historial por actividad

La siguiente copia conserva el README anterior para trazabilidad. **Es material histórico, no instrucciones operativas vigentes.** Incluye referencias a funcionalidades que entonces estaban pendientes, una demo entregada fuera del repositorio y comandos Bash con `<` que no deben copiarse en PowerShell. Para instalar hoy usar las secciones anteriores y la guía enlazada. No interpretar las marcas de «listo» del historial como una validación nueva.

### plaGesEtic · Backend base

API de plaGesEtic (Observatorio UX / UXLab UTEM) en **Node.js + Express + PostgreSQL**, con Docker (ADR-001).
Esqueleto de la Actividad N.º 42 (miércoles 07/10/2026 · Benjamín Barrientos). Rama: `feature/backend-base`.

#### Levantar el entorno

Requisitos: Docker Desktop (o Docker Engine con Compose).

```bash
cp .env.example .env          # y cambiar TODAS las contraseñas
docker compose up --build
curl http://localhost:3000/salud
### {"estado":"ok","base_datos":"ok","version":"0.1.0","fecha":"..."}
```

Esto crea dos contenedores: `db` (PostgreSQL 16, con hora de Chile) y `api` (Node 20). La API espera a que la base esté lista antes de arrancar.

La primera vez, PostgreSQL ejecuta en orden los scripts de `db/init/`:

| Script | Qué hace |
|---|---|
| `01_esquema_der_v3.sql` | 22 tablas en 4 esquemas (copia del script de la Actividad 41). |
| `02_restricciones_der_v3.sql` | NOT NULL, UNIQUE compuestos, CHECK, UUID automáticos y auditoría append-only. |
| `03_usuario_aplicacion.sh` | Crea el **usuario de la aplicación** (`DB_USER`): no es dueño de las tablas y no puede hacer UPDATE ni DELETE en `auditoria` ni en `evento_consentimiento`. |
| `04_roles_base.sql` | Los seis roles base. |
| `05_permisos_base.sql` | Permisos base de cada rol. |

Los scripts de `db/init/` corren **solo la primera vez**, con el volumen `pgdata` vacío. Para empezar de cero (borra los datos): `docker compose down -v`.

Si ya tienes PostgreSQL instalado en tu equipo, detenlo o cambia el puerto `5432` en `docker-compose.yml`, porque el contenedor usa el mismo.

Sin Docker: PostgreSQL local con los scripts anteriores (en orden), `npm install` y `npm start`, con `DB_HOST=localhost` en `.env`.

#### Variables de entorno

Se definen en `.env` (nunca se sube al repositorio; el modelo es `.env.example`).

| Variable | Para qué sirve |
|---|---|
| `NODE_ENV`, `PORT` | Modo de ejecución y puerto de la API (3000 por defecto). |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | Dueño del esquema. Solo las usa Docker para crear la base. |
| `DB_HOST`, `DB_PORT`, `DB_NAME` | Dónde está la base. Con Docker, el compose fija `DB_HOST=db`; sin Docker usa `localhost`. |
| `DB_USER`, `DB_PASSWORD` | Usuario de la aplicación, con el que se conecta el backend. Es restringido: no puede hacer UPDATE ni DELETE en `auditoria`. |
| `JWT_SECRET`, `JWT_EXPIRA_EN` | Firma y duración de la sesión. Genera un secreto propio: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`. |
| `CLAVE_CIFRADO` | Clave de 32 bytes en base64 para cifrar datos personales. La API se niega a usar la de ejemplo con `NODE_ENV=production`. |

Si falta una variable obligatoria, la API falla al arrancar.

#### Estructura

```
src/
  config/        variables de entorno (falla al arrancar si falta una obligatoria)
  db/            pool de conexiones con el usuario de la aplicación
  middlewares/   auditoria · autenticacion · controlAcceso · filtroPrivacidad · manejadorErrores
  routes/        salud (pública) · auth (pública, Act. 40) · protegidas (Act. 45 en adelante)
  controllers/   reciben la solicitud y responden
  services/      reglas de negocio
  repositories/  únicas capas que escriben SQL
  utils/         errores con formato común
db/init/         scripts de la base que Docker ejecuta la primera vez
test/            pruebas (npm test)
```

#### Cadena de middlewares (Middlewares v3)

```
/salud ─────────────────────────────────────────────── pública, sin auditoría
auditoría ─ se arma al entrar, se inserta al terminar (también 401 y 403)
  /auth/* ──────────────────────────────────────────── pública (login y MFA, Act. 40)
  autenticación ─ JWT + sesion_usuario vigente + cuenta activa ───► 401
  filtro de datos personales ─ envuelve res.json (actúa sobre la salida)
  rutas protegidas ─ controlAcceso por ruta ──────────────────────► 403
                     └─ controlador → servicio → repositorio
```

Los middlewares están implementados y cubiertos por `test/seguridad.test.js` (401, 403, auditoría, privacidad y bitácora de solo lectura). Los errores pasan por `manejadorErrores`, que les da formato común sin detalles internos.

#### Cómo proteger una ruta nueva

En `src/routes/protegidas.js`:

```js
router.get('/estudios/:idEstudio',
  marcarAuditoria('estudio', 'leer'),
  requierePermiso({ recurso: 'estudio', accion: 'leer', permisoEstudio: 'puede_consultar' }),
  estudiosController.obtener);
```

Pasos:

1. Monta el router **en `src/routes/protegidas.js`**, nunca en `index.js`: lo que se monta ahí hereda auditoría, autenticación y filtro de privacidad. Lo que se monte en `index.js` antes de `autenticacion` queda público.
2. En cada ruta, encadena `marcarAuditoria(recurso, accion)` y luego `requierePermiso({ recurso, accion })` antes del controlador. Agrega `permisoEstudio` si la ruta pertenece a un estudio (`:idEstudio`): además exige que el usuario tenga membresía en ese estudio con ese permiso.
3. El `recurso` + `accion` debe existir en la tabla de permisos y estar asignado al rol (permisos base en `db/init/05_permisos_base.sql`). Si no existe, la ruta responde 403 a todos.
4. Lanza los errores con `new ErrorApi(status, 'CODIGO', 'Mensaje')` y `next(...)`, para que salgan con el formato común.
5. Agrega pruebas siguiendo `test/seguridad.test.js`: 401 sin token, 403 sin permiso, 403 sin membresía y fila de auditoría en éxito y en rechazo.

#### Errores

Todas las respuestas de error usan el mismo formato, sin detalles internos:

```json
{ "error": { "codigo": "SIN_PERMISO", "mensaje": "No tienes permiso para esta acción." } }
```

Códigos: `SOLICITUD_INVALIDA` 400 · `NO_AUTENTICADO` 401 · `SIN_PERMISO` 403 · `NO_ENCONTRADO` 404 · `CONFLICTO` 409 · `TIPO_NO_PERMITIDO` 415 · `ERROR_INTERNO` 500 · `SERVICIO_NO_DISPONIBLE` 503.

#### Probar a mano (visual, solo desarrollo)

Mientras no esté integrado el login de la Actividad 40, se prueba con una **sesión de prueba**.

1. Instala en Visual Studio Code la extensión **REST Client** (autor: Huachao Mao).
2. Levanta todo: `docker compose up --build` (en otra terminal sigue con los pasos).
3. Carga los datos de prueba (usuarios, estudios, protocolos, documentos de consentimiento, membresías y una autorización especial de los datos sintéticos):
   ```bash
   docker compose exec -T db psql -U plagesetic_owner -d plagesetic < db/dev/datos_prueba.sql
   ```
   (Sin Docker: ejecuta `db/dev/datos_prueba.sql` en pgAdmin sobre la base `plagesetic`.)
   En Windows, si los textos con tilde se ven rotos (por ejemplo «EstrÃ©s»), carga el script con `PGCLIENTENCODING=UTF8` delante del comando `psql`.
4. Pide un token por usuario y cópialo:
   ```bash
   docker compose exec api node scripts/sesion-prueba.js test_investigador@uxlab.test
   docker compose exec api node scripts/sesion-prueba.js test_estudiante@uxlab.test
   docker compose exec api node scripts/sesion-prueba.js test_director@uxlab.test
   docker compose exec api node scripts/sesion-prueba.js test_asistente@uxlab.test
   ```
   (Sin Docker: `node scripts/sesion-prueba.js <correo>` desde la carpeta `backend`.)
5. Abre `pruebas/estudios.http`, luego `pruebas/identidades.http` y `pruebas/participaciones.http`, pega los tokens arriba y haz clic en **Send Request** sobre cada prueba.
   La respuesta (código y JSON) se abre al lado. Cada prueba dice qué resultado esperar.
6. Consentimientos (Actividad 55): `pruebas/consentimientos.http` recorre los casos CP-14 a CP-25 **en orden**
   (también necesita el token de `test_director` para revisar la auditoría). Sube los PDF ficticios de
   `pruebas/archivos/` como formularios multipart; las reglas que prueba están en el ADR-002 (D9 a D11).
7. Seudonimización (Actividad 56): `pruebas/seudonimizacion.http` recorre los casos CP-26 a CP-37 **en orden**
   (contacto del participante, desenmascarar, auditoría y códigos). Usa los tokens de los cuatro usuarios y la
   autorización `ver_identidad` de la Asistente que traen los datos de prueba. Las reglas están en el ADR-002 (D12 a D15).
   Si tu base se creó antes del 20/10, ejecuta una vez la actualización de permisos:
   ```bash
   docker compose exec -T db psql -U plagesetic_owner -d plagesetic < db/actualizaciones/act56_permisos_identidad.sql
   ```
8. Auditoría y trazabilidad (Actividad 57): `pruebas/auditoria.http` recorre los casos CP-38 a CP-49
   (historial de un dato, quién puede consultar, ingreso, registro previo de acciones sensibles, cadena de huellas,
   exportación y filtros). Algunos casos se revisan en la base: el comando va en el mismo archivo. Las reglas están
   en el ADR-002 (D16 a D19). Si tu base se creó antes del 21/10, agrega la cadena de huellas una vez:
   ```bash
   docker compose exec -T db psql -U plagesetic_owner -d plagesetic < db/actualizaciones/act57_cadena_auditoria.sql
   ```

##### Ingresar al sistema con el login real (Actividad 46)

`sesion-prueba.js` sigue sirviendo como atajo, pero el ingreso de verdad ya funciona en dos pasos:

1. Después de cargar `datos_prueba.sql`, da contraseña y segundo factor a los usuarios de prueba:
   ```bash
   docker compose exec api node scripts/usuarios-prueba.js
   ```
   Todos quedan con la contraseña **`Plagesetic.2026`**. El script imprime, por usuario, el secreto TOTP
   (se puede escribir a mano en Google Authenticator) y 3 códigos de recuperación de un solo uso.
   Hay que correrlo de nuevo cada vez que se recarga `datos_prueba.sql`.
2. Para no usar el celular, el código de 6 dígitos del momento se obtiene con:
   ```bash
   docker compose exec api node scripts/codigo-totp.js test_investigador@uxlab.test
   ```
3. Abre `pruebas/auth.http` y sigue los pasos en orden.

| Ruta | Qué hace |
|---|---|
| `POST /auth/login` | correo + contraseña → `token_temporal` (5 min, **no** es una sesión) |
| `POST /auth/login/mfa` | `token_temporal` + `codigo` (6 dígitos) **o** `codigo_recuperacion` → `token` de sesión |
| `POST /auth/logout` | cierra la sesión (con `Authorization: Bearer`) |
| `POST /auth/password` | cambia la contraseña (mínimo 12 caracteres) y quita `debe_cambiar_password` |

Reglas: errores de correo, contraseña o cuenta inactiva responden igual (`CREDENCIALES_INVALIDAS`);
5 intentos fallidos en 15 minutos bloquean ese correo o usuario (`DEMASIADOS_INTENTOS`, 429);
más de 20 pedidos por minuto desde una IP también dan 429; la sesión vence a los **30 minutos sin uso**
y nunca dura más de **8 horas**. Fuera del Alfa (Actividad 74): QR para enrolar MFA, regenerar códigos y recuperar contraseña.

Volver a cargar `datos_prueba.sql` deja la base como al inicio: también borra las personas, participaciones, consentimientos y eventos creados al probar (los archivos subidos quedan en el volumen `almacenamiento`).

**Demo en el navegador (Act. 46):** hay una página de demostración del ingreso en dos pasos que usa este backend real (con «celular simulado» y panel de pedidos a la API). **No forma parte del repositorio**: se entrega aparte (`Demo_Login_Act46.zip`, con su `LEEME`) y se corre en el puerto 8080 con la API levantada con Docker y los usuarios de prueba cargados (pasos 1 y 2 de arriba).

**Datos personales:** se cifran con la clave `CLAVE_CIFRADO` del `.env`. El valor de `.env.example` sirve solo para desarrollo; la API se niega a usarlo en producción.

`db/dev/`, `scripts/sesion-prueba.js`, `scripts/usuarios-prueba.js` y `scripts/codigo-totp.js` son **solo para desarrollo**: se niegan a correr en producción.

#### Actividad 83 — Preparación de la demo del MVP (Hito 4)

Esta sección reúne los cuatro comandos necesarios para preparar la demostración con datos sintéticos en un entorno **exclusivamente de desarrollo**. Ejecútalos desde la carpeta `backend/`, con Docker Desktop o Docker Engine + Compose instalados.

**Antes de comenzar:** crea el archivo `.env` a partir de `.env.example` y configura las contraseñas y claves de desarrollo. Usa una base de datos descartable, no una que contenga avances que quieras conservar. Para aislar esta demo se utiliza el nombre de proyecto Docker `plagesetic_hito4`; comprueba que los puertos configurados en `.env` estén disponibles.

##### Preparación en cuatro comandos (en orden)

1. **Levantar PostgreSQL y la API:**

   ```bash
   docker compose -p plagesetic_hito4 up -d --build
   ```

2. **Cargar los datos base de prueba:**

   ```bash
   docker compose -p plagesetic_hito4 exec -T db sh -c 'psql -X -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1' < db/dev/datos_prueba.sql
   ```

3. **Cargar los cuatro registros sintéticos para la demo:**

   ```bash
   docker compose -p plagesetic_hito4 exec -T db sh -c 'psql -X -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1' < db/dev/datos_demo.sql
   ```

4. **Preparar las contraseñas y los segundos factores de los usuarios de prueba:**

   ```bash
   docker compose -p plagesetic_hito4 exec -T api node scripts/usuarios-prueba.js
   ```

El paso 3 incorpora al estudio `EST-01` cuatro participaciones activas: `EXP-901`, `EXP-902`, `EXP-903` (adultos) y `EXP-904` (menor de edad). El script requiere que el estudio esté activo, con protocolo aprobado por el CEC y documento de consentimiento vigente. **No inventa identidades vinculadas, consentimientos, eventos ni exportaciones**: esos procesos se realizan a través de los flujos reales del sistema durante la demostración.

**Precauciones:**

- `datos_prueba.sql` puede restablecer o borrar datos previos del entorno de pruebas. Ejecuta los pasos **solo en una base descartable** y en el orden indicado, nunca sobre una base con avances que deban conservarse.
- `usuarios-prueba.js` actualiza las contraseñas y los secretos MFA de los usuarios `@uxlab.test` e imprime secretos TOTP y códigos de recuperación. **No publiques ni compartas su salida**. Reejecútalo solo cuando corresponda, por ejemplo después de recargar los datos base.
- Para verificar los contenedores, usa `docker compose -p plagesetic_hito4 ps`. Para el login real, sigue la sección «Ingresar al sistema con el login real (Actividad 46)».
- La preparación debe reproducirse en un **segundo computador del equipo** con una copia de la rama que contenga `db/dev/datos_demo.sql` y este README, su propio `.env` y los cuatro comandos anteriores. La prueba en el computador de desarrollo no sustituye esa comprobación.

#### Pruebas

```bash
npm test
```

Corre con una base de datos simulada, así que no necesita PostgreSQL. Cubre 401 (sin token, token inválido y sesión cerrada), 403 (sin permiso y sin membresía), fila de auditoría en éxito y en rechazo, respuestas sin datos personales y bitácora de solo lectura.

Para incluir la prueba contra PostgreSQL real (comprueba que UPDATE y DELETE sobre `auditoria` fallan), con la base levantada y el `.env` apuntando a ella:

```bash
TEST_BD_REAL=1 node --env-file=.env --test
```

Esa prueba inserta una fila en `auditoria` que no se puede borrar, así que úsala en una base de desarrollo.

#### Pendiente (fuera de este esqueleto)

| Qué | Quién · cuándo |
|---|---|
| ~~Completar los 4 middlewares~~ | Benjamín Arias · listo |
| ~~Login, MFA (TOTP) y sesiones en `routes/auth.js`~~ | Actividad 46 · listo el 11/10 |
| Ruta de contacto del participante `POST /participaciones/{id}/contacto` (ADR-002 D8) | Por asignar |
| Enrolar MFA con QR, regenerar códigos, recuperar contraseña | Actividad 74 |
| ~~`GET /auditoria` (solo Director, con filtros)~~ | Benjamín Arias · listo |
| ~~Pruebas automatizadas de 401, 403, auditoría y filtro~~ | Benjamín Arias · listo |
| ~~Rutas de estudios, identidades y participaciones~~ | Actividad 45 · listas el 10/10 |