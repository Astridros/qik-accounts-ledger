# Qik Accounts & Ledger

Servicio de cuentas y libro mayor (ledger) con un backend en NestJS y una app móvil en React Native.

## Descripción

Cada usuario se registra, inicia sesión y opera solo sobre sus propios datos:

- **Cuentas:** abrir cuentas de ahorro o corrientes en `DOP` o `USD`, listarlas y ver su detalle y su saldo.
- **Ledger:** registrar créditos y débitos de forma atómica e idempotente. Un débito nunca deja el saldo negativo, y los movimientos son inmutables.
- **Movimientos:** listarlos del más reciente al más antiguo, con filtros por tipo y por rango de fechas y paginación por cursor. Cada movimiento trae el saldo que dejó (`balanceAfter`), que forma el historial de balance.
- **Resumen:** saldo actual, total de créditos, total de débitos y cantidad de movimientos, con caché en Redis.

La app móvil cubre todo lo anterior: sesión persistente, lista de cuentas, apertura de cuentas, detalle con resumen y movimientos filtrables, y registro de transacciones. Sin conexión muestra los últimos datos guardados y bloquea las operaciones. Se verificó en el emulador Android y en un Android físico; para iOS se documentan los pasos del simulador, pero no se ha probado en él.

## Stack

| Área      | Tecnología                                                                               |
| --------- | ---------------------------------------------------------------------------------------- |
| Backend   | Node.js 24 LTS (24.15+) o 26+, NestJS 12, TypeScript estricto                            |
| API       | GraphQL code-first con Apollo Server; REST con Swagger solo para auth y health           |
| Datos     | PostgreSQL 17 con TypeORM y migraciones explícitas; Redis 7 con `ioredis`                |
| Seguridad | JWT HS256, bcrypt, `class-validator`, rate limiting con `@nestjs/throttler`              |
| Logs      | Winston en JSON (`nest-winston`)                                                         |
| App       | Expo SDK 58, React Native 0.88, React Navigation 7, Apollo Client 4, `expo-secure-store` |
| Offline   | `@react-native-community/netinfo`, `@react-native-async-storage/async-storage`           |
| Pruebas   | Jest y Supertest (backend); Jest (`jest-expo`) y React Native Testing Library (app)      |
| Entorno   | Docker Compose con PostgreSQL y Redis                                                    |

## Requisitos

- Node.js 24 LTS, 24.15 o superior (también 26 o superior), y npm. `.nvmrc` fija la 24 (`nvm use`).
  - Jest necesita `require(esm)` nativo para cargar NestJS (24.9+), TypeORM exige 24.11+ y el CLI de NestJS 24.15+.
  - `backend/.npmrc` y `mobile/.npmrc` activan `engine-strict`: con otra versión, `npm ci` se detiene con `EBADENGINE` indicando la requerida.
- Docker con Docker Compose.
- Para la app, una de estas opciones:
  - Android Studio con un emulador Android creado;
  - un teléfono Android con Expo Go y la depuración USB activada;
  - macOS con Xcode para el simulador de iOS.

## Puesta en marcha

### 1. PostgreSQL y Redis

```bash
docker compose up -d
docker compose ps
```

Ambos servicios deben aparecer como `healthy`, con los puertos ligados a `127.0.0.1`:

- PostgreSQL en `localhost:5432` (usuario `qik`, contraseña `qik`);
- Redis en `localhost:6379`.

Al crear el volumen, `docker/postgres/create-test-database.sh` crea la base de pruebas `qik_ledger_test` junto a la de desarrollo `qik_ledger`.

El Compose no necesita un `.env` en la raíz: sus valores por defecto coinciden con `backend/.env.example`. Para cambiarlos, se definen `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_TEST_DB`, `POSTGRES_PORT` o `REDIS_PORT` en un `.env` en la raíz y se ajusta `backend/.env` igual. El script de init solo corre con el volumen vacío.

### 2. Backend

```bash
cd backend
cp .env.example .env
npm ci
npm run migration:run
npm run start:dev
```

