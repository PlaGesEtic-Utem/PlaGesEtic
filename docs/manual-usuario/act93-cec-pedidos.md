# Manual de usuario — Aprobación CEC y pedidos de datos

**Proyecto:** plaGesEtic — Observatorio UX / UX Lab UTEM
**Actividad:** 93 — Manual de Usuario
**Módulos:** H-03 (Aprobación CEC) y H-13 (Pedidos de datos)
**Estado:** guía de los flujos integrados en el MVP de desarrollo.

## 1. Presentación

Esta guía explica cómo utilizar dos funcionalidades de plaGesEtic:

1. Registrar una aprobación del Comité Ético Científico (CEC) y activar un estudio.
2. Solicitar, revisar, aprobar, rechazar y descargar pedidos de datos.

Está destinada principalmente a Investigadores responsables y Estudiantes autorizados.

La guía describe las pantallas conectadas a la API del sistema. No sustituye las políticas institucionales de acceso, tratamiento de datos ni aprobación ética.

## 2. Requisitos para comenzar

Antes de utilizar estas funciones:

1. Ingresar a la plataforma habilitada por el equipo.
2. Iniciar sesión con una cuenta activa.
3. Completar la autenticación de segundo factor (MFA).
4. Seleccionar un estudio al cual se tenga acceso.
5. Contar con los permisos correspondientes a la operación.

Los permisos se controlan en el servidor. Que una pantalla o un botón sea visible no garantiza que el usuario esté autorizado para ejecutar una acción.

### Perfiles involucrados

| Perfil | Funciones principales |
|---|---|
| Investigador autorizado | Registrar aprobaciones CEC para sus estudios, activar estudios cuando corresponda y solicitar datos. |
| Investigador responsable | Además, revisar los pedidos de su estudio y aprobarlos o rechazarlos. |
| Estudiante autorizado | Solicitar datos de los estudios asignados y consultar o descargar sus propios pedidos, cuando tenga los permisos necesarios. |

La asignación de rol, membresía y permisos específicos determina el acceso efectivo.

---

## 3. H-03 — Aprobación del Comité de Ética

### 3.1. Objetivo

Permitir que un Investigador autorizado registre la aprobación ética de un protocolo, adjunte su evidencia y active un estudio cuando exista una aprobación vigente.

**Importante:** registrar una aprobación CEC no activa automáticamente el estudio. La activación es una acción separada.

### 3.2. Consultar las aprobaciones de un estudio

**Perfil:** Investigador autorizado.

1. Iniciar sesión en plaGesEtic.
2. Entrar en **Mis estudios**.
3. Ubicar el estudio que se necesita gestionar.
4. Seleccionar **Aprobación CEC** en las acciones del estudio.
5. Revisar la pantalla **Aprobación del Comité de Ética**.

La pantalla presenta el estudio seleccionado, su estado actual y una tabla de aprobaciones registradas.

La tabla muestra:

- Versión del protocolo.
- Código de aprobación CEC.
- Fecha de aprobación.
- Fecha de vencimiento.
- Estado de la aprobación.

Si todavía no existen registros, se muestra un aviso indicando que el estudio no tiene aprobaciones CEC registradas.

### 3.3. Registrar una aprobación CEC

**Perfil:** Investigador autorizado con permiso para modificar el estudio.

1. Ingresar a **Mis estudios → Aprobación CEC**.
2. Buscar la sección **Registrar aprobación del CEC**.
3. Completar **Versión del protocolo**.
4. Completar **Código de aprobación CEC**.
5. Seleccionar la **Fecha de aprobación**.
6. Seleccionar la **Fecha de vencimiento**.
7. En **Evidencia de aprobación**, adjuntar el documento correspondiente.
8. Presionar **Registrar aprobación**.
9. Esperar el mensaje de confirmación y verificar el registro en la tabla.

#### Reglas del formulario

- La versión admite hasta 20 caracteres y utiliza letras, números, punto, guion o guion bajo.
- El código CEC admite hasta 50 caracteres.
- La fecha de vencimiento debe ser posterior a la fecha de aprobación.
- La evidencia es obligatoria.
- Se admiten PDF, JPEG y PNG de hasta 10 MB.
- El servidor también comprueba que el contenido del archivo corresponda a un formato permitido.
- No se puede registrar dos veces la misma versión del protocolo para un mismo estudio.

Si el sistema rechaza el registro, revisar el mensaje, corregir los datos y volver a intentarlo. No asumir que una operación se guardó cuando no aparece su confirmación.

### 3.4. Activar un estudio

**Perfil:** Investigador autorizado con permiso para modificar el estudio.

