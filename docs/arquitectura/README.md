# Documentación técnica del MVP — plaGesEtic

Cómo está armado el sistema, cómo se configura, qué controles de seguridad tiene y cómo se prueba. Describe el código de `develop` al 02/12/2026 (Act. 92). Para instalarlo paso a paso en Windows, ver la guía de instalación; para las rutas de la API, el [Catálogo de Endpoints v4.0](../especificacion-tecnica/Catalogo_Endpoints_API_plaGesEtic_v4_0.md).

## 1. Arquitectura

### 1.1. Contexto (C4 nivel 1)

plaGesEtic es una aplicación web para el Observatorio UX de la UTEM. La usan seis roles: **Director**, **Investigador**, **Asistente**, **Estudiante**, **Invitado** y **Soporte**. Los participantes de los estudios **no tienen cuenta**: el equipo los registra y trabaja con ellos por un código seudónimo (P-).

El sistema no se conecta con sistemas externos de la universidad. La aprobación del Comité de Ética (CEC) se registra a mano, con su evidencia (ADR-002 D27).

### 1.2. Contenedores (C4 nivel 2)

| Contenedor | Tecnología | Qué hace |
| --- | --- | --- |
| Página web | HTML, CSS y JavaScript sin framework (`frontend/`) | Las pantallas de cada rol. Guarda la sesión solo en la memoria de la pestaña, así que cada pestaña es una sesión distinta y al recargar se cierra. |
| API | Node.js 20 + Express (`backend/`), puerto 3000 | Reglas de negocio, permisos, cifrado de datos personales y auditoría. Es la única que habla con la base. |
| Base de datos | PostgreSQL 16, en Docker | Cuatro esquemas separados (sección 1.4). |
| Almacenamiento de archivos | Volumen de Docker (`ALMACENAMIENTO_DIR`, en Docker `/app/almacenamiento`) | PDF de consentimiento, evidencias firmadas y evidencias del CEC. La base guarda solo la ruta y la huella SHA-256; la API nunca devuelve la ruta. |

En desarrollo, `docker compose up -d --build` levanta la base y la API; la página se sirve con `node demo-flujo.js` (puerto 8080).

### 1.3. Componentes del backend (C4 nivel 3)

Diagrama: [C4 nivel 3 del backend](../diagramas/c4/C4_Nivel3_Backend_plaGesEtic.svg) (fuente editable en `diagramas/c4/`).

Cada petición pasa por las mismas capas, en este orden:

```
cabeceras de seguridad y CORS
└─ auditoría: arma la fila al entrar y la inserta al terminar (también en 401 y 403)
   ├─ /salud y /auth/*: públicas
   └─ autenticación: JWT + sesión vigente + cuenta activa ............ 401
      └─ filtro de privacidad: revisa toda respuesta JSON
         └─ control de acceso: permiso del rol + permiso en el estudio .. 403
            └─ controlador → servicio (reglas) → repositorio (SQL)
manejador de errores: formato común, sin detalles internos
```

| Carpeta (`backend/src/`) | Responsabilidad |
| --- | --- |
| `routes/` | Declara cada ruta con su recurso, acción y permiso en el estudio. |
| `middlewares/` | Seguridad, auditoría, autenticación, control de acceso, filtro de privacidad, subida de archivos y límite de intentos. |
| `controllers/` | Leen la petición y llaman al servicio. No tienen reglas. |
| `services/` | Reglas de negocio: estados del estudio, consentimiento vigente, reinscripción, aprobación del CEC, exportaciones. |
| `repositories/` | Consultas SQL con parámetros (nunca se concatenan valores del usuario). |
| `utils/` | Cifrado, TOTP, códigos aleatorios, validación de RUT y almacenamiento. |

### 1.4. Datos

