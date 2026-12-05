# Actividad 97 — Aporte técnico para el Informe Final

**Proyecto:** PlaGesEtic — Observatorio UX / UX Lab UTEM
**Fecha:** 4 de diciembre de 2026
**Base documental:** `develop` en `b9876de`
**Estado:** borrador técnico para consolidación del equipo.

Este documento complementa el [inventario de fuentes y evidencias](act97_fuentes_evidencias_arias.md). No representa la aprobación del Informe Final ni el cierre del MVP.

## 1. Resumen técnico del proyecto

PlaGesEtic es un Producto Mínimo Viable destinado a apoyar la gestión de estudios de experiencia de usuario del Observatorio UX / UX Lab de la UTEM.

El proyecto contempla la administración de estudios, participantes, consentimientos informados y datos de investigación, con énfasis en la protección de información personal.

Su arquitectura separa la interfaz web, los servicios backend y la persistencia de datos.

**Fuente:** [README general](../../README.md).

## 2. Arquitectura del sistema

La documentación arquitectónica identifica Node.js con Express, PostgreSQL y Docker como tecnologías adoptadas para el MVP.

El diseño separa cuatro dominios de información:

| Dominio | Esquema | Responsabilidad documentada |
|---|---|---|
| Identidad | `identity_schema` | Identidad protegida y vínculos |
| Ética | `ethics_schema` | Protocolos, documentos, consentimientos y eventos |
| Investigación | `research_schema` | Estudios, participaciones, sesiones y exportaciones |
| Seguridad | `security_schema` | Usuarios, permisos, sesiones, MFA y auditoría |

La Wiki de arquitectura describe un modelo de 22 tablas y seis roles: Director, Soporte, Investigador, Asistente, Estudiante e Invitado.

Estas cifras corresponden a la versión del diseño citada, no a un nuevo recuento de la base de datos desplegada.

**Fuentes:**
- [Wiki de arquitectura](../arquitectura/Wiki_Arquitectura_MVP_plaGesEtic.md).
- [Especificación técnica](../especificacion-tecnica/Especificacion_Tecnica_v1_0_plaGesEtic.md).

## 3. Seguridad y tratamiento ético

El diseño documenta autenticación con contraseña y segundo factor, control de acceso por roles y membresías, auditoría y filtrado de datos personales.

La seudonimización permite utilizar códigos de participación en los flujos de investigación sin exponer directamente la identidad.

La consulta excepcional de identidad requiere controles de autorización y justificación. Los consentimientos están asociados a versiones documentales y eventos registrados.

La exportación desidentificada utiliza códigos independientes de los identificadores internos y restringe el acceso según el estado de consentimiento y los permisos aplicables.

**Precaución:** la descripción de estos controles no demuestra por sí sola que todos hayan sido validados en un entorno productivo.

**Fuentes:**
- [Wiki de arquitectura](../arquitectura/Wiki_Arquitectura_MVP_plaGesEtic.md).
- [Controles de seguridad](../seguridad/controles.md).
- [Verificación Act91](../pruebas/act91_verificacion.md).

## 4. Funcionalidades con evidencia de verificación

La Actividad 91, ejecutada el 2 de diciembre de 2026 sobre la versión registrada en su reporte, documentó resultados satisfactorios en los siguientes flujos:

| Área | Comportamiento documentado |
|---|---|
| Registro de participantes | Validación de RUT y prevención de duplicación activa |
| Reinscripción | Nueva participación después de un retiro |
| Aprobación CEC | Registro de evidencia y posterior activación del estudio |
| Consentimientos | Registro, nueva versión y reconsentimiento |
| Solicitudes de datos | Petición, revisión, aprobación y descarga ZIP |
| Seguridad | Pruebas relacionadas con permisos y configuración de claves |

Estos resultados pertenecen a la prueba y al entorno identificados en el reporte. No se extrapolan a otros despliegues.

**Fuente:** [Verificación Act91](../pruebas/act91_verificacion.md).

## 5. Resultados de pruebas y trazabilidad

### 5.1. Pruebas integrales — Act77

El reporte de la Actividad 77 reúne resultados de escenarios de estudios, participantes, consentimientos y exportación.

