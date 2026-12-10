# Actividad 94 — Matriz de prevalidación del MVP

**Proyecto:** PlaGesEtic
**Fecha:** 4 de diciembre de 2026
**Rama:** `feature/act94-validacion-arias`
**Base evaluada:** `b9876de`
**Tipo de revisión:** automatizada y estática preliminar

## 1. Objetivo

Preparar la validación final del MVP mediante la revisión de pruebas automatizadas, el seguimiento de hallazgos previos y la definición de casos pendientes.

Este documento registra únicamente comprobaciones realizadas o antecedentes expresamente identificados.

No representa una sesión de validación efectuada por UX Lab ni constituye una aprobación final del sistema.

## 2. Entorno y alcance

- Repositorio: PlaGesEtic.
- Rama de trabajo aislada para la Actividad 94.
- Código base: `develop` en `b9876de`.
- Pruebas ejecutadas desde Git Bash en Windows.
- Sin modificaciones en Docker o PostgreSQL.
- Sin cambios en archivos funcionales.
- Sin instalación de dependencias adicionales.

## 3. Resultado de las pruebas automáticas

| ID | Comprobación | Resultado | Observación |
|---|---|---|---|
| AUT-01 | Sintaxis de `frontend/flujo-real.js` | APROBADA | `node --check` terminó sin errores. |
| AUT-02 | Pruebas automáticas del frontend | APROBADA | 25 aprobadas, 0 fallidas, 0 omitidas. |
| AUT-03 | Pruebas automáticas del backend | APROBADA CON LIMITACIONES | 166 pruebas: 164 aprobadas, 0 fallidas, 1 omitida y 1 pendiente (TODO). |
| AUT-04 | Integridad del worktree | APROBADA | Git permaneció limpio después de ejecutar las pruebas. |

**Limitación:** aprobar las 25 pruebas existentes no implica que todos los hallazgos de usabilidad estén resueltos.

## 4. Seguimiento de hallazgos

Se utiliza como referencia `docs/pruebas/act91_verificacion.md`, correspondiente a la verificación del 2 de diciembre.

| Hallazgo | Resultado preliminar | Evidencia y siguiente acción |
|---|---|---|
| H-17 — Confirmación de retiro | PENDIENTE DE CORRECCIÓN | Revisión estática de `frontend/flujo-real.js`: el guardado del retiro no incluye una confirmación adicional. Reproducir en una sesión controlada antes de cerrar el hallazgo. |
| H-21 — Permisos del equipo | PENDIENTE DE CORRECCIÓN | Revisión estática: la pantalla muestra solo el permiso Consultar y solicita UUID para asignaciones. Validar la interfaz frente a los cinco permisos del backend. |
| H-20 — Aviso por falta de permiso de carga | NO VERIFICADO | Preparar una cuenta de prueba sin permiso de carga y comprobar el aviso antes de intentar la operación. |
| U13 — Acciones de la tabla de estudios | NO VERIFICADO | Revisar la visualización de acciones con diferentes resoluciones y anchos de pantalla. |
| Nuevo 1 — Nombre de evidencia seleccionada | NO VERIFICADO | Repetir selección de archivo antes y después de marcar Acepta. |
| Nuevo 2 — Acceso Estudiante a Archivos | NO VERIFICADO | Revisar la navegación con una cuenta Estudiante autorizada. |
| Nuevo 3 — Descripción de Archivos | DIFERENCIA IDENTIFICADA EN CÓDIGO | La ayuda describe archivos de sesiones y la vista real muestra documentos de consentimiento. Falta comprobación visual. |

Los resultados estáticos son indicios técnicos y deben distinguirse de las pruebas funcionales reproducidas.

### 4.1. Evidencia estática detallada

**H-17 — Confirmación del retiro**

- Archivo: `frontend/flujo-real.js`.
- `act58GuardarEvento` llama a `guardarEvento()`.
- La función envía el evento mediante `apiArchivo`.
- No se identificó una segunda confirmación dentro del flujo revisado.
- La pantalla incluye una advertencia, pero falta comprobar su comportamiento en una prueba funcional.

**H-21 — Gestión de permisos**

- Frontend: `frontend/flujo-real.js`, vista `R.c4`.
- La tabla muestra únicamente el permiso Consultar.
- La nueva asignación requiere el UUID de la cuenta.
- No se identificaron controles para modificar los otros permisos en esa pantalla.
- Backend: `backend/src/services/membresiasService.js`.
- El backend contempla cinco permisos: consultar, cargar, modificar, descargar y exportar.
- Es necesario comprobar funcionalmente la diferencia entre interfaz y backend.

**Alcance:** inspección estática sobre `b9876de`; no equivale a validación funcional con UX Lab.

---
### 4.2. Revisión estática de usabilidad

**U13 — Acciones en Mis estudios**

- `frontend/flujo-real.js` genera la tabla con una columna final de acciones.
- `frontend/prototipo.html` define desplazamiento horizontal mediante `.tw`.
- Esta estructura permite desplazarse, pero no demuestra que las acciones resulten visibles o fáciles de descubrir.
- Pendiente: probar resoluciones y anchos de pantalla, incluyendo la necesidad de desplazarse.

