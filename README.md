# plaGesEtic

Plataforma de Gestión Ética de Participantes y Datos de Investigación del Observatorio UX / UXLab UTEM. El MVP reúne estudios, participantes, consentimientos y operaciones de acceso a datos con permisos y trazabilidad.

## Estado y alcance

Documentación de la actividad 92. La base de revisión es `develop`, commit `6af4733f56f325eaedd45c0186dbfcbe5a7dcf44`. La revisión del código no equivale a una instalación validada ni al cierre de todas las actividades. Los ensayos y la demostración utilizan exclusivamente datos sintéticos.

## Tecnologías implementadas

| Componente | Tecnología |
|---|---|
| Interfaz | HTML, CSS y JavaScript; prototipo servido por Node.js |
| API | Node.js 20 y Express |
| Base de datos | PostgreSQL 16 |
| Entorno local | Docker Compose para API y base de datos |

El servidor de demostración del frontend es para desarrollo y rechaza el modo de producción. Esta documentación no constituye una guía de despliegue productivo.

## Roles

El acceso efectivo depende del permiso de rol, la membresía en el estudio y, cuando corresponde, una autorización especial. Tener un rol no da acceso automático a todos los estudios.

| Rol | Función general |
|---|---|
| Director | Supervisión y operaciones de administración y autorización según permisos. |
| Investigador | Gestión y seguimiento de los estudios a los que tiene acceso. |
| Asistente | Apoyo en los estudios según su membresía y permisos. |
| Estudiante | Participación en tareas del estudio y solicitudes de datos autorizadas. |
| Invitado | Consulta limitada al acceso concedido. |
| Soporte | Apoyo técnico y gestión de acceso según permisos, sin acceso general a identidades. |

Consultar las rutas y controles del servidor para determinar qué operación puede realizar cada cuenta.

## Organización

| Carpeta | Contenido |
|---|---|
| `backend/` | API, configuración Docker, scripts SQL, utilidades y pruebas. |
| `frontend/` | Pantallas, integración con la API y servidor local. |
| `docs/` | Arquitectura, decisiones, guías, documentación API y evidencias. |

## Primera instalación

Seguir la [guía de instalación para Windows](docs/instalacion.md). Explica cómo configurar el entorno, generar claves, iniciar Docker, cargar datos sintéticos y entrar con segundo factor.

Para un entorno **ya configurado**, desde la raíz:

```powershell
Set-Location backend
docker compose up -d --build
```

En otra terminal, desde la raíz:

```powershell
Set-Location frontend
node demo-flujo.js
```

Abrir `http://localhost:8080`. La API escucha en `http://localhost:3000`; comprobar su conexión a PostgreSQL en `/salud`. No abrir el HTML directamente.

## Documentación

- [Backend: configuración y mantenimiento](backend/README.md).
- [Frontend: pantallas e integración](frontend/README.md).
- [Índice de documentación](docs/README.md).
- [Índice de decisiones ADR](docs/decisiones/README.md).
- [Arquitectura](docs/arquitectura/README.md).
- [Manual disponible: aprobación CEC y pedidos de datos](docs/manual-usuario/act93-cec-pedidos.md). Es una parte del manual de la actividad 93, no el manual completo.

El Catálogo v4.0 y los ADR actualizados se preparan en `docs/act92-documentacion`. Revisar su integración y vigencia antes de utilizarlos como documentación final.

## Pruebas

Desde la raíz, para el frontend:

```powershell
node --test frontend/test/*.test.js
```

Para el backend, consultar su README. Los resultados deben registrar el commit probado, el entorno y las evidencias; no se deduce la aprobación por la sola existencia de pruebas.

## Privacidad y configuración

No subir `.env`, claves generadas, tokens, secretos MFA ni códigos de recuperación. Las cuentas `@uxlab.test` y sus credenciales son exclusivamente de desarrollo. No introducir datos personales reales en la demostración.

## Pendiente para cerrar la actividad 92

- Felipe debe instalar el sistema siguiendo únicamente la guía en un computador limpio y registrar errores y duración.
- Catalina debe incorporar las observaciones de esa prueba.
- El líder debe revisar documentación y Catálogo contra el código actualizado, y abrir el PR hacia `develop`.
- Incorporar las rutas de las tandas restantes de la actividad 91 según el plan del equipo.