| Esquema | Qué guarda | Quién lo lee |
| --- | --- | --- |
| `identity_schema` | Identidad de la persona (RUT, nombre, correo, teléfono), **cifrada**, y su UX Lab ID. | Solo la API, y solo por dos vías auditadas: contacto y desenmascarar (ADR-002 D12). |
| `ethics_schema` | Aprobaciones del CEC, documentos y eventos de consentimiento y asentimiento. | API. Los eventos de consentimiento no se pueden modificar ni borrar. |
| `research_schema` | Estudios, participaciones (código P-), exportaciones. | API. Nunca contiene datos personales. |
| `security_schema` | Usuarios, roles, permisos, membresías, sesiones y auditoría. | API. La auditoría es de solo inserción. |

Modelo completo: [DER v3 y diccionario v3.1](../modelo-datos/README.md), con las reglas agregadas después (como la de una sola participación activa por persona y estudio).

## 2. Configuración (variables de entorno)

Van en `backend/.env`, que **nunca se sube al repositorio**. El modelo es `backend/.env.example`.

| Variable | Para qué sirve | Obligatoria |
| --- | --- | --- |
| `NODE_ENV` | `development` o `production`. En producción la API se niega a arrancar con secretos de ejemplo. | No (por defecto `development`) |
| `PORT` | Puerto de la API. | No (3000) |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | Base y usuario **dueño** del esquema. Solo los usa Docker para crear la base. | Sí, con Docker |
| `DB_PUERTO_HOST` | Puerto de la base en el computador, si el 5432 ya está ocupado. | No (5432) |
| `DB_HOST`, `DB_PORT`, `DB_NAME` | Dónde está la base. Con Docker, `DB_HOST=db` y `DB_PORT=5432`. | Sí |
| `DB_USER`, `DB_PASSWORD` | Usuario de la **aplicación**. No es dueño de las tablas y no puede hacer UPDATE ni DELETE en la auditoría ni en los eventos de consentimiento. | Sí |
| `JWT_SECRET` | Firma de las sesiones. En producción: propio y de al menos 32 caracteres. | Sí en producción |
| `JWT_EXPIRA_EN` | Se lee en la configuración, pero **hoy no tiene efecto**: la sesión dura como máximo 8 horas, fijo en el código. | No |
| `CLAVE_CIFRADO` | 32 bytes en base64 para cifrar los datos personales. En producción: propia. | Sí en producción |
| `ALMACENAMIENTO_DIR` | Carpeta de los archivos subidos. Docker ya la fija. | No |
| `ORIGEN_PERMITIDO` | Dirección de la página que puede llamar a la API desde el navegador (CORS). | Sí, para usar la página |

Para generar los secretos de producción:

```
node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"   # JWT_SECRET
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"   # CLAVE_CIFRADO
```

Si se pierde `CLAVE_CIFRADO`, los datos personales ya guardados **no se pueden recuperar**. Guárdala fuera del servidor.

## 3. Controles de seguridad