Cada variable está documentada en `backend/.env.example`. `JWT_SECRET` exige al menos 32 caracteres; el valor del ejemplo es un marcador para desarrollo local.

> En producción se reemplazan todas las credenciales y secretos: `JWT_SECRET` por un valor aleatorio largo y las credenciales de PostgreSQL (`qik`/`qik`).

| URL                             | Contenido                                                             |
| ------------------------------- | --------------------------------------------------------------------- |
| `http://localhost:3000/docs`    | Swagger de auth y health (deshabilitado en producción)                |
| `http://localhost:3000/graphql` | Apollo Sandbox (fuera de producción, reemplazo de GraphQL Playground) |
| `http://localhost:3000/health`  | `200` si PostgreSQL y Redis responden, `503` indicando cuál falla     |

### 3. App móvil

Con el backend en marcha:

```bash
cd mobile
cp .env.example .env
npm ci
```

`EXPO_PUBLIC_API_URL` en `mobile/.env` apunta al backend. Se incrusta al empaquetar: después de cambiarla se reinicia Metro con `--clear` (por ejemplo `npx expo start --clear`).

**Emulador Android.** Con el valor del ejemplo, `http://10.0.2.2:3000` (10.0.2.2 es la máquina anfitriona vista desde el emulador):

```bash
npm run android
```

Arranca Metro, abre el emulador e instala Expo Go para cargar la app.

**Android físico por USB.** Con el teléfono conectado y `adb` de Android Studio en el `PATH`, se redirigen los puertos de Metro y del backend al teléfono:

```bash
adb reverse tcp:8081 tcp:8081
adb reverse tcp:3000 tcp:3000
```

Después se usa `EXPO_PUBLIC_API_URL=http://localhost:3000` en `mobile/.env` y se arranca Metro en modo local; con `a` se abre la app en el teléfono:

```bash
npx expo start --localhost --clear
```

La redirección se pierde al desconectar el teléfono. Como alternativa sin cable, con el teléfono en la misma red, se usa la IP de la computadora en la red local (por ejemplo `http://192.168.1.20:3000`) y `npx expo start`; el firewall debe permitir conexiones entrantes en los puertos 3000 y 8081.

**Simulador de iOS** (macOS con Xcode, sin probar). El simulador comparte la red de la Mac, así que se usa `EXPO_PUBLIC_API_URL=http://localhost:3000` en `mobile/.env`:

```bash
npm run ios
```

Arranca Metro, abre el simulador e instala Expo Go. En iOS el selector de fecha de los filtros se muestra como calendario en la pantalla y se cierra al elegir un día o al tocar de nuevo el campo.

### Scripts

| Backend                      | Descripción                                              |
| ---------------------------- | -------------------------------------------------------- |
| `npm run start:dev`          | Arranca en modo watch                                    |
| `npm run build`              | Compila a `dist/`                                        |
| `npm run lint`               | ESLint sin warnings permitidos                           |
| `npm run format:check`       | Verifica el formato con Prettier                         |
| `npm test` / `test:cov`      | Pruebas unitarias, sin o con cobertura                   |
| `npm run test:e2e`           | Pruebas e2e (requiere el Compose en marcha)              |
| `npm run migration:generate` | `-- src/database/migrations/Nombre` genera una migración |
| `npm run migration:run`      | Aplica las migraciones pendientes                        |
| `npm run migration:revert`   | Revierte la última migración                             |

| App                        | Descripción                           |
| -------------------------- | ------------------------------------- |
| `npm run android`          | Metro y la app en el emulador Android |
| `npm run ios`              | Metro y la app en el simulador de iOS |
| `npm start`                | Solo Metro                            |
| `npm run lint`             | ESLint sin warnings permitidos        |
| `npm run format:check`     | Verifica el formato con Prettier      |
| `npm run typecheck`        | TypeScript sin emitir                 |
| `npm test`                 | Pruebas unitarias                     |
| `npm run test:integration` | Pruebas de integración                |
| `npm run test:cov`         | Ambos niveles con cobertura           |

## Arquitectura

### Backend

