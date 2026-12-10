# Interfaz de plaGesEtic

Interfaz web de plaGesEtic, conectada a la API. El servidor incluido (`demo-flujo.js`) es para desarrollo y demostración.

## Archivos

- `prototipo.html`: pantallas del prototipo.
- `flujo-real.js`: conecta las pantallas con la API.
- `demo-flujo.js`: servidor local que muestra el prototipo y reenvía los pedidos `/api` a la API.
- `consentimiento-integracion.js`: flujo de alta y validación del consentimiento.
- `test/consentimiento-integracion.test.js`: pruebas del flujo de alta.
- `actividad58-eventos.js`: validaciones para retiro, reconsentimiento, contacto y desenmascaramiento.
- `test/actividad58-eventos.test.js`: pruebas automáticas de estos casos.
- `qrcode.js`: librería para dibujar el código QR del segundo factor (licencia MIT, Kazuhiko Arase).

## Preparar el entorno de desarrollo

Requisitos: Node.js 20 o superior y Docker con Compose para el backend. El servidor del frontend usa módulos incluidos en Node.js; no requiere instalar paquetes.

1. En `backend/`, copiar `.env.example` como `.env` y configurar sus valores siguiendo el [README del backend](../backend/README.md). No subir `.env` a GitHub.
2. Desde `backend/`, iniciar los servicios:

   ```sh
   docker compose up --build -d
   ```

3. Si la base de desarrollo todavía no tiene datos de prueba, cargar `backend/db/dev/datos_prueba.sql` según el README del backend. No recargarlo sobre una base con información que se necesite conservar.
4. Desde `backend/`, preparar las credenciales de los usuarios de prueba:

   ```sh
   docker compose exec api node scripts/usuarios-prueba.js
   ```

   El script requiere los usuarios de prueba existentes y modifica sus credenciales y códigos de recuperación. Ejecutarlo al preparar o restablecer el entorno de prueba; no en producción. La salida muestra los datos para ingresar.
5. Desde `frontend/`, iniciar la interfaz:

   ```sh
   node demo-flujo.js
   ```

6. Abrir `http://localhost:8080`. Ingresar con una cuenta `@uxlab.test` habilitada para MFA. El código aparece en el celular simulado; también se puede usar el autenticador configurado para esa cuenta.

Abrir `prototipo.html` directamente no carga la integración con la API. Utilizar el servidor anterior.

| Variable del servidor frontend | Valor predeterminado | Uso |
|---|---|---|
| `PUERTO_DEMO` | `8080` | Puerto de la interfaz |
| `API` | `http://localhost:3000` | Dirección del backend |
| `HOST` | `127.0.0.1` | Dirección local de escucha |

El servidor reenvía `/api` al backend. El indicador comprueba la disponibilidad al iniciar; no realiza monitoreo continuo. El servidor de demostración rechaza `NODE_ENV=production`.

## Pantallas

Todas las pantallas principales están conectadas a la API: ingreso con segundo factor, inicio por rol, estudios, aprobación del CEC y activación, equipo del estudio, registro de participantes y consentimientos, ficha del participante (retiro, reconsentimiento, contacto y desenmascaramiento), documentos de consentimiento, pedidos de datos, permisos especiales, usuarios y roles, y registro de actividad.

La interfaz no reemplaza los controles del servidor: cada permiso, vigencia y regla de privacidad se valida en la API. Los motivos y justificaciones advierten no incluir nombres ni RUT, y los datos sensibles se borran de la pantalla al salir, sin guardarse en el navegador (ADR-002, D21).

## Pruebas

Desde la raíz del repositorio:

```sh
node --test frontend/test/*.test.js
node --check frontend/flujo-real.js
```

**Solo para desarrollo:** los códigos QR, usuarios y documentos de prueba no deben usarse con datos reales.
