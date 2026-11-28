# GESTO PAGO — Plataforma Frontend (Web + Móvil Flutter)

Frontend oficial multiplataforma de **GESTO PAGO**, desarrollado con una arquitectura limpia y modular que comparte la misma lógica de negocio, contratos de API REST y credenciales de usuario entre la **Aplicación Web (React + TypeScript + Vite)** y la **Aplicación Móvil (Flutter + Dart + Material 3)**.

---

## 1. Estructura del Proyecto

```text
prueba_front/
├── web/                                   # Aplicación Web Responsiva (React 18 + TypeScript + Vite)
│   ├── .env.example                       # Ejemplo de variables de entorno sin secretos
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts                     # Proxy local hacia http://localhost:8080
│   └── src/
│       ├── assets/theme.css               # Sistema visual fintech GESTO PAGO
│       ├── components/                    # Componentes reutilizables (ProviderAvatar, StatusBadge, SkeletonCard)
│       ├── context/AuthContext.tsx        # Estado global de sesión JWT, cuentas y saldos
│       ├── hooks/useCatalogo.ts           # Hook de catálogo con búsqueda y filtros por categoría
│       ├── interfaces/api.types.ts        # Contratos TypeScript sincronizados con los DTOs de Spring Boot
│       ├── layouts/DashboardLayout.tsx    # Layout responsivo con menú lateral, selector de cuenta y header
│       ├── pages/                         # LoginPage, RegisterPage, DashboardPage, CatalogoPage, PagoPage, HistorialPage
│       ├── routes/ProtectedRoute.tsx      # Guardia de rutas privadas autenticadas
│       ├── services/                      # httpClient, authService, cuentaService, catalogoService, pagoService
│       └── utils/                         # formatters.ts, validators.ts y pruebas unitarias (validators.test.ts)
│
├── mobile/                                # Aplicación Móvil Nativa (Flutter + Dart + Material Design 3)
│   ├── .env.example                       # Ejemplo de variables --dart-define
│   ├── pubspec.yaml
│   ├── lib/
│   │   ├── core/                          # app_config.dart, api_client.dart, formatters.dart, validators.dart
│   │   ├── data/                          # secure_session_storage.dart
│   │   ├── models/                        # api_models.dart
│   │   ├── services/                      # gestopago_api_service.dart
│   │   ├── repositories/                  # app_state_controller.dart
│   │   ├── features/                      # 12 pantallas obligatorias (Splash, Login, Dashboard, Catálogo, Pago 5 etapas, Historial, Detalle, Perfil)
│   │   ├── widgets/                       # provider_avatar.dart, status_badge.dart
│   │   ├── routes/                        # app_routes.dart
│   │   └── theme/                         # app_theme.dart (Paleta oficial GESTO PAGO)
│   └── test/
│       └── widget_test.dart               # Pruebas unitarias de validadores y formateadores
│
├── README.md                              # Guía de instalación y ejecución
└── DOCUMENTACION_FRONTEND_GESTOPAGO.md    # Documentación de endpoints, matriz de funcionalidades y pruebas
```

---

## 2. Requisitos Previos

1. **Backend Spring Boot en ejecución**:
   - Asegúrate de que el backend esté corriendo en `http://localhost:8080` (por defecto).
2. **Para la Aplicación Web**:
   - Node.js `>= 18.x` y `npm`.
3. **Para la Aplicación Móvil Flutter**:
   - Flutter SDK `>= 3.2.0` y Dart `>= 3.2.0`.

---

## 3. Instalación y Ejecución — Aplicación Web (`web/`)

1. Abre una terminal y entra a la carpeta `web`:
   ```bash
   cd C:\INGENIERIA_4_AGOSTO-DIC2026\HASSANI\PROYECTO\prueba_front\web
   ```
2. Copia el archivo de variables de entorno si aún no existe `.env`:
   ```bash
   copy .env.example .env
   ```
   - `VITE_API_PROXY_TARGET=http://localhost:8080` redirige automáticamente `/auth`, `/api`, `/clientes`, `/cuentas` y `/biometria` hacia el backend sin errores de CORS.
3. Instala las dependencias:
   ```bash
   npm install
   ```
4. Ejecuta las pruebas unitarias y verifica la compilación de producción:
   ```bash
   npm test
   npm run build
   ```
5. Inicia el servidor de desarrollo:
   ```bash
   npm run dev
   ```
   Abre en el navegador: `http://localhost:5173`

---

## 4. Instalación y Ejecución — Aplicación Móvil Flutter (`mobile/`)

1. Abre una terminal y entra a la carpeta `mobile`:
   ```bash
   cd C:\INGENIERIA_4_AGOSTO-DIC2026\HASSANI\PROYECTO\prueba_front\mobile
   ```
2. Descarga los paquetes de Flutter:
   ```bash
   flutter pub get
   ```
3. Ejecuta las pruebas unitarias:
   ```bash
   flutter test
   ```
4. Antes de ejecutar en Android, instala Android Studio, configura el Android SDK y crea e inicia un emulador desde **Device Manager**. Comprueba que Flutter lo detecta:
   ```bash
   flutter doctor
   flutter emulators
   flutter devices
   ```
   Si no tienes emulador, puedes probar en Chrome (requiere la plataforma web generada en `mobile/`):
   ```bash
   flutter run -d chrome --dart-define=API_BASE_URL=http://localhost:8080
   ```
5. Ejecuta la aplicación apuntando al backend local:
   - **En Emulador Android** (`10.0.2.2` apunta al `localhost` de tu PC):
     ```bash
     flutter run --dart-define=API_BASE_URL=http://10.0.2.2:8080
     ```
   - **En Windows / Web / iOS Simulator / Dispositivo con `adb reverse tcp:8080 tcp:8080`**:
     ```bash
     flutter run --dart-define=API_BASE_URL=http://localhost:8080
     ```