```
backend/src
├── auth/  users/  accounts/  transactions/  health/   módulos
├── common/     errores base, filtro de errores, guard JWT, decoradores, Money
├── config/     validación del entorno, GraphQL, logger
├── database/   data source, migraciones, TransactionRunner
└── redis/      cliente ioredis compartido
```

Cada módulo de dominio tiene solo las capas que le aportan:

| Capa              | Contenido                                                                    |
| ----------------- | ---------------------------------------------------------------------------- |
| `domain/`         | Entidades TypeORM con sus reglas de negocio, puertos de repositorio, errores |
| `application/`    | Servicios con los casos de uso                                               |
| `infrastructure/` | Implementaciones de los puertos con TypeORM y Redis                          |
| `presentation/`   | Resolvers y controllers, inputs y tipos de salida                            |

Regla de dependencias: `presentation → application → domain`, e `infrastructure` implementa los puertos. La capa de aplicación no importa TypeORM, y un módulo nunca usa el repositorio de otro, sino su servicio exportado (`transactions` usa `AccountsService` y `auth` usa `UsersService`).

### App móvil

```
mobile/src
├── domain/       modelos de la app, independientes de los DTOs de la API
├── api/          clientes REST y Apollo, caché y su persistencia, operaciones, mappers,
│                 transporte HTTP y el único mapeo de códigos de error a español
├── providers/    sesión, conectividad y Apollo
├── hooks/        un hook por caso de uso (useAccounts, useCreateTransaction, ...)
├── components/   Atomic Design: atoms, molecules, organisms
├── screens/      Login, Register, Accounts, NewAccount, AccountDetail, NewTransaction
├── navigation/   stack de auth, stack principal y navegador raíz según la sesión
├── theme/        colores, espaciado y tipografía
└── utils/        validación, formato de montos y fechas, textos de la interfaz
```

Las pantallas combinan hooks y componentes y nunca importan Apollo. Los componentes no conocen la API, y la API entrega modelos de dominio a través de los mappers.

## Decisiones técnicas y trade-offs

**Dinero en centavos.**

- Los montos se guardan como `BIGINT` en centavos y el value object `Money` los maneja como `bigint`. La API los recibe y devuelve como string decimal (`"1500.00"`).
- Nunca se usan `float` ni `number`, que pierden precisión. La app formatea el propio string (`RD$1,500.00`, `US$1,500.00`).

**Atomicidad y bloqueo.**

- Cada movimiento ocurre en una sola transacción de base de datos:
  1. bloquea la fila de la cuenta con `SELECT ... FOR UPDATE`, filtrando por dueño;
  2. busca la key de idempotencia;
  3. aplica la regla de saldo, que vive en la entidad `Account`;
  4. inserta el movimiento con `balanceAfter` y actualiza el saldo.
- El bloqueo serializa los movimientos de una cuenta sin frenar las demás.
- La atomicidad entre módulos pasa por el puerto `TransactionRunner`, con un contexto opaco.
- **Garantías en la propia base de datos:**
  - `CHECK` de `balance >= 0` y `amount > 0`;
  - un trigger rechaza `UPDATE` y `DELETE` sobre los movimientos;
  - `created_at` usa `clock_timestamp()` después del bloqueo, así que el orden por fecha coincide con `balanceAfter`.
- `lock_timeout` de 5 s: si una cuenta sigue bloqueada, la operación responde `CONFLICT` y se puede reintentar sin riesgo.

**Idempotencia.**

- Cada transacción lleva un `idempotencyKey` (UUID del cliente), único por cuenta.
  - Repetirlo con los mismos datos devuelve la transacción original.
  - Repetirlo con datos distintos responde `CONFLICT`.
- La key se busca después de tomar el bloqueo, así un reintento concurrente ve el original ya confirmado. El `UNIQUE` queda como red de seguridad.
- La app conserva la key mientras se reintentan los mismos datos (tras un error de red la petición pudo llegar) y la renueva tras un éxito o al cambiar algún dato.

**Paginación por cursor.**

