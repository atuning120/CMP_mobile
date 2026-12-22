<p align="center">
  <img src="assets/images/icon.png" alt="GeoPlanta" width="96" />
</p>

<h1 align="center">GeoPlanta Móvil</h1>

<p align="center">
  App Android de terreno para registrar los turnos de la maquinaria de movimiento de material de la planta MLC.
  Funciona sin conexión: todo se guarda en el teléfono y se sincroniza cuando vuelve la red.
</p>

<p align="center">
  <img alt="Expo" src="https://img.shields.io/badge/Expo_SDK-57-000020?logo=expo&logoColor=white" />
  <img alt="React Native" src="https://img.shields.io/badge/React_Native-0.86-61dafb?logo=react&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178c6?logo=typescript&logoColor=white" />
  <img alt="SQLite" src="https://img.shields.io/badge/SQLite-003b57?logo=sqlite&logoColor=white" />
  <img alt="pnpm" src="https://img.shields.io/badge/pnpm-f69220?logo=pnpm&logoColor=white" />
</p>

---

## Contenido

- [Qué es](#qué-es)
- [Funcionalidades](#funcionalidades)
- [Funcionamiento sin conexión](#funcionamiento-sin-conexión)
- [Stack](#stack)
- [Primeros pasos](#primeros-pasos)
- [Scripts](#scripts)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Convenciones](#convenciones)
- [Generar y publicar el APK](#generar-y-publicar-el-apk)

## Qué es

GeoPlanta es un ecosistema de dos clientes, **GeoPlanta Móvil** (este repositorio) y **GeoPlanta Web** (panel de
control), que comparten un mismo Backend REST. La app es la herramienta de la cabina: el operador registra su turno y
los cambios de estado de la máquina, y el jefe de turno supervisa la flota desde el terreno, aunque no haya señal.

La app no envía la ubicación del teléfono. La posición de las máquinas viene solo de los GPS Jimi LL301, que se
administran en el panel web.

## Funcionalidades

La app abre la pantalla que corresponde al rol de la cuenta.

### Operador (zona de trabajo)

| Acción | Descripción |
|---|---|
| **Iniciar turno** | Elige la máquina asignada e ingresa el horómetro inicial, que no puede ser menor que el final del turno anterior. |
| **Cambiar estado operacional** | Registra en qué está la máquina (operando, en espera, en mantención, etc.) según el catálogo de estados. |
| **Cambiar ubicación** | Registra el área y la zona de la planta donde trabaja. |
| **Novedades y evidencias** | Reportes de texto con fotos opcionales, que se comprimen y se suben en segundo plano. |
| **Cerrar turno** | Ingresa el horómetro final; la app avisa si la diferencia con las horas del turno es muy grande. |

Además, la pantalla se mantiene encendida durante el turno, y cada acción confirma con vibración y un aviso breve,
pensando en el uso con guantes y la máquina en movimiento.

### Jefe de turno (supervisión)

| Pestaña | Descripción |
|---|---|
| **Flota** | Estado de cada máquina con búsqueda y filtros. Permite asignar, editar, cambiar el estado, reemplazar, devolver e incorporar máquinas, y cerrar el turno de un operador. |
| **Historial** | Bitácora de turnos y acciones sobre la flota, por rango de fechas, con las evidencias de cada reporte. |
| **Alertas** | Turnos excedidos, cierres automáticos y mantenciones. Cada alerta se atiende con un comentario, y en un cierre automático se puede regularizar el horómetro final. |

La pantalla **Acciones pendientes** muestra lo que el jefe de turno hizo sin señal y aún no llega al Backend.

### Sesión

- Inicio de sesión con correo y contraseña. Una cuenta que ya entró antes en el teléfono puede volver a entrar sin
  conexión.
- **Recordar cuenta:** guarda la cuenta cifrada en el teléfono (SecureStore) y entra sola al abrir la app, durante
  5 días desde el último ingreso con contraseña escrita.

## Funcionamiento sin conexión

La red en la planta es intermitente, así que la app nunca depende de ella para registrar:

1. La interfaz lee y escribe siempre en una base SQLite local (`src/db/`).
2. Cada acción se guarda junto con una entrada en la cola de salida (`src/sync/colaSync.ts`), en una sola transacción.
3. El motor de sincronización (`src/sync/syncEngine.ts`) envía la cola al Backend en segundo plano cuando hay red,
   con la fecha y hora reales de cada acción.
4. Cada registro lleva un identificador generado en el teléfono (`idCliente`), de modo que reenviar una acción no la
   duplica en el Backend.

Las acciones del jefe de turno hechas sin señal tienen vigencia (`src/sync/vigenciaAcciones.ts`):

| Antigüedad | Qué pasa |
|---|---|
| Menos de 24 h | Se envían normalmente. |
| Entre 24 y 72 h | Quedan en "Requiere confirmación" hasta que el jefe de turno las envíe o las descarte. |
| Más de 72 h | Se descartan solas, con aviso, y quedan en el registro local. |

Las atenciones de alertas no vencen. Si dos jefes de turno modifican la misma máquina, la acción se acepta y queda
marcada como conflicto para su revisión.

## Stack

| Área | Herramientas |
|---|---|
| Framework | Expo SDK 57, React Native 0.86, React 19, TypeScript |
| Navegación | Expo Router (rutas por archivo en `src/app/`) |
| Datos locales | `expo-sqlite` (base local y cola de sincronización), `expo-secure-store` (sesión y cuenta recordada) |
| Red | `fetch` con renovación de token, `@react-native-community/netinfo` para detectar la conexión |
| Fotos | `expo-image-picker`, `expo-image-manipulator` (compresión), `expo-file-system` |
| UI | `lucide-react-native`, `expo-blur`, `expo-haptics`, `expo-keep-awake` |
| Calidad | ESLint (`expo lint`), TypeScript, Jest (`jest-expo`) |
| Compilación | EAS Build |

## Primeros pasos

### Requisitos

- Node.js 24
- pnpm
- Android Studio con un emulador, o un teléfono Android con Expo en la misma red
- Una instancia del Backend de GeoPlanta corriendo (local o remota)

### Instalación

```bash
pnpm install
pnpm android
```

### Variables de entorno

| Variable | Requerida | Descripción |
|---|---|---|
| `EXPO_PUBLIC_API_URL` | No | URL del Backend, sin `/` final. Sin ella, en desarrollo se usa la IP del servidor de Expo en el puerto 3000 (o `10.0.2.2` en el emulador). |

Para el APK, la URL se define en `eas.json` (perfil `preview`). Las variables `EXPO_PUBLIC_*` quedan incrustadas en la
app: nunca poner secretos en ellas.

## Scripts

| Comando | Descripción |
|---|---|
| `pnpm start` | Servidor de desarrollo de Expo. |
| `pnpm android` | Servidor de Expo y apertura en Android. |
| `pnpm lint` | ESLint con la configuración de Expo. |
| `pnpm exec tsc --noEmit` | Verificación de tipos. |
| `pnpm test` | Tests con Jest. |
| `pnpm test:watch` | Tests en modo watch. |

Antes de abrir un PR: `pnpm lint`, `pnpm exec tsc --noEmit` y `pnpm test`. El workflow `.github/workflows/pr-check.yml`
ejecuta los tres en cada PR.

## Estructura del proyecto

```
src/
├── app/          # Rutas de Expo Router (solo enrutan a las pantallas)
├── screens/      # Pantallas: Login, Home, Workzone (operador), ShipSupervisor (jefe de turno), Evidencias…
├── components/   # Componentes por funcionalidad: workzone/, supervisor/, evidencias/, common/
├── hooks/        # Consultas y estado: turno actual, flota, alertas, conexión, sincronización…
├── services/     # API, sesión, acciones del operador (operacionesTurno.ts) y del jefe de turno (accionesJefe.ts)
├── db/           # Base SQLite local y sus migraciones
├── sync/         # Cola de salida, motor de sincronización y vigencia de acciones
├── constants/    # Estados de máquina, motivos, tema (colores y tipografía) y funciones habilitadas
├── types/        # Tipos compartidos
└── utils/        # Fechas, búsqueda, validación de horómetro y mensajes de error
jest/             # Reemplazo de expo-sqlite para los tests (node:sqlite en memoria)
```

## Convenciones

- **Acciones del usuario:** las del operador van en `src/services/operacionesTurno.ts` y las del jefe de turno en
  `src/services/accionesJefe.ts`. Las pantallas nunca llaman directamente al API.
- **Estilos:** cada componente tiene su archivo `*.styles.ts` al lado; los colores y tamaños salen de
  `src/constants/theme.ts`.
- **Tests:** van junto al código como `*.test.ts`. Los de `src/db` y `src/sync` ejecutan el SQL y las migraciones
  reales sobre SQLite en memoria, sin simular la base de datos.
- **Dependencias:** se instalan con `npx expo install <paquete>`, que elige la versión compatible con el SDK de Expo.
- **Idioma:** la interfaz y el código del dominio están en español; los términos técnicos se mantienen en inglés.

## Generar y publicar el APK

El APK se compila con EAS usando el perfil `preview` de `eas.json`, que apunta al Backend desplegado en Azure.

```bash
# En la nube de Expo
npx eas-cli@latest build -p android --profile preview

# En el PC (requiere Android SDK)
npx eas-cli@latest build -p android --profile preview --local
```

- La primera vez pide iniciar sesión en Expo (`npx eas-cli@latest login`).
- EAS compila los archivos del repositorio: hacer commit de los cambios (incluidos `package.json` y `pnpm-lock.yaml`)
  antes de generar el APK.
- Si se agregó una librería con código nativo, hay que generar un APK nuevo: los anteriores no la incluyen.
- Para probarlo en un teléfono conectado por USB: `adb install -r build-*.apk`.

**Publicación:** la app no se actualiza sola. Un administrador sube el APK en el panel web (**Administración → App
móvil**) y los usuarios lo descargan desde la página pública `/app-movil` del panel.
