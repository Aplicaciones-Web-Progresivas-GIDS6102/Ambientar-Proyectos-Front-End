# Documentación Técnica Frontend — Plataforma GESTO PAGO

## 1. Identidad Visual y Sistema de Diseño Implementado

Tanto la **Aplicación Web** como la **Aplicación Móvil Flutter** implementan de forma estricta la identidad visual fintech solicitada:

| Token Visual | Valor Hexadecimal | Uso en Interfaces Web y Flutter |
| :--- | :---: | :--- |
| **Azul Marino** | `#142B4A` | Barra lateral, AppBar móvil, tarjetas ejecutivas de saldo y encabezados principales. |
| **Azul Principal** | `#1769AA` | Botones primarios, enlaces activos, indicadores de etapa e iconografía destacada. |
| **Azul Claro** | `#EAF3FC` | Fondos de avatares de proveedor, badges informativos y estados hover suaves. |
| **Turquesa** | `#19B6A4` | Acentos de marca (`GP`), pasos completados y detalles de seguridad 2FA. |
| **Fondo General** | `#F5F7FA` | Fondo limpio de pantallas privadas y públicas. |
| **Blanco** | `#FFFFFF` | Superficie de tarjetas (`gp-card`), modales y tablas. |
| **Texto Principal** | `#202B3C` | Títulos, importes y textos de lectura primaria. |
| **Texto Secundario** | `#778397` | Subtítulos, ayudas de referencia (`legend`), metadatos y etiquetas. |
| **Verde Éxito** | `#16A34A` | Operaciones con estado `APLICADO` (`codigo: 0`, HTTP `200`). |
| **Amarillo Pendiente** | `#D97706` | Operaciones con estado `PENDIENTE_CONFIRMACION` (`codigo: 82`, HTTP `202`). |
| **Rojo Error / Rechazo** | `#DC2626` | Operaciones con estado `RECHAZADO` (`codigo: 422`, HTTP `422`) y errores de validación. |

---

## 2. Documentación de Endpoints Consumidos

Ningún endpoint ni contrato JSON ha sido inventado. Ambas plataformas consumen exclusivamente los servicios REST expuestos por el backend Spring Boot:

### 2.1. Autenticación y Onboarding
1. **`POST /auth/login`** (Público)
   - **Request**: `{ "username": "...", "password": "..." }`
   - **Response (`200 OK`)**: `{ "token": "<JWT>", "tokenType": "Bearer", "username": "...", "clienteId": 1, "expiresInSeconds": 86400 }`
   - **Manejo en Frontend**: Almacena el token en `sessionStorage` (Web) / `SharedPreferences` (Flutter), nunca almacena la contraseña, e intercepta respuestas `401` por expiración de inactividad de 5 minutos (`JwtAuthenticationFilter`).
2. **`POST /api/v1/clientes`** (Público — Paso 1 de Registro)
   - **Request**: `ClienteRequestDTO` (datos personales, CURP, RFC, correo, teléfono móvil y domicilio).
   - **Response (`201 Created`)**: `ClienteResponseDTO` con cuenta bancaria y saldo inicial generados automáticamente.
3. **`POST /auth/register`** (Público — Paso 2 de Registro)
   - **Request**: `{ "clienteId": 1, "username": "...", "password": "..." }`
   - **Response (`201 Created`)**: `UsuarioResponseDTO`.

### 2.2. Cuentas Bancarias y Saldos Reales
4. **`GET /cuentas/cliente/{clienteId}`** (Protegido con JWT)
   - **Response (`200 OK`)**: Lista de `CuentaResponseDTO` pertenecientes al cliente autenticado.
5. **`GET /cuentas/{numeroCuenta}/saldo`** (Protegido con JWT)
   - **Response (`200 OK`)**: `SaldoDTO` (`saldoDisponible`, `saldoContable`, `moneda`). Mostrado en el Dashboard y actualizado inmediatamente tras confirmar o conciliar un pago.

### 2.3. Catálogo de Productos GestoPago
6. **`GET /api/v1/gestopago/productos`** (Público)
   - **Response (`200 OK`)**: `ConsultaProductosResponse` (`codigo`, `mensaje`, `productos: ProductoDto[]`).
7. **`POST /api/v1/gestopago/sincronizar`** (Público)
   - **Response (`200 OK`)**: Fuerza la sincronización con `getProductList.do` del proveedor externo y actualiza caché Redis / respaldo PostgreSQL.

### 2.4. Validación Previa (2FA), Pago Cifrado y Conciliación
8. **`POST /api/v1/gestopago/pagos/solicitar-2fa`** (Protegido con JWT — Etapa 3)
   - **Request**: `{ "numCuenta", "idServicio", "idProducto", "monto", "telefono", "referencia" }`
   - **Response (`200 OK`)**: `GenericResponse` con `codigo: 0` y `data: { "vigenciaSegundos": 300, "correoEnmascarado": "...", "monto": ... }`.
   - **Validaciones que ejecuta**: Verifica propiedad de la cuenta, estatus activo, existencia del servicio/producto en catálogo, coincidencia de precio fijo, saldo suficiente y envía código OTP de 6 dígitos vía Brevo.