| Control | Cómo funciona | Dónde está |
| --- | --- | --- |
| **Cifrado de datos personales** | RUT, nombre, correo y teléfono se guardan cifrados con AES-256-GCM (vector aleatorio en cada cifrado; si alguien altera el dato, descifrar falla). Para buscar sin descifrar se guarda una huella HMAC-SHA-256. Las claves de cifrado y de huella se derivan por separado de `CLAVE_CIFRADO`. | `utils/cifrado.js` |
| **Contraseñas** | Se guardan con Argon2. Mínimo 12 caracteres. Un error de correo, contraseña o cuenta inactiva responde siempre lo mismo, para no revelar cuál falló. Las cuentas nuevas reciben una contraseña temporal y deben cambiarla al entrar. | `services/authService.js` |
| **Segundo factor (MFA)** | Obligatorio para todos. Códigos TOTP de 6 dígitos (RFC 6238, compatibles con Google o Microsoft Authenticator), con tolerancia de ±30 segundos. Al activarlo se entregan 10 códigos de recuperación, que se muestran una sola vez. | `utils/totp.js`, `services/authService.js` |
| **Sesiones** | JWT firmado con HS256 y, además, una fila en `sesion_usuario`: cerrar sesión la invalida aunque el JWT siga vigente. Expira tras 30 minutos sin actividad o 8 horas como máximo. | `middlewares/autenticacion.js` |
| **Límite de intentos** | 20 peticiones por minuto por IP en el ingreso y el MFA (429). Después de 5 fallos en 15 minutos, la cuenta espera 15 minutos. | `middlewares/limiteSolicitudes.js`, `services/authService.js` |
| **Control de acceso** | Doble revisión: el rol debe tener el permiso en la tabla `permiso`, y en rutas de un estudio la membresía debe tener el permiso del estudio (consultar, cargar, modificar, descargar o exportar). | `middlewares/controlAcceso.js` |
| **Filtro de privacidad** | Revisa toda respuesta JSON y quita los campos de identidad (RUT, nombre, correo, teléfono, fecha de nacimiento y sus versiones cifradas), además de secretos de autenticación y rutas de archivos, en cualquier nivel. Solo las rutas de contacto y desenmascarar tienen excepciones declaradas. | `middlewares/filtroPrivacidad.js` |
| **Auditoría encadenada** | Toda petición deja una fila, también los rechazos 401 y 403. La tabla es de solo inserción (triggers que impiden UPDATE, DELETE y TRUNCATE) y cada fila guarda la huella de la anterior: si alguien altera una fila por fuera, la cadena se rompe. En acciones sensibles (contacto, desenmascarar, descargar una exportación y exportar la auditoría) la fila se inserta **antes** de entregar los datos; si falla, no se entregan (503). | `middlewares/auditoria.js`, `db/init/02_restricciones_der_v3.sql`, `scripts/verificar-auditoria.js` |
| **Archivos** | Solo PDF, JPEG o PNG según el tipo, de hasta 10 MB, revisando el contenido y no solo la extensión. Se guarda la huella SHA-256. | `middlewares/subidaArchivo.js`, `utils/almacenamiento.js` |
| **Cabeceras y CORS** | `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, una política de contenido restrictiva y sin `X-Powered-By`. CORS acepta un solo origen (`ORIGEN_PERMITIDO`). | `middlewares/seguridad.js` |
| **Secretos en producción** | La API no arranca en producción si `JWT_SECRET` o `CLAVE_CIFRADO` faltan o tienen el valor de ejemplo. | `config/index.js` |

El seguimiento de los controles de la Act. 74 frente a la tabla 7.15 está en [`seguridad/controles.md`](../seguridad/controles.md).

**Verificar la cadena de auditoría**, desde `backend`, con la API levantada:

```
docker compose exec api node scripts/verificar-auditoria.js
```

Informa la primera fila alterada o el primer salto de la cadena, si los hay.

## 4. Pruebas automáticas

Están en `backend/test/` y usan el corredor de pruebas de Node (`node --test`), sin dependencias extra. Usan una base simulada, así que no necesitan PostgreSQL.

| Forma | Comando |
| --- | --- |
| En el computador, con Node instalado y las dependencias del backend | `npm test` (desde `backend`) |
| Dentro del contenedor, sin instalar nada | `docker compose cp test api:/app/test` y luego `docker compose exec -e NODE_ENV=development api node --test` |
| Incluyendo la prueba contra PostgreSQL real (UPDATE y DELETE sobre la auditoría deben fallar) | `TEST_BD_REAL=1 node --env-file=.env --test`, solo en una base de desarrollo: inserta una fila que no se puede borrar |

La imagen de Docker no incluye la carpeta `test`, por eso hay que copiarla antes. Va con `NODE_ENV=development` porque en producción las pruebas de cifrado fallan a propósito: usan la clave de ejemplo.

Resultado esperado en `develop` al 02/12/2026: **166 pruebas, 164 correctas, 0 fallos**, 1 omitida (la de PostgreSQL real) y 1 pendiente marcada como TODO.

Qué cubren, entre otras: 401 y 403, fila de auditoría en éxito y rechazo, respuestas sin datos personales (barrido con una persona «canario»), cifrado y huellas, TOTP con los vectores del RFC 6238, códigos aleatorios, transiciones de consentimiento, exportación desidentificada, aprobación del CEC, permisos del equipo y secretos de producción.
