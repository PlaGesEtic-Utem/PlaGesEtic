# plaGesEtic

**Plataforma de Gestión Ética de Participantes y Datos de Investigación** del Observatorio UX / UX Lab de la Universidad Tecnológica Metropolitana (UTEM).

plaGesEtic reemplaza las planillas y carpetas con que el laboratorio gestionaba sus estudios. Reúne en un solo lugar los estudios, la aprobación del Comité Ético Científico (CEC), los participantes, sus consentimientos y los pedidos de datos para análisis, y protege la identidad de cada persona desde el diseño.

Proyecto Empresa de la asignatura Gestión de Proyectos Informáticos (sección 302, segundo semestre de 2026). MVP entregado el 10 de diciembre de 2026.

![Inicio del Investigador](docs/img/inicio-investigador.png)

## Qué hace

- **Estudios:** se crean en borrador y solo se activan con una aprobación del CEC vigente, registrada con su evidencia.
- **Participantes:** se inscriben con RUT obligatorio y reciben un código seudónimo distinto en cada estudio (P-).
- **Consentimientos:** cada decisión queda con la versión del documento y la evidencia firmada. Se puede reconsentir ante una versión nueva y retirarse en cualquier momento.
- **Pedidos de datos:** el Estudiante pide, el Investigador aprueba y se descarga un ZIP sin nombres, RUT ni contactos, con códigos nuevos (E-).
- **Acceso excepcional a la identidad:** solo el Director, o el Investigador con un permiso especial aprobado por el Director, y siempre con justificación.
- **Registro de actividad:** cada acción queda en una bitácora encadenada con huellas, que no se puede modificar.

## Seguridad y privacidad

| Medida | Cómo se aplica |
|---|---|
| Separación de la identidad | La identidad vive en un esquema propio; el resto del sistema solo conoce códigos. |
| Cifrado | Datos personales cifrados con AES-256-GCM; búsqueda por huella HMAC sin descifrar. |
| Ingreso | Contraseña con Argon2id y verificación en dos pasos (TOTP) con códigos de recuperación. |
| Control de acceso | Permisos por rol y por estudio (membresías con cinco permisos y fecha de término). |
| Filtro de privacidad | Ninguna respuesta de la API incluye datos personales, salvo en las rutas autorizadas. |
| Auditoría | Bitácora de solo inserción con cadena de huellas SHA-256. |
| Base de datos | La API usa un usuario con permisos mínimos y no puede borrar la auditoría. |

## Tecnologías

| Capa | Tecnología |
|---|---|
| Interfaz | HTML, CSS y JavaScript, sin framework |
| API | Node.js 20 y Express 4 |
| Base de datos | PostgreSQL 16 (4 esquemas, 22 tablas) |
| Entorno | Docker y Docker Compose |
| Pruebas | `node:test` y GitHub Actions |

## Roles

| Rol | Qué hace |
|---|---|
| Director | Supervisa todos los estudios, administra cuentas, aprueba permisos especiales, cierra estudios y revisa la auditoría. |
| Investigador | Crea sus estudios, registra el CEC, arma su equipo, inscribe participantes y aprueba pedidos de datos. |
| Asistente | Inscribe participantes y registra consentimientos, retiros y reconsentimientos. |
| Estudiante | Consulta sus estudios con códigos y pide datos desidentificados. |
| Invitado | Lee la información del estudio al que fue invitado, hasta la fecha de término de su cuenta. |
| Soporte | Crea, bloquea y recupera cuentas. No ve datos de participantes. |

## Probarlo en tu equipo

Requisitos: Docker Desktop en ejecución, Node.js 20 y Git. La guía completa para Windows está en [docs/instalacion.md](docs/instalacion.md).

```powershell
git clone https://github.com/PlaGesEtic-Utem/PlaGesEtic.git
cd PlaGesEtic/backend
copy .env.example .env          # luego cambia las contraseñas y claves del .env
docker compose up -d --build
```

Cargar los datos sintéticos y dejar listas las cuentas de prueba:

```powershell
docker compose cp ./db/dev/datos_prueba.sql db:/tmp/datos_prueba.sql
docker compose exec -T db psql -X -U plagesetic_owner -d plagesetic -v ON_ERROR_STOP=1 -f /tmp/datos_prueba.sql
docker compose exec api node scripts/usuarios-prueba.js
```

En otra terminal, desde la raíz del proyecto:

```powershell
cd frontend
node demo-flujo.js
```

Abrir <http://localhost:8080>. La API responde en <http://localhost:3000/salud>.

### Cuentas de prueba

Todas usan la contraseña `Plagesetic.2026`. El código de 6 dígitos se obtiene con:

```powershell
docker compose exec api node scripts/codigo-totp.js test_investigador@uxlab.test
```

| Rol | Correo |
|---|---|
| Director | `test_director@uxlab.test` |
| Investigador | `test_investigador@uxlab.test` |
| Asistente | `test_asistente@uxlab.test` |
| Estudiante | `test_estudiante@uxlab.test` |
| Invitado | `test_invitado@uxlab.test` |
| Soporte | `test_soporte@uxlab.test` |

Estas cuentas y datos son ficticios y sirven solo en un entorno local. Nunca uses datos reales para probar.

## Pruebas

```powershell
npm ci --prefix backend
npm test --prefix backend
node --test frontend/test/*.test.js
```

GitHub Actions ejecuta las pruebas en cada push y Pull Request hacia `develop` y `main`, incluidas las pruebas de integración con una base PostgreSQL real.

## Documentación

| Documento | Para quién |
|---|---|
| [Informe Final](docs/entrega/Informe_Final_plaGesEtic.pdf) | Contexto, gestión del proyecto, costos, resultados y recomendaciones. |
| [Informe Técnico](docs/entrega/Informe_Tecnico_plaGesEtic.pdf) | Arquitectura, modelo de datos, endpoints, seguridad y pruebas. |
| [Manual de Usuario](docs/entrega/Manual_Usuario_plaGesEtic.pdf) | Uso de la plataforma según cada rol. |
| [Guía de instalación](docs/instalacion.md) | Instalación local paso a paso en Windows. |
| [Decisiones de arquitectura (ADR)](docs/decisiones/README.md) | Por qué se eligió cada solución. |
| [Catálogo de endpoints](docs/especificacion-tecnica/Catalogo_Endpoints_API_plaGesEtic_v4_0.md) | Rutas de la API, permisos y respuestas. |

## Estructura

| Carpeta | Contenido |
|---|---|
| `backend/` | API (rutas, middlewares, controladores, servicios y repositorios), scripts SQL, scripts de apoyo y pruebas. |
| `frontend/` | Interfaz, conexión con la API y servidor local de la interfaz. |
| `docs/` | Informes, manual, arquitectura, decisiones, catálogo de la API y evidencias de pruebas. |

## Limitaciones conocidas

- El módulo de archivos de investigación (audio, video y sensores) no está implementado.
- El plazo de retención de datos y el dominio de envío del correo de acceso están pendientes de definición del UX Lab.
- La clave de cifrado requiere custodia y rotación antes de un despliegue institucional.

El detalle y las recomendaciones están en el Informe Técnico, capítulo 11.

## Equipo

Grupo 1 · Gestión de Proyectos Informáticos · UTEM

| Integrante | Rol |
|---|---|
| Benjamín Barrientos | Líder del proyecto |
| Benjamín Arias | Desarrollador |
| Felipe Cruz | Investigador |
| Catalina Araniz | Documentadora |

Profesor: Eduardo Osorio Venegas · Cliente: Observatorio UX / UX Lab UTEM (Prof. Ronald Méndez).