1. Abrir **Mis estudios → Aprobación CEC**.
2. Revisar las aprobaciones registradas.
3. Confirmar que exista una aprobación con estado **aprobado**.
4. Comprobar que la aprobación esté vigente: su fecha de aprobación no puede ser futura y su fecha de vencimiento no puede haber pasado.
5. Seleccionar **Activar estudio**, cuando el botón esté disponible.
6. Confirmar la acción en el cuadro de diálogo.
7. Verificar el mensaje **Estudio activado correctamente** y el nuevo estado del estudio.

El botón de activación no se ofrece para estudios ya activos o cerrados.

La activación también depende de las validaciones del backend. Si el servidor informa que no existe una aprobación válida, revisar las fechas, el estado del protocolo y los permisos antes de repetir el proceso.

### 3.5. Problemas frecuentes en H-03

| Situación | Qué revisar |
|---|---|
| No se puede abrir Aprobación CEC | Confirmar que la cuenta tenga rol Investigador y acceso al estudio. |
| La evidencia es rechazada | Revisar formato, contenido real y tamaño máximo de 10 MB. |
| El vencimiento es inválido | Debe ser posterior a la aprobación. |
| La versión ya existe | Revisar las versiones registradas; no duplicar una versión existente. |
| No aparece Activar estudio | Revisar si el estudio está activo o cerrado y si existe aprobación vigente. |
| La activación falla | Leer el mensaje del servidor y comprobar permisos y condiciones del estudio. |

---

## 4. H-13 — Pedidos de datos

### 4.1. Objetivo

Permitir que los usuarios autorizados soliciten paquetes de datos desidentificados y consulten su estado.

Los pedidos de Estudiantes requieren la decisión del Investigador responsable. Cuando el propio Investigador responsable solicita datos de su estudio, el sistema genera directamente el paquete, sujeto a los controles del servidor.

### 4.2. Crear un pedido de datos

**Perfil:** usuario autorizado para solicitar exportaciones del estudio.

1. Ingresar a la plataforma.
2. Si se utiliza una cuenta Estudiante, abrir **Pedir datos** en el menú.
3. Si se utiliza una cuenta Investigador, abrir **Descargas de datos** y seleccionar **Pedir datos nuevos**.
4. En la pantalla **Pedir datos nuevos**, seleccionar el estudio.
5. Seleccionar el propósito:
   - **Análisis**.
   - **Informe**.
   - **Publicación**.
6. Presionar **Pedir datos**.
7. Revisar la confirmación **Pedido registrado**.
8. Conservar el código de referencia mostrado.

La versión actual no permite configurar filtros personalizados.

Si el pedido lo crea un Estudiante, normalmente queda **Pendiente de aprobación**. Si lo crea el Investigador responsable, el backend prepara el paquete directamente.

### 4.3. Consultar los pedidos

**Perfil:** Investigador responsable o usuario autorizado que realizó el pedido.

1. Abrir **Descargas de datos** o **Mis descargas de datos**, según el perfil.
2. En la pantalla **Pedidos de datos**, utilizar **Seleccionar estudio**.
3. Revisar los registros que aparecen en la tabla.
4. Presionar **Ver pedido** para abrir una solicitud.
5. Utilizar **Actualizar pedidos** para consultar nuevamente al servidor.

Los pedidos pendientes aparecen primero. Dentro de cada grupo, se ordenan desde los más recientes.

La tabla presenta:

- Código de referencia.
- Propósito del pedido.
- Fecha de solicitud.
- Estado.
- Acciones disponibles.

El Investigador responsable puede consultar los pedidos del estudio. Los demás usuarios autorizados solamente pueden consultar sus propios pedidos, conforme a las reglas del servidor.

### 4.4. Comprender los estados

| Estado en pantalla | Significado |
|---|---|
| Pendiente de aprobación | El pedido espera la decisión del Investigador responsable. |
| Aprobada, preparando paquete | La solicitud fue aprobada y se encuentra en preparación. |
| Lista para descargar | El paquete está disponible para una descarga autorizada. |
| Rechazada | El pedido fue rechazado y no genera un paquete descargable. |
| Vencida | El plazo de disponibilidad terminó. Se debe solicitar un paquete nuevo. |

Un pedido rechazado no debe interpretarse como una descarga disponible. Para conocer su situación, revisar siempre el estado de la solicitud.

### 4.5. Aprobar o rechazar un pedido

**Perfil:** Investigador responsable del estudio.

1. Abrir **Descargas de datos**.
2. Seleccionar el estudio correspondiente.
3. Localizar un pedido **Pendiente de aprobación**.
4. Seleccionar **Ver pedido**.
5. Revisar el código, propósito, estado y fechas.
6. Escribir el **Motivo de la decisión**.
7. Presionar **Aprobar** o **Rechazar**, según corresponda.
8. Verificar la confirmación y consultar nuevamente el estado.

