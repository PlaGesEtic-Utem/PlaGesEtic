# Actividad 97 — Inventario de fuentes y evidencias para el Informe Final

**Proyecto:** PlaGesEtic — Observatorio UX / UX Lab UTEM
**Fecha de preparación:** 4 de diciembre de 2026
**Rama:** `feature/act97-informe-arias`
**Base inicial:** `develop` en `b9876de`
**Estado:** insumo documental preliminar; no constituye el Informe Final aprobado.

## 1. Propósito

Organizar las fuentes disponibles en el repositorio para facilitar la consolidación del Informe Final del MVP.

Distinguir expresamente entre:
- documentación del diseño;
- funcionalidades implementadas;
- pruebas ejecutadas;
- hallazgos y limitaciones;
- validaciones y evidencias aún pendientes.

No se infieren resultados ni aprobaciones a partir de la existencia de archivos o funcionalidades.

## 2. Presentación del proyecto

**Fuente principal:**
[README general](../../README.md).

PlaGesEtic es un MVP para apoyar la gestión de estudios del Observatorio UX / UX Lab de la UTEM.

Incluye gestión de participantes, consentimientos y datos de investigación, considerando privacidad desde el diseño y seudonimización.

La documentación lo presenta como una aplicación cliente-servidor con frontend, backend y base de datos.

**Pendiente:** contrastar la descripción final del alcance con la versión de entrega aprobada por el equipo.

## 3. Arquitectura y especificación técnica

**Fuentes:**
- [Wiki de arquitectura](../arquitectura/Wiki_Arquitectura_MVP_plaGesEtic.md).
- [Especificación técnica](../especificacion-tecnica/Especificacion_Tecnica_v1_0_plaGesEtic.md).
- [Controles de seguridad](../seguridad/controles.md).

Ejes para el informe:
- arquitectura del MVP y separación de componentes;
- organización y protección de datos;
- autenticación, roles y permisos;
- registro de consentimientos;
- auditoría y exportación desidentificada.

**Precaución documental:** el archivo `docs/arquitectura-definitiva.md` no contiene contenido sustantivo en la base revisada. No debe utilizarse como respaldo principal.

La existencia de documentación técnica no acredita por sí sola la ejecución completa de todos los controles.

## 4. Pruebas integrales y usabilidad

### Actividad 77 — Pruebas integrales

**Fuente:** [Reporte Act77](../pruebas/act77_reporte.md).

El reporte consolida resultados y evidencias del equipo sobre creación de estudios, participantes, consentimiento, consultas y otros escenarios.

Se documentan resultados parciales y diferencias entre la numeración del plan y la utilizada en algunas evidencias.

**Pendiente:** conciliar casos por escenario y no sumar resultados que representan situaciones distintas.

### Actividad 79 — Usabilidad

**Fuente:** [Evaluación de usabilidad Act79](../pruebas/act79_usabilidad.md).

La evaluación registrada fue heurística e interna. No debe describirse como una sesión con participantes externos.

El documento contiene una lista priorizada de problemas y criterios de usabilidad.

**Pendiente:** verificar el estado de resolución de los hallazgos y reunir pruebas funcionales actualizadas.

## 5. Verificación de funcionalidades del MVP

**Fuente:** [Verificación Act91](../pruebas/act91_verificacion.md).

La verificación del 2 de diciembre registra comprobaciones sobre:
- aprobación CEC y activación de estudios;
- reinscripción y validación de RUT;
- solicitudes de datos y descargas;
- consentimiento y reconsentimiento;
- permisos del equipo y seguridad.

La revisión también registra:
- H-17 reabierto;
- H-21 reabierto en la interfaz;
- H-20 no verificable;
- U13 pendiente;
- tres hallazgos nuevos de usabilidad.

**Precaución:** estos resultados pertenecen al entorno, fecha y commit indicados en la fuente. No deben presentarse como una aceptación final.

## 6. Documentación de usuario

**Fuente:** [Manual Act93 — CEC y pedidos de datos](../manual-usuario/act93-cec-pedidos.md).

El manual documenta:
- registro de aprobación del Comité Ético Científico;
- activación del estudio;
- creación y consulta de pedidos de datos;
- aprobación, rechazo y descarga de paquetes ZIP;
- limitaciones de acceso y privacidad.

**Alcance:** documentación de dos módulos; no sustituye por sí sola un manual integral de todos los módulos.

## 7. Prevalidación Act94

**Referencia:** [PR #71 de prevalidación Act94](https://github.com/PlaGesEtic-Utem/PlaGesEtic/pull/71).

La contribución contiene una matriz de prevalidación técnica que documenta:
- frontend: 25 pruebas aprobadas;
- backend: 164 aprobadas, 0 fallidas, 1 omitida y 1 pendiente;
- total: 189 pruebas aprobadas, sin fallos;
- revisión estática de H-17, H-21, U13 y tres hallazgos nuevos.

La prueba omitida requiere PostgreSQL real. La validación funcional y con UX Lab no se declara terminada.

**Estado en la fecha de preparación:** PR abierto, pendiente de integración a `develop`.

Esta referencia es externa a la base inicial de la rama Act97; no se presenta como un archivo ya integrado.

## 8. Pendientes de consolidación y cierre

| Área | Evidencia disponible | Pendiente |
|---|---|---|
| Alcance y arquitectura | README, Wiki y especificación | Confirmar versión final aprobada |
| Seguridad y privacidad | Documentación de controles y pruebas | Conciliar evidencias y controles pendientes |
| Pruebas integrales | Reporte Act77 | Conciliar numeraciones y resultados parciales |
| Usabilidad | Informe Act79 | Verificar cierre de hallazgos |
| Funcionalidades | Verificación Act91 | Revalidar hallazgos abiertos |
| Manual de usuario | Guía Act93 | Confirmar cobertura integral del manual |
| Prevalidación técnica | PR Act94 | Integración y pruebas funcionales pendientes |
| Validación UX Lab | No acreditada en estas fuentes | Acta, resultados y aceptación, si corresponde |
| Informe Final | Inventario preliminar Act97 | Consolidación, revisión y aprobación del equipo |

## 9. Criterios para redactar el Informe Final

1. Citar cada afirmación técnica con su fuente y versión.
2. Separar implementación, pruebas, validación y aceptación.
3. Indicar las limitaciones de las evidencias.
4. No presentar hallazgos pendientes como corregidos.
5. No atribuir a UX Lab evaluaciones internas.
6. Evitar duplicar información existente en otros documentos.
7. Incorporar resultados posteriores solo tras su verificación.
8. Solicitar revisión del equipo antes de declarar el cierre del MVP.

**Conclusión:** este inventario constituye un insumo de trazabilidad documental para la Actividad 97. El cierre del Informe Final continúa pendiente.