- Keyset sobre `(created_at, id)` descendente, con el índice `(account_id, created_at, id)`. Es estable ante inserciones y su costo no crece con la profundidad, a diferencia de `OFFSET`.
- El cursor es opaco y lleva el `created_at` exacto en microsegundos (un `Date` de JavaScript los perdería y repetiría o saltaría filas).
- `from` y `to` exigen ISO 8601 con offset y son inclusivos. La app arma los límites del día en hora local.

**Redis.**

- **Caché del resumen de balance:**
  - se borra después de confirmar cada movimiento;
  - está versionada con `accounts.updated_at`, así un valor calculado justo antes de un commit nunca queda vigente;
  - si Redis falla, se responde desde PostgreSQL y se registra el error.
- **Rate limiting de `/auth/register` y `/auth/login`:**
  - los contadores viven en Redis;
  - si Redis no responde, la petición pasa (fail-open) para no impedir el login, y bcrypt sigue limitando la fuerza bruta.

**GraphQL para el dominio, REST para auth.**

- Todo el dominio es GraphQL, con errores tipados en `extensions.code`. Solo registro, login y health son REST, documentados en Swagger.
- Un guard global exige token salvo en las rutas marcadas como públicas.
- Una cuenta ajena responde `NOT_FOUND`, idéntico a una inexistente.
- El login cuesta lo mismo exista o no el usuario.
- Registrar un email existente responde `CONFLICT`. Revela que existe, a cambio de un error claro en el registro; el rate limiting lo mitiga.
- Nunca salen stack traces ni SQL.

**Seguridad.**

- `fullName` y `description` rechazan caracteres de control, y las contraseñas el carácter nulo, porque bcrypt trunca en él. Responden `BAD_USER_INPUT` antes de llegar a la base, en lugar del error de encoding de PostgreSQL.
- Cada operación GraphQL admite hasta 5 campos raíz (alias incluidos) y 6 niveles de profundidad; la app usa 1 y 3. Así nadie multiplica `transactions(first: 50)` con alias, y se rechaza antes de ejecutar resolvers.
- Con `NODE_ENV=production`, la app no arranca con el `JWT_SECRET` de `.env.example`.
- `MAX_TRANSACTION_AMOUNT` no puede superar el máximo de un `BIGINT` en centavos (92,233,720,368,547,758.07). Un crédito que dejaría el saldo por encima responde `BAD_USER_INPUT` sin escribir nada, y los totales del resumen sí pueden superarlo.
- El token sigue siendo válido hasta que vence aunque se cierre sesión, porque no hay revocación (ver mejoras futuras).
- Los créditos se registran desde la app porque así lo define el ejercicio; en un banco real vendrían de depósitos o transferencias autorizadas.
- Según la versión de npm, `npm ci` puede avisar de vulnerabilidades, y `npm audit` las lista: una alta y varias moderadas.
  - La alta está en `@graphql-tools/utils`, dependencia interna de `@apollo/server`, que fija su rango y aún no tiene una versión compatible corregida. La función afectada (`mergeIncrementalResult`) no la usa ningún paquete del proyecto, y el servidor no hace entrega incremental (`@defer`/`@stream`).
  - Las moderadas son de Jest y del tooling de Expo, que solo corren en desarrollo o al compilar.

**Offline y caché persistida.**

- La app detecta la conexión con NetInfo (`isConnected`; un estado desconocido cuenta como en línea).
- **Sin red:**
  - muestra un aviso y los últimos datos guardados;
  - deshabilita crear cuentas y registrar transacciones;
  - nada se encola, para que una operación financiera nunca se envíe tarde sin que el usuario lo vea.
- Al volver la red, el aviso desaparece y se vuelven a pedir las consultas activas.
- **Caché persistida:**
  - la caché de Apollo se guarda en AsyncStorage con una persistencia propia (`apollo3-cache-persist` solo admite Apollo Client 3);
  - se guarda con un debounce de 500 ms, y de inmediato al pasar la app a segundo plano;
  - solo se restaura al reabrir una sesión guardada.
