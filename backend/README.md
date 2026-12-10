# plaGesEtic · Backend

API de plaGesEtic en Node.js 20 + Express y PostgreSQL 16. Aquí se explica cómo levantar, configurar, probar y mantener el backend.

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

Si se configuró `DB_PUERTO_HOST=5433`, usar 5433 en la variable de esta terminal. Utilizar solo una base de desarrollo: esta prueba inserta auditoría persistente.

## Documentación relacionada

- [Instalación paso a paso](../docs/instalacion.md).
- [Interfaz](../frontend/README.md).
- [Decisiones de arquitectura](../docs/decisiones/README.md).
- [Controles de seguridad](../docs/seguridad/controles.md).