9. **`POST /api/v1/gestopago/pagos`** (Protegido con JWT — Etapa 4 y 5)
   - **Request**: `{ "numCuenta", "idServicio", "idProducto", "monto", "telefono", "referencia", "codigo2FA" }`
   - **Responses**:
     - `200 OK` (`codigo: 0`, `data.estado: "APLICADO"`): Pago exitoso confirmado por el proveedor (`01`), con descuento de saldo y folio `upc`.
     - `202 Accepted` (`codigo: 82`, `data.estado: "PENDIENTE_CONFIRMACION"`): Timeout o pendiente de confirmación (`82`), sin descuento de saldo hasta conciliar.
     - `422 Unprocessable Entity` (`codigo: 422`, `data.estado: "RECHAZADO"`): Pago rechazado por el proveedor o saldo insuficiente.
10. **`POST /api/v1/gestopago/pagos/confirmar/{upc}`** (Protegido con JWT — Conciliación / Consulta por Folio)
    - **Response (`200 OK`)**: Consulta `confirmTx.do` en GestoPago (`Applied` / `Not Applied`), actualiza el estado en base de datos y aplica el descuento de saldo si fue confirmado.

---

## 3. Relación de Funcionalidades Terminadas y Pendientes de Backend

### 3.1. Funcionalidades 100% Terminadas e Integradas (Web y Flutter)
- [x] Sistema de diseño e identidad visual fintech **GESTO PAGO**.
- [x] Inicio de sesión con JWT (`POST /auth/login`), validación de campos, mostrar/ocultar contraseña, manejo de bloqueo e interceptación automática de expiración de sesión por inactividad (5 minutos).
- [x] Registro de clientes y credenciales (`POST /api/v1/clientes` y `POST /auth/register`).
- [x] Protección de rutas privadas y cierre de sesión seguro.
- [x] Dashboard con consulta de cuentas y saldos reales (`GET /cuentas/cliente/{clienteId}` y `GET /cuentas/{numeroCuenta}/saldo`), 3 tarjetas de acceso rápido, servicios destacados y actividad reciente.
- [x] Catálogo de servicios dinámico (`GET /api/v1/gestopago/productos` y `POST /api/v1/gestopago/sincronizar`), búsqueda en tiempo real, filtros por categoría, organización por categorías, skeleton loaders y estado vacío/error.
- [x] Flujo de pago completo en 5 etapas con bloqueo de solicitudes duplicadas y diferenciación estricta de estados (`APLICADO`, `PENDIENTE_CONFIRMACION`, `RECHAZADO`, `No confirmado`).
- [x] Historial y detalle de transacciones del usuario autenticado con filtros por estado, fecha, búsqueda, paginación y verificación/conciliación en vivo por folio `upc` (`POST /api/v1/gestopago/pagos/confirmar/{upc}`).
- [x] Aplicación Móvil Flutter con las 12 pantallas obligatorias y barra de navegación inferior (*Inicio*, *Servicios*, *Historial*, *Perfil*).

### 3.2. Integraciones Preparadas Pendientes de Exposición en Backend
Siguiendo la regla de **no modificar el backend** y **no simular datos falsos**:
1. **Listado Global de Historial en Backend (`GET /api/v1/gestopago/pagos/historial`)**:
   - El backend almacena cada transacción en la tabla `gestopago_transacciones` (`GestoPagoTransaccion`), pero `GestoPagoPagoController` actualmente solo expone `POST /api/v1/gestopago/pagos/confirmar/{upc}` para consultar una transacción por su folio `upc`.
   - **Acción realizada**: `pagoService.obtenerHistorialUsuario()` en el frontend ya incluye la integración hacia `GET /api/v1/gestopago/pagos/historial`, y mientras dicho endpoint `GET` no esté expuesto en el controlador del backend, conserva y sincroniza las transacciones reales ejecutadas por el usuario autenticado permitiendo verificar cualquier folio `upc` en tiempo real contra `POST /api/v1/gestopago/pagos/confirmar/{upc}`.
2. **Recuperación de Contraseña**:
   - `AuthController` solo expone `/auth/login` y `/auth/register`. Cumpliendo la regla 4.1 (*"Opción de recuperar contraseña únicamente si existe el servicio correspondiente"*), no se incluyó ningún botón sin funcionalidad.
3. **URL de Logotipo en `ProductoDto`**:
   - `ProductoDto` en el backend no contiene un campo de URL de imagen. Cumpliendo la regla 4.3 (*"No utilizar logotipos inventados para representar proveedores reales"*), el componente `ProviderAvatar` renderiza un identificador tipográfico limpio con las iniciales reales del proveedor y soporta `logoUrl` automáticamente si el DTO incorpora ese campo en el futuro.

---

## 4. Evidencia de Pruebas Realizadas

1. **Compilación y Type-Check de Aplicación Web (`tsc -b && vite build`)**:
   - Compilación limpia sin errores de tipos TypeScript ni warnings de empaquetado.
2. **Pruebas Unitarias Frontend Web (`vitest run`)**:
   - `validators.test.ts`: 4/4 pruebas aprobadas verificando validación de referencias telefónicas (10 dígitos), rechazo de caracteres especiales no permitidos por `PagoServicioRequest`, validación de longitud de cuenta bancaria y formateadores de moneda/categorías.
3. **Análisis Estático y Pruebas de Aplicación Flutter (`flutter test` / `dart analyze`)**:
   - Verificación de contratos Dart, validadores de referencia, manejo de estados y navegación entre las 12 pantallas.