- **Al cerrar sesión** (manual o por `UNAUTHENTICATED`) se borran la caché en memoria y la persistida, y ninguna escritura pendiente puede recrearla.
- Un error de red al abrir la app no cierra la sesión.
- **Trade-off:** AsyncStorage no está cifrado. Se acepta porque solo guarda datos de lectura del usuario actual, que se borran al cerrar sesión. El token vive únicamente en `expo-secure-store`.
- El aviso aparece con un fundido corto de `Animated`; el resto son las transiciones nativas de la navegación.

**Configuración y logs.**

- Las variables de entorno se validan al arrancar: si falta una o es inválida, la app no inicia.
- Las migraciones son siempre explícitas (`synchronize: false`).
- Los logs son JSON con id de petición, ruta u operación, duración y resultado, sin contraseñas, tokens ni cuerpos.

## API

### Autenticación (REST)

| Endpoint              | Cuerpo                          | Respuesta                                                |
| --------------------- | ------------------------------- | -------------------------------------------------------- |
| `POST /auth/register` | `email`, `password`, `fullName` | `201` con `accessToken`, `expiresIn` (segundos) y `user` |
| `POST /auth/login`    | `email`, `password`             | `200` con el mismo cuerpo                                |
| `GET /health`         |                                 | Estado de PostgreSQL y Redis                             |

- **Contraseña:** mínimo 8 caracteres, con al menos una letra y un dígito, y como máximo 72 bytes.
- **Email:** se guarda recortado y en minúsculas.
- **Rate limiting:** hasta `AUTH_THROTTLE_LIMIT` peticiones por IP y endpoint cada `AUTH_THROTTLE_TTL_SECONDS`. Al superarlo responde `429` con `Retry-After`.

Todo lo demás exige `Authorization: Bearer <accessToken>`. En Apollo Sandbox se agrega en _Headers_.

### GraphQL

| Operación                                       | Tipo     | Descripción                                                            |
| ----------------------------------------------- | -------- | ---------------------------------------------------------------------- |
| `me`                                            | Query    | Usuario autenticado                                                    |
| `accounts`                                      | Query    | Cuentas del usuario, de la más antigua a la más reciente               |
| `account(id)`                                   | Query    | Detalle de una cuenta propia                                           |
| `accountBalance(id)`                            | Query    | Saldo y moneda de una cuenta propia                                    |
| `createAccount(input: { type, currency })`      | Mutation | Abre una cuenta (`SAVINGS`/`CHECKING`, `DOP`/`USD`) con saldo `"0.00"` |
| `createTransaction(input)`                      | Mutation | Registra un `CREDIT` o un `DEBIT`, idempotente                         |
| `transactions(accountId, filter, first, after)` | Query    | Movimientos paginados por cursor                                       |
| `balanceSummary(accountId)`                     | Query    | Saldo actual, totales de créditos y débitos, y cantidad                |

El esquema completo se versiona en `backend/schema.gql`. Un ejemplo de transacción:

```graphql
mutation CreateTransaction($input: CreateTransactionInput!) {
  createTransaction(input: $input) {
    id
    type
    amount
    balanceAfter
    createdAt
  }
}
```

```json
{
  "input": {
    "accountId": "<id de una cuenta propia>",
    "type": "CREDIT",
    "amount": "1000.00",
    "description": "Depósito inicial",
    "idempotencyKey": "<UUID generado por el cliente>"
  }
}
```

**Reglas de las operaciones:**

- **`createTransaction`:**
  - `amount` es un string mayor que cero, con hasta dos decimales y como máximo `MAX_TRANSACTION_AMOUNT` (1,000,000,000.00 por defecto);
  - `description` es opcional, de 1 a 140 caracteres y sin caracteres de control.
- **`createAccount`:** cada usuario puede tener hasta `MAX_ACCOUNTS_PER_USER` cuentas (10 por defecto).
- **`transactions`:**
  - `first` va de 1 a 50 (20 por defecto) y `after` es el `endCursor` de la página anterior;
  - `filter` admite `type`, `from` y `to`, todos opcionales.

### Errores

REST responde `{ "code", "message", "details"? }`, y GraphQL usa los mismos códigos en `extensions.code`:

| Código                  | Cuándo                                                                                           |
| ----------------------- | ------------------------------------------------------------------------------------------------ |
| `UNAUTHENTICATED`       | Falta el token, es inválido o expiró, o las credenciales son incorrectas                         |
| `BAD_USER_INPUT`        | Entrada inválida, con `details` por campo                                                        |
| `NOT_FOUND`             | Recurso inexistente o de otro usuario (mismo mensaje)                                            |
| `INSUFFICIENT_FUNDS`    | El débito dejaría el saldo negativo; no se escribe nada                                          |
| `CONFLICT`              | Email registrado, tope de cuentas, key reutilizada con otros datos o cuenta bloqueada más de 5 s |
| `TOO_MANY_REQUESTS`     | Rate limiting de auth                                                                            |
| `INTERNAL_SERVER_ERROR` | Error inesperado, sin detalles internos                                                          |

La app traduce cada código a un mensaje en español en un solo archivo (`mobile/src/api/error-messages.ts`).

## Tests

```bash
cd backend
npm run test:cov
npm run test:e2e
```

- **Unitarios** (`src/**/*.spec.ts`):
  - cubren `Money`, las reglas de las entidades y los servicios con puertos en memoria;
  - también los adaptadores de Redis ante caídas, la validación del entorno y la traducción de errores;
  - umbral del 90% en `domain` y `application`.
- **E2e** (`test/*.e2e-spec.ts`), contra PostgreSQL y Redis reales:
  - camino feliz, validaciones y acceso a cuentas ajenas;
  - idempotencia y concurrencia de movimientos, y paginación sin duplicados ni huecos;
  - filtros, coherencia de `balanceAfter` e invalidación de la caché;
  - que ningún error exponga stack traces ni SQL.
- **Aislamiento de los e2e:**
  - usan `DB_TEST_NAME` y `REDIS_TEST_DB`, migran la base de pruebas al iniciar y vacían las tablas (`TRUNCATE`) y el índice de Redis (`FLUSHDB`) antes de cada prueba;
  - se niegan a correr si coinciden con las de desarrollo.

```bash
cd mobile
npm test
npm run test:integration
npm run test:cov
```

No necesitan el backend. Verifican lo que el usuario ve y hace: textos, estados de carga, error, vacío y deshabilitado, y navegación.

- **Unitarias** (`src/**/*.test.ts(x)`, junto al código):
  - mappers, mapeo de errores, transporte, clientes y políticas de la caché;
  - persistencia de la caché con escrituras reales de Apollo;
  - hooks, providers, componentes y pantallas.
- **Integración** (`test/integration/`): la app completa con navegación, sesión y Apollo reales. Solo se simulan `fetch` y los módulos nativos (almacenamiento seguro, AsyncStorage con su mock oficial y NetInfo). Cubren estos flujos:
  - registro, login, cierre de sesión y sesión expirada;
  - creación de cuentas y detalle con resumen;
  - créditos, débitos con fondos insuficientes, reintento idempotente, paginación y filtros;
  - sin conexión: aviso, bloqueo de escrituras, refresco al reconectar y apertura con la sesión guardada;
  - borrado de ambas cachés al cerrar sesión, sin datos del usuario anterior.

Resultado actual:

| Proyecto                      | Pruebas        | Cobertura                                                         |
| ----------------------------- | -------------- | ----------------------------------------------------------------- |
| Backend, unitarias            | 229            | 99.30% de líneas en `domain` y 100% en `application` (umbral 90%) |
| Backend, e2e                  | 145            | sin umbral propio                                                 |
| App (unitarias + integración) | 295 (260 + 35) | 99.06% de líneas, 92.28% de ramas (umbral global 70%)             |

## Mejoras futuras

- Rate limiting por usuario también en `/graphql`.
- Índice `(account_id, type, created_at, id)` si el filtro por tipo se vuelve frecuente en cuentas grandes.
- Protección ante estampida de la caché del resumen (single-flight por cuenta) si se mide carga concurrente.
- Tokens de acceso cortos con refresh tokens revocables, y cifrado de la caché persistida de la app.
- Headers de seguridad y TLS en el proxy de entrada al desplegar.