Existen casos aprobados, parciales y pendientes. También se documentaron diferencias de numeración entre el plan y los registros del equipo.

Por esta razón, no corresponde consolidar todos los registros como casos independientes aprobados.

**Fuente:** [Reporte Act77](../pruebas/act77_reporte.md).

### 5.2. Evaluación de usabilidad — Act79

La evaluación documentada fue heurística e interna, utilizando criterios de Nielsen. No acredita sesiones con usuarios externos.

Se identificaron problemas de interacción, mensajes, navegación y acceso que dieron origen a tareas posteriores de corrección.

**Fuente:** [Evaluación Act79](../pruebas/act79_usabilidad.md).

### 5.3. Prevalidación automática — Act94

La prevalidación técnica documentada en el PR #71 registró:

| Conjunto | Aprobadas | Fallidas | Omitidas | Pendientes |
|---|---:|---:|---:|---:|
| Frontend | 25 | 0 | 0 | 0 |
| Backend | 164 | 0 | 1 | 1 |
| Total | 189 | 0 | 1 | 1 |

Se verificó además la sintaxis de `frontend/flujo-real.js`.

La prueba backend omitida requiere PostgreSQL real. El caso pendiente corresponde a un TODO de la suite.

La ejecución no modificó Docker ni las bases de datos existentes.

**Fuente:** [PR #71 — Prevalidación Act94](https://github.com/PlaGesEtic-Utem/PlaGesEtic/pull/71).

## 6. Hallazgos y limitaciones pendientes

La verificación Act91 dejó H-17 y H-21 reabiertos, H-20 sin verificación y U13 pendiente, junto con tres hallazgos nuevos.

La revisión estática posterior de Act94 identificó:

- H-17: ausencia de una segunda confirmación en el flujo de retiro revisado.
- H-21: diferencia entre los cinco permisos backend y los controles disponibles en la pantalla de equipo.
- U13: necesidad de revisar la accesibilidad de las acciones de la tabla de estudios.
- Nuevo 1: visualización intermitente del archivo de evidencia; requiere reproducción.
- Nuevo 2: acceso del Estudiante a Archivos; requiere prueba con permisos reales.
- Nuevo 3: diferencia entre la ayuda de Archivos y el contenido de documentos de consentimiento.

La inspección estática no sustituye la reproducción funcional de los problemas.

Tampoco se ha acreditado, mediante las fuentes de este aporte, una aceptación final de UX Lab.

**Fuentes:**
- [Verificación Act91](../pruebas/act91_verificacion.md).
- [PR #71 — Prevalidación Act94](https://github.com/PlaGesEtic-Utem/PlaGesEtic/pull/71).

## 7. Documentación y transferencia

La Actividad 93 incorporó una guía para los módulos de aprobación CEC y pedidos de datos.

La guía contempla requisitos, pasos de uso, restricciones, estados y precauciones de privacidad.

Su cobertura se limita a esos dos módulos y debe complementar el material de usuario restante.

**Fuente:** [Manual Act93](../manual-usuario/act93-cec-pedidos.md).

## 8. Consideraciones para el cierre

Antes de declarar terminado el MVP, el equipo debe:

1. Conciliar el resultado final de los hallazgos abiertos.
2. Incorporar evidencia de pruebas funcionales y visuales pendientes.
3. Verificar los criterios de seguridad no cubiertos por las pruebas disponibles.
4. Consolidar la validación con UX Lab y su aceptación, si corresponde.
5. Comprobar que manuales, especificación y funcionalidades coincidan con la versión entregada.
6. Revisar y aprobar conjuntamente el Informe Final.

No debe presentarse la ausencia de fallos en las suites automatizadas como aceptación total del sistema.

## 9. Conclusión técnica preliminar

La documentación disponible muestra avances verificables en funcionalidades esenciales del MVP, con resultados satisfactorios en pruebas automatizadas y diversos escenarios integrales.

También persisten hallazgos de interfaz, pruebas sin ejecutar y necesidades de validación.

Por tanto, el estado respaldado por este aporte es el de un sistema con implementación y pruebas documentadas, pero cuyo cierre integral requiere evidencias adicionales y revisión del equipo.

**Estado de esta contribución:** borrador técnico para consolidación de la Actividad 97.