El motivo debe contener al menos cinco caracteres.

No introducir nombres, RUT, información de contacto ni otros datos personales en la justificación.

Solo se pueden aprobar o rechazar pedidos que permanezcan pendientes. Una solicitud ya decidida no puede volver a decidirse mediante ese procedimiento.

### 4.6. Descargar un paquete ZIP

**Perfil:** solicitante o Investigador responsable, con los permisos exigidos por el sistema.

1. Abrir **Pedidos de datos**.
2. Seleccionar el estudio.
3. Identificar un pedido con estado **Lista para descargar**.
4. Presionar **Descargar ZIP**.
5. Guardar el archivo en un lugar autorizado.
6. Revisar su contenido sin modificar los archivos originales del paquete.

El ZIP contiene:

| Archivo | Contenido |
|---|---|
| `participantes.csv` | Código temporal por persona, estado del consentimiento y mes de inscripción. |
| `LEEME.txt` | Código del paquete, propósito, cantidad de personas y explicación del contenido. |

Los códigos de exportación de participantes comienzan con `E-` y cambian entre paquetes.

El paquete no incorpora nombres, RUT, datos de contacto, fechas exactas ni identificadores internos de los participantes. Tampoco incorpora los archivos originales de las sesiones.

**Precaución:** desidentificar reduce el riesgo de identificación, pero no garantiza anonimato absoluto.

### 4.7. Vigencia de las descargas

- Los paquetes se encuentran disponibles durante siete días desde su generación.
- El servidor vuelve a verificar las condiciones antes de permitir la descarga.
- Si un participante incluido pierde su elegibilidad, por ejemplo por retiro del consentimiento, se bloquea la descarga del paquete completo.
- Cuando un paquete vence o queda desactualizado, corresponde solicitar uno nuevo.
- Una descarga realizada previamente no se revoca automáticamente; debe conservarse y utilizarse conforme a las autorizaciones del estudio.

### 4.8. Problemas frecuentes en H-13

| Situación | Qué hacer |
|---|---|
| No aparece el estudio | Verificar membresía, permisos y disponibilidad del estudio. |
| No hay pedidos en la lista | Confirmar el estudio seleccionado y utilizar Actualizar pedidos. |
| El pedido está pendiente | Esperar la decisión del Investigador responsable. |
| No aparecen los botones Aprobar o Rechazar | Comprobar el perfil y que el pedido permanezca pendiente. |
| El motivo es rechazado | Escribir una justificación de al menos cinco caracteres, sin datos personales. |
| No aparece Descargar ZIP | Revisar si el estado es Lista para descargar. |
| La descarga fue rechazada | Leer el mensaje del servidor; comprobar permisos, vencimiento y elegibilidad. |
| El paquete venció | Crear un pedido nuevo. |

---

## 5. Buenas prácticas de seguridad y privacidad

1. Utilizar únicamente cuentas personales autorizadas.
2. No compartir contraseñas, tokens, códigos MFA ni códigos de recuperación.
3. No registrar datos personales en campos de propósito o justificación.
4. No utilizar documentación ética ficticia en estudios reales.
5. Guardar las evidencias CEC y los ZIP solamente en ubicaciones autorizadas.
6. No compartir archivos de exportación con personas ajenas al estudio.
7. Cerrar la sesión al terminar de trabajar, especialmente en equipos compartidos.
8. Informar al responsable técnico si una operación expone información inesperada.

## 6. Alcance y validación

Esta guía corresponde a las funcionalidades H-03 y H-13 integradas en el frontend durante la Actividad 91.

En la validación funcional de esa actividad se comprobaron:

- Registro de aprobación CEC y activación de un estudio sintético.
- Creación de solicitudes de exportación.
- Aprobación y rechazo mediante cuentas autorizadas.
- Generación y descarga de un ZIP.
- Ejecución satisfactoria de las 25 pruebas automatizadas existentes del frontend.

Las pruebas de exportación se realizaron con un estudio sintético sin participantes. Por ello, no demuestran por sí solas el comportamiento de desidentificación con registros de participantes ficticios.

**Este documento es una guía de dos módulos del MVP, no el manual completo de todas las funciones de plaGesEtic.**

## 7. Referencias técnicas

- [README del frontend](../../frontend/README.md).
- [Documentación de exportaciones](../api/exportaciones.md).
- [Guía sobre el contenido de los ZIP](../guias/exportacion-investigador-cec.md).
- [Decisiones del prototipo alfa](../decisiones/ADR-002-decisiones-prototipo-alfa.md).

**Referencia de implementación:** Actividad 91, commit `b611b7a`, PR #67 integrado a `develop`.