**Nuevo 1 — Visualización de evidencia seleccionada**

- El formulario de consentimiento utiliza un campo de archivo identificado como `ev`.
- La revisión estática no permite confirmar el problema intermitente del nombre del archivo.
- Pendiente: probar la selección de evidencia antes y después de marcar Acepta.

**Nuevo 2 — Acceso del Estudiante a Archivos**

- `frontend/prototipo.html` incluye Archivos en el menú del Estudiante.
- La pantalla conectada consulta los documentos de consentimiento del estudio.
- La autorización efectiva depende del backend; la inspección estática no reproduce la respuesta de permiso.
- Pendiente: ingresar como Estudiante autorizado y registrar la respuesta visible.

**Nuevo 3 — Descripción de la pantalla Archivos**

- La ayuda del prototipo para `d2` describe grabaciones y mediciones de sesiones.
- La implementación real de `R.d2` muestra Documentos de consentimiento.
- Se confirma una diferencia entre el texto de ayuda y el contenido implementado.
- Pendiente: observar la ayuda y la pantalla conjuntamente en el navegador.

**Alcance:** estas conclusiones corresponden a inspección estática sobre `b9876de`. No se ejecutaron nuevas pruebas funcionales.

---
## 5. Casos de validación pendientes

| Caso | Perfil | Acción | Resultado esperado | Estado |
|---|---|---|---|---|
| VAL-01 | Investigador | Registrar retiro de consentimiento | Advertencia y confirmación inequívoca antes de la operación irreversible. | PENDIENTE |
| VAL-02 | Investigador | Consultar y editar permisos de un miembro | Visualizar y modificar los cinco permisos, sujeto a autorización. | PENDIENTE |
| VAL-03 | Investigador sin permiso de carga | Intentar acceder a carga de archivos | Mensaje comprensible sobre la restricción de acceso. | PENDIENTE |
| VAL-04 | Investigador | Consultar Mis estudios | Acciones accesibles y reconocibles sin dificultades de navegación. | PENDIENTE |
| VAL-05 | Investigador | Adjuntar evidencia de consentimiento | Nombre o estado del archivo claramente visible. | PENDIENTE |
| VAL-06 | Estudiante | Abrir Archivos | Navegación y mensajes coherentes con los permisos otorgados. | PENDIENTE |
| VAL-07 | Investigador y Estudiante | Consultar Archivos | Textos de ayuda acordes con la funcionalidad disponible. | PENDIENTE |
| VAL-08 | Investigador | Registrar aprobación CEC y activar estudio sintético | Registro, vigencia y activación controlada. | PENDIENTE |
| VAL-09 | Estudiante e Investigador | Solicitar, aprobar y descargar datos sintéticos | Flujo completo y ZIP desidentificado según permisos. | PENDIENTE |

Los casos VAL-08 y VAL-09 cuentan con antecedentes positivos en la Act91; aquí se mantienen pendientes porque todavía no se han repetido durante la Act94.

## 6. Evidencias y limitaciones

### Evidencia disponible

- Salida de `node --check frontend/flujo-real.js`: ejecución satisfactoria.
- Salida de `node --test frontend/test/*.test.js`: 25 pruebas aprobadas.
- Salida de las pruebas backend: 166 pruebas, 164 aprobadas, 0 fallidas, 1 omitida y 1 TODO.
- Backend ejecutado con `TEST_BD_REAL=0`, utilizando dependencias existentes de otro worktree mediante `NODE_PATH`.
- No se modificaron Docker, PostgreSQL ni los archivos funcionales del repositorio.
- Inspección estática de los flujos de retiro y gestión de equipo.
- Antecedentes de `docs/pruebas/act91_verificacion.md`.

### Evidencia aún no generada

- Ejecución de la prueba backend que requiere PostgreSQL real, omitida intencionalmente en esta revisión.
- Capturas de nuevas pruebas funcionales.
- Validación con participantes o representantes de UX Lab.
- Acta de conformidad o aceptación final.

## 7. Próximas acciones

1. Planificar la prueba backend omitida contra PostgreSQL en una instancia aislada y autorizada, sin utilizar las bases de datos existentes.
2. Reproducir los hallazgos pendientes con cuentas y datos sintéticos.
3. Registrar resultados observados, capturas y fecha de ejecución.
4. Consolidar los hallazgos con el equipo sin duplicar incidencias.
5. Incorporar la evidencia de la validación final con UX Lab cuando se realice.

## 8. Conclusión preliminar

La comprobación automática del frontend fue satisfactoria: 25 pruebas aprobadas y sintaxis JavaScript válida.

La suite backend registró 164 pruebas aprobadas, ninguna fallida, una omitida y una pendiente (TODO), de un total de 166 pruebas.

En conjunto se aprobaron 189 pruebas y no se registraron fallos. La prueba backend que requiere PostgreSQL real no fue ejecutada.

Continúan pendientes la reproducción de hallazgos, las pruebas funcionales complementarias y la validación final con UX Lab.

**Estado de la Actividad 94: EN PROCESO.**
