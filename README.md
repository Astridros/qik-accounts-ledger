# Qik Accounts & Ledger

Servicio de cuentas y libro mayor: backend en NestJS y app móvil en React Native.

El backend permite a cada usuario:

- Registrarse e iniciar sesión con un token JWT.
- Abrir cuentas en `DOP` o `USD`, listarlas, ver su detalle y su saldo.
- Registrar créditos y débitos de forma atómica e idempotente, sin que el saldo pueda quedar negativo.
- Listar los movimientos de una cuenta del más reciente al más antiguo, filtrados por tipo y por rango de fechas, con paginación por cursor. Cada movimiento trae el saldo que dejó (`balanceAfter`), que es el historial de balance.
- Consultar el resumen de balance de una cuenta: saldo actual, total de créditos, total de débitos y cantidad de movimientos, con caché en Redis.

La app móvil (Android/iOS) permite por ahora registrarse, iniciar sesión, mantener la sesión al reabrir la app y cerrarla; ver sus cuentas con el saldo, abrir cuentas nuevas, consultar el detalle de cada una con su resumen de balance, registrar créditos y débitos, y recorrer sus movimientos con filtros por tipo y fecha.

## Stack

| Área            | Tecnología                                                                   |
| --------------- | ---------------------------------------------------------------------------- |
| Backend         | Node.js 22.13+, NestJS 12, TypeScript estricto                               |
| API             | GraphQL code-first con Apollo Server (dominio); REST con Swagger (auth y health) |
| Persistencia    | PostgreSQL 17 con TypeORM y migraciones explícitas                           |
| Caché y límites | Redis 7 con `ioredis`: resumen de balance y rate limiting de auth            |
| Seguridad       | JWT HS256, bcrypt, `class-validator` en todas las entradas                   |
| Logs            | Winston en JSON (`nest-winston`)                                             |
| Pruebas         | Jest y Supertest                                                             |
| Infraestructura | Docker Compose (PostgreSQL y Redis)                                          |
| App móvil       | Expo SDK 58, React Native 0.88, TypeScript estricto                          |
| App: datos      | Apollo Client 4 (GraphQL), `fetch` (auth REST), `expo-secure-store` (token), `expo-crypto` (UUID) |
| App: fechas     | `@react-native-community/datetimepicker` (selector de fecha del sistema)    |
| App: navegación | React Navigation 7 (native stack)                                            |
| App: pruebas    | Jest (`jest-expo`) y React Native Testing Library                            |

## Arquitectura

```
backend/src
├── auth/           registro, login, JWT, rate limiting (REST)
├── users/          usuarios y query me
├── accounts/       cuentas, saldo y bloqueo de la cuenta
├── transactions/   ledger, movimientos y resumen de balance
├── health/         GET /health
├── common/         errores base, filtro de errores, guard JWT, decoradores, Money, validación
├── config/         validación del entorno, GraphQL, logger
├── database/       data source, migraciones, TransactionRunner
└── redis/          cliente ioredis compartido
```

Cada módulo de dominio se divide en capas, y solo tiene las que le aportan algo:

| Capa              | Contenido                                                                           |
| ----------------- | ----------------------------------------------------------------------------------- |
| `domain/`         | Entidades TypeORM con sus reglas de negocio, puertos de repositorio, errores de dominio |
| `application/`    | Servicios con los casos de uso y puertos de infraestructura (por ejemplo la caché)   |
| `infrastructure/` | Implementaciones con TypeORM y Redis de esos puertos                                 |
| `presentation/`   | Resolvers y controllers, inputs, args y tipos de salida GraphQL o DTOs de Swagger    |

Regla de dependencias: `presentation → application → domain`, e `infrastructure` implementa los puertos de `domain` y `application`. La capa de aplicación no importa TypeORM: la atomicidad entre módulos pasa por el puerto `TransactionRunner` con un contexto opaco. Un módulo nunca usa el repositorio de otro, sino su servicio exportado: `transactions` usa `AccountsService` y `auth` usa `UsersService`.

### App móvil

```
mobile/src
├── domain/        modelos de la app (User, Account, BalanceSummary, Transaction, Amount), independientes
│                  de las respuestas de la API
├── api/           cliente REST de auth, cliente Apollo y su caché, operaciones GraphQL, DTOs y
│                  mappers, transporte HTTP, token en SecureStore y el único mapeo de errores a español
├── providers/     sesión (estado y token) y Apollo
├── hooks/         un hook por caso de uso: useSession, useLogin, useRegister, useMe, useAccounts,
│                  useAccount, useCachedAccount, useCreateAccount, useBalanceSummary, useTransactions,
│                  useCreateTransaction, useForm
├── components/    Atomic Design: atoms (AppText, Button, TextInput), molecules (FormField,
│                  ErrorBanner, LoadingView, AccountCard, OptionSelector, LabeledValue, SwitchPrompt,
│                  TransactionRow, DateField, RetryNotice),
│                  organisms (formularios, AccountList, AccountDetails, BalanceSummaryCard, TransactionList,
│                  TransactionFilters, ErrorView, ScreenContainer, SignOutButton)
├── screens/       Login, Register, Accounts, NewAccount, AccountDetail (con los movimientos), NewTransaction
├── navigation/    stack de auth, stack principal y el navegador raíz que elige según la sesión
├── theme/         colores, espaciado y tipografía
└── utils/         validación de formularios, formato de montos y fechas, límites del día local,
                   textos repetidos de la interfaz
```

Las pantallas solo combinan hooks y componentes y nunca importan Apollo; los componentes no conocen la API; la API devuelve modelos de dominio a través de los mappers, nunca los DTOs.

## Decisiones técnicas

**Base (bloque 1)**
- Configuración validada al arrancar con `class-validator`: si falta o es inválida una variable, la app no inicia. Migraciones de TypeORM siempre explícitas (`synchronize: false`).
- Logs JSON con Winston e id de petición; un único filtro traduce todos los errores al mismo formato en REST y GraphQL, sin stack traces ni SQL.

**Autenticación (bloque 2)**
- JWT HS256 de acceso sin refresh token y guard global: todo exige token salvo lo marcado como público. Login con el mismo costo exista o no el usuario.
- Rate limiting de `/auth/*` en Redis con fail-open, y registro con email existente como `CONFLICT` (trade-off documentado en Autenticación).

**Cuentas (bloque 3)**
- Tope de cuentas por usuario serializado con `pg_advisory_xact_lock` sobre una clave derivada del `userId` dentro de la transacción de creación: dos creaciones simultáneas no pueden superar el tope, y el módulo de cuentas no bloquea ni consulta la tabla `users`. El conteo usa el índice `(user_id, created_at, id)`, que también sirve la FK y el listado.
- Número de cuenta aleatorio de 10 dígitos (`crypto.randomInt`, sin cero inicial), garantizado por `UNIQUE` y un `CHECK` de formato; ante colisión se reintenta hasta 5 veces.
- FK `accounts.user_id → users.id` con `ON DELETE RESTRICT`: borrar un usuario nunca elimina en cascada cuentas con dinero. La relación es solo `Account → User`; el módulo de usuarios no conoce las cuentas.
- Una cuenta ajena responde `NOT_FOUND`, idéntico a una inexistente, para no revelar que existe.
- Dinero en centavos (`BIGINT`, `CHECK balance >= 0`) manejado como `bigint` por el value object `Money`; la API recibe y devuelve strings decimales con dos decimales. Nunca se usan `float` ni `number` para montos.

**Transacciones (bloque 4)**
- Cada movimiento se registra en una sola transacción de base de datos: `SELECT ... FOR UPDATE` de la cuenta filtrando por dueño, búsqueda de la key de idempotencia, regla de saldo, `INSERT` del movimiento con `balanceAfter` y `UPDATE` del saldo. Si algo falla no queda nada escrito, y el bloqueo de la fila serializa los movimientos de una misma cuenta sin bloquear las demás.
- Atomicidad entre módulos con un puerto `TransactionRunner` (`src/database`) y un contexto opaco: `transactions` orquesta y `accounts` expone el bloqueo y la actualización del saldo por su servicio, sin que ninguna capa de aplicación importe TypeORM ni un módulo use el repositorio de otro.
- La regla de saldo vive en la entidad `Account` (`credit`/`debit`; un débito mayor que el saldo lanza `INSUFFICIENT_FUNDS` sin modificarlo). `Account` no conoce a `Transaction`: la relación es solo `Transaction → Account` (`ON DELETE RESTRICT`).
- La key de idempotencia se busca después de tomar el bloqueo, así que un reintento concurrente ve el original ya confirmado; el `UNIQUE (account_id, idempotency_key)` queda como red de seguridad. Solo se recuerdan los éxitos.
- `created_at` usa `clock_timestamp()` como default y la fila se inserta después de obtener el bloqueo, así que el orden por fecha coincide con el de `balanceAfter` (`now()` daría la hora de inicio de la transacción, previa a la espera).
- Inmutabilidad también en la base de datos: un trigger rechaza `UPDATE` y `DELETE` sobre `transactions`, y `CHECK` garantizan `amount > 0`, `balance_after >= 0` y descripción no vacía.
- `lock_timeout` de 5 s en todas las conexiones: una espera de bloqueo nunca queda colgada. Al vencer, tanto el bloqueo de la cuenta como el de creación de cuentas responden `CONFLICT` ("Account is busy, retry the request") y no `INTERNAL_SERVER_ERROR`, porque es contención esperada y no un fallo, y reintentar (con la misma key en un movimiento) es seguro.
- Índice `(account_id, created_at, id)` para la paginación por cursor de los movimientos; también cubre la FK.
- Después del commit se borra en Redis la clave `balance-summary:{accountId}` del resumen de la cuenta. Si Redis falla se registra el error y la respuesta sigue siendo exitosa: el movimiento ya está confirmado.

**Movimientos y resumen (bloque 5)**
- Paginación keyset sobre `(created_at, id)` descendente con `LIMIT first + 1` (la fila extra solo indica `hasNextPage`). Es estable ante inserciones y su costo no crece con la profundidad, a diferencia de `OFFSET`. `EXPLAIN ANALYZE` con 250.000 movimientos (50.000 en la cuenta consultada) muestra `Index Scan Backward` sobre `IDX_transactions_account_id_created_at` con el cursor como `Index Cond`, en menos de 0,1 ms por página.
- El cursor es opaco (base64url) y lleva el `created_at` exacto en microsegundos más el `id`. Un `Date` de JavaScript perdería los microsegundos y saltaría o repetiría movimientos del mismo milisegundo. Un cursor alterado responde `BAD_USER_INPUT` sin llegar a la base de datos.
- `from` y `to` exigen ISO 8601 con offset, porque sin él la hora se interpretaría en la zona del servidor. Ambos son inclusivos y `to` cubre su milisegundo completo (`created_at < to + 1 ms`), ya que la base de datos guarda microsegundos. La app construye los límites del día en hora local.
- El resumen se calcula con una sola agregación (`SUM ... FILTER`, `COUNT`) por el índice de la cuenta, sin cargar filas. `currentBalance` es `totalCredits − totalDebits` de esa misma consulta, así la respuesta es coherente aunque se confirme un movimiento a la vez; coincide con `accounts.balance` por el invariante del ledger.
- Caché del resumen versionada con `accounts.updated_at`, sin columnas nuevas. La versión se lee antes de calcular y se guarda junto al valor, y solo se sirve un valor cuya versión coincide con la actual. Así, un resumen calculado justo antes de un commit que llega a Redis después de la invalidación nunca queda vigente, y tampoco uno que sobrevivió a una caída de Redis en la que falló el borrado. Para que sirva de versión, cada cambio de saldo fija `updated_at = GREATEST(clock_timestamp(), updated_at + 1 ms)` bajo el bloqueo de la fila: siempre crece y nunca se repite a la precisión en milisegundos de JavaScript.
- La caché nunca hace fallar una petición: si Redis no responde o el valor guardado es inválido, se calcula desde PostgreSQL y se registra el error.

**App móvil: base y autenticación (bloque 6)**
- La API devuelve códigos de error estables y mensajes técnicos en inglés; la app traduce cada código a un mensaje en español para el usuario.
- Ese mapeo vive en un solo archivo (`mobile/src/api/error-messages.ts`). Algunas operaciones precisan el mensaje de un código en ese mismo archivo: en el login, `UNAUTHENTICATED` es "Correo o contraseña incorrectos." y en el registro, `CONFLICT` es "Ya existe una cuenta con ese correo.". Los fallos de red y de tiempo de espera tienen sus propios códigos en la app.
- Un fallo de red se clasifica por dónde ocurre y no por la forma del error: toda llamada (REST y Apollo) pasa por `mobile/src/api/transport.ts`, y si `fetch` rechaza sin respuesta HTTP es `NETWORK_ERROR`. La forma depende del runtime: Expo instala su propio `fetch` como global, que rechaza con un `FetchError` y no con el `TypeError` de React Native, y Apollo lo entrega tal cual a `useQuery`. El tiempo de espera del login se detecta con un indicador propio por la misma razón.
- El token se guarda solo en `expo-secure-store` (almacenamiento cifrado del sistema). La sesión guarda únicamente el token; el usuario siempre sale de la query `me`.
- Si una operación GraphQL responde `UNAUTHENTICATED` (token vencido o inválido), la app cierra la sesión, borra el token y limpia la caché de Apollo, para que no quede nada del usuario anterior.
- La validación de los formularios es solo ayuda al usuario (formato, política de contraseña y confirmación); el backend decide y su respuesta siempre se muestra. "Confirmar contraseña" solo existe en la app y nunca se envía.
- Pruebas en dos niveles: unitarias junto al código e integración en `mobile/test/integration/`, con la app real (navegación, sesión y Apollo con su caché) y solo `fetch` simulado.

**App móvil: cuentas y resumen (bloque 7)**
- Los montos son `Amount`, un string decimal validado con exactamente dos decimales, como lo envía la API; nunca pasan por `number`. El formato (`RD$1,500.00`, `US$1,500.00`) agrupa los miles sobre el propio string, así que ningún monto pierde precisión. Un DTO fuera de contrato (monto, tipo, moneda o fecha inválidos) se muestra como error inesperado en vez de romper la pantalla.
- Políticas de caché de Apollo: la lista, el detalle y el resumen usan `cache-and-network`, porque el saldo cambia por movimientos hechos fuera de este dispositivo: se pinta al instante lo que hay en caché y siempre se revalida. `me` queda en `cache-first`, porque el perfil no cambia durante la sesión. Ante un error de revalidación se conserva en pantalla lo último que se tenía.
- `BalanceSummary` no tiene `id`: se normaliza por `accountId`, un resumen por cuenta. `Query.account` lee primero la cuenta ya cacheada por la lista, así el detalle aparece sin espera mientras se refresca.
- Al crear una cuenta, la respuesta de la mutación se agrega a `Query.accounts` en la caché, al final porque la lista va de la más antigua a la más reciente; la lista no se vuelve a pedir.
- Mensajes por operación: al abrir una cuenta, `CONFLICT` es "Alcanzaste el máximo de cuentas permitidas.", y en el detalle, `NOT_FOUND` es "No encontramos esta cuenta." (ajena o inexistente, sin distinguirlas). El backend también usa `CONFLICT` si la creación espera más de 5 s por el bloqueo; es muy raro y no se distingue sin leer el mensaje técnico, así que se muestra el del tope.
- Una misma acción se llama igual en toda la app ("Cerrar sesión", "Reintentar", "Iniciar sesión", "Registrarme", "Nueva cuenta", "Crear cuenta", "Nueva transacción", "Registrar", "Quitar"): esos textos viven en `mobile/src/utils/labels.ts`.

**App móvil: transacciones y movimientos (bloque 8)**
- `idempotencyKey` con `expo-crypto` (`randomUUID`). Ni React Native 0.88 ni el runtime de Expo 58 traen `crypto.randomUUID` ni `crypto.getRandomValues` globales; el paquete `uuid` necesitaría además un polyfill, y `expo-crypto` es una sola dependencia del SDK, incluida en Expo Go, síncrona y con el generador seguro del sistema.
- La key pertenece a un intento: se reutiliza mientras el usuario reintenta los mismos datos, porque tras un error de red o de tiempo de espera la petición pudo llegar al servidor y el backend devuelve la original sin repetirla. Se renueva tras un éxito o al cambiar cualquier dato. Un segundo toque mientras se envía se une a la petición en curso.
- El monto escrito solo se valida en formato (positivo, hasta dos decimales) y se envía normalizado (`"1500"` → `"1500.00"`); el tope y el saldo los decide el backend. La coma no se convierte, porque "1,500" es ambiguo: el error explica cómo escribirlo.
- Tras registrar se vuelven a pedir solo `Account`, `BalanceSummary` y `Transactions` de esa cuenta, y el formulario espera esa respuesta antes de volver al detalle, que aparece ya actualizado. No se calculan totales en el cliente: un reintento idempotente devuelve la transacción original (sumarla otra vez duplicaría los totales) y otro dispositivo puede mover la cuenta. La lista de cuentas no se vuelve a pedir: el saldo le llega por la cuenta normalizada. El formulario lee el saldo disponible de la caché con `useFragment`, sin una consulta propia que también se refrescaría.
- Deduplicación de consultas desactivada en el cliente: un refetch tras una escritura debe ser su propia petición. Deduplicado, se uniría a una lectura en vuelo pedida antes de la escritura y mostraría datos viejos. Cada consulta tiene un solo consumidor, así que no se pierde nada.
- Los movimientos viven en el detalle de la cuenta, que es un solo `FlatList`: la cabecera lleva la cuenta, el resumen, "Nueva transacción" y los filtros. Saldo, resumen e historial (`balanceAfter`) se ven y se refrescan juntos con un solo pull-to-refresh, sin anidar una lista virtualizada en otra.
- Paginación en la caché: `transactions` usa `keyArgs: ['accountId', 'filter']` (una lista por cuenta y filtro, así que cambiar un filtro empieza en su primera página). Una página sin cursor reemplaza la lista (carga, refresco, refetch) y una página después de un cursor se agrega sin repetir ids.
- El filtro se arma en un solo lugar (`buildTransactionFilter`), que omite los campos vacíos y no envía `filter` cuando no hay ninguno; así "sin filtros" y "quité el último filtro" son la misma lista en caché. Las fechas se eligen en la zona del dispositivo y se envían con su offset: "desde" al inicio del día y "hasta" a su último milisegundo, inclusivos como espera el backend. Un "desde" posterior a "hasta" se muestra como error y no se aplica.
- Cada movimiento se lee completo para lectores de pantalla ("Crédito de RD$1,000.00, Depósito, 30/11/2026 19:45, saldo RD$1,000.00"), y el tipo va escrito, no solo como color.

## Puesta en marcha

### Requisitos

- Node.js 22.13 o superior y npm.
- Docker con Docker Compose.

### Infraestructura local

`docker-compose.yml` levanta PostgreSQL 17 y Redis 7. Al crear el volumen por primera vez, el script `docker/postgres/create-test-database.sh` crea también la base de datos de pruebas.

```bash
docker compose up -d
docker compose ps
```

Ambos servicios deben aparecer como `healthy`. El Compose usa por defecto las credenciales de `backend/.env.example`; para cambiarlas, se definen las variables (`POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_TEST_DB`, `POSTGRES_PORT`, `REDIS_PORT`) en un `.env` en la raíz.

| Servicio   | Host             | Credenciales por defecto                    |
| ---------- | ---------------- | ------------------------------------------- |
| PostgreSQL | `localhost:5432` | usuario `qik`, contraseña `qik`             |
| Redis      | `localhost:6379` | sin contraseña                              |

Bases de datos: `qik_ledger` (desarrollo) y `qik_ledger_test` (pruebas e2e).

> El script de init solo corre con el volumen vacío. Si cambias `POSTGRES_TEST_DB` después del primer arranque, recrea el volumen con `docker compose down -v` (borra los datos).

### Backend

```bash
cd backend
cp .env.example .env
npm install
npm run migration:run
npm run start:dev
```

Cada variable está documentada en `backend/.env.example`. Si falta o es inválida alguna obligatoria, la app no arranca e indica cuál. `JWT_SECRET` exige al menos 32 caracteres; el valor del ejemplo es un marcador solo para desarrollo local.

> En producción se reemplazan todas las credenciales y secretos: `JWT_SECRET` por un valor aleatorio largo y las credenciales de PostgreSQL de desarrollo (`qik`/`qik`).

- API: `http://localhost:3000`
- Swagger: `http://localhost:3000/docs` (deshabilitado con `NODE_ENV=production`)
- GraphQL: `http://localhost:3000/graphql`
- Health check: `GET http://localhost:3000/health` responde `200` si PostgreSQL y Redis responden, `503` indicando cuál falla si no.

Los logs salen en JSON por la salida estándar. Cada respuesta incluye el header `X-Request-Id`, que también aparece en el log de la petición; en `/graphql` el log incluye además el `operationName`.

### Scripts del backend

| Script                       | Descripción                                                     |
| ---------------------------- | --------------------------------------------------------------- |
| `npm run start:dev`          | Arranca en modo watch.                                          |
| `npm run build`              | Compila a `dist/`.                                              |
| `npm run start:prod`         | Ejecuta la build compilada.                                     |
| `npm run lint`               | ESLint sin warnings permitidos.                                 |
| `npm run format`             | Aplica Prettier.                                                |
| `npm test`                   | Pruebas unitarias.                                              |
| `npm run test:cov`           | Pruebas unitarias con cobertura.                                |
| `npm run test:e2e`           | Pruebas e2e contra PostgreSQL y Redis reales (Compose arriba).  |
| `npm run migration:generate` | Genera una migración a partir de las entidades.                 |
| `npm run migration:run`      | Aplica las migraciones pendientes.                              |
| `npm run migration:revert`   | Revierte la última migración.                                   |

Las migraciones se generan con un nombre:

```bash
npm run migration:generate -- src/database/migrations/NombreDeLaMigracion
```

### App móvil

Requisitos: Android Studio con un emulador Android creado (por ejemplo un Pixel con una imagen reciente) y el backend corriendo en `http://localhost:3000`.

```bash
cd mobile
cp .env.example .env
npm install
npm run android
```

`npm run android` arranca Metro, abre el emulador si no está abierto e instala Expo Go en él para cargar la app.

- `EXPO_PUBLIC_API_URL` en `mobile/.env` es la URL del backend. En el emulador Android es `http://10.0.2.2:3000` (10.0.2.2 es la máquina anfitriona vista desde el emulador). En un dispositivo físico con Expo Go se usa la IP de la computadora en la red local, por ejemplo `http://192.168.1.20:3000`, con el teléfono en la misma red.
- La variable se incrusta al empaquetar: después de cambiarla hay que reiniciar Metro con `npx expo start --clear`.

| Script                     | Descripción                                                      |
| -------------------------- | ---------------------------------------------------------------- |
| `npm run android`          | Metro y la app en el emulador Android.                           |
| `npm start`                | Solo Metro (luego `a` para Android).                             |
| `npm run lint`             | ESLint sin warnings permitidos.                                  |
| `npm run format:check`     | Verifica el formato con Prettier.                                |
| `npm run typecheck`        | TypeScript sin emitir.                                           |
| `npm test`                 | Pruebas unitarias.                                               |
| `npm run test:integration` | Pruebas de integración.                                          |
| `npm run test:cov`         | Ambos niveles con cobertura.                                     |

## API

| Operación                                                    | Tipo             | Descripción                                                     |
| ------------------------------------------------------------ | ---------------- | --------------------------------------------------------------- |
| `POST /auth/register`                                        | REST, público    | Crea un usuario y devuelve un token.                            |
| `POST /auth/login`                                           | REST, público    | Cambia email y contraseña por un token.                         |
| `GET /health`                                                | REST, público    | Estado de PostgreSQL y Redis.                                   |
| `me`                                                         | Query            | Usuario autenticado.                                            |
| `createAccount(input: { type, currency })`                   | Mutation         | Abre una cuenta con saldo `"0.00"`.                             |
| `accounts`                                                   | Query            | Cuentas del usuario, de la más antigua a la más reciente.       |
| `account(id)`                                                | Query            | Detalle de una cuenta propia.                                   |
| `accountBalance(id)`                                         | Query            | Saldo y moneda de una cuenta propia.                            |
| `createTransaction(input)`                                   | Mutation         | Registra un crédito o un débito, idempotente.                   |
| `transactions(accountId, filter, first, after)`              | Query            | Movimientos de una cuenta propia, paginados por cursor.         |
| `balanceSummary(accountId)`                                  | Query            | Saldo actual, totales de créditos y débitos, y cantidad.        |

Todo lo que no es público exige `Authorization: Bearer <accessToken>` y solo ve los datos del usuario del token.

### Autenticación

REST solo para autenticación (documentado en Swagger):

| Endpoint              | Cuerpo                           | Respuesta                                          |
| --------------------- | -------------------------------- | -------------------------------------------------- |
| `POST /auth/register` | `email`, `password`, `fullName`  | `201` con `accessToken`, `expiresIn` (segundos) y `user` (`id`, `email`, `fullName`) |
| `POST /auth/login`    | `email`, `password`              | `200` con el mismo cuerpo                          |

- El email se recorta y se guarda en minúsculas; el login aplica la misma normalización.
- Contraseña: mínimo 8 caracteres, al menos una letra y un dígito, máximo 72 bytes (límite de bcrypt). Se guarda con bcrypt (`BCRYPT_ROUNDS`).
- Credenciales inválidas responden `401 UNAUTHENTICATED` con el mismo mensaje y el mismo costo de cómputo exista o no el email.
- Un email ya registrado responde `409 CONFLICT`. Esto revela que el email existe; es un trade-off aceptado para dar un error claro en el registro, mitigado con el rate limiting.
- El token es un JWT HS256 sin refresh token, con vigencia `JWT_EXPIRES_IN_SECONDS`. Se envía como `Authorization: Bearer <token>`.
- Toda ruta y operación GraphQL exige token salvo `/auth/*` y `/health`.

**Rate limiting.** `register` y `login` admiten `AUTH_THROTTLE_LIMIT` peticiones por IP y por endpoint cada `AUTH_THROTTLE_TTL_SECONDS`; al superarlo responden `429 TOO_MANY_REQUESTS` con el header `Retry-After`. Los contadores viven en Redis. Si Redis no responde, la petición se deja pasar y se registra el error (fail-open), para que una caída de Redis no impida iniciar sesión; el costo de bcrypt sigue limitando la fuerza bruta. El límite usa la IP de la conexión: detrás de un proxy habría que configurar `trust proxy`.

### GraphQL

API code-first con Apollo Server en `/graphql`. Fuera de producción, abrir esa URL en el navegador muestra Apollo Sandbox (reemplazo oficial de GraphQL Playground); en producción la introspección y la página de inicio están deshabilitadas. El esquema generado se versiona en `backend/schema.gql` y se regenera al arrancar fuera de producción.

Para autenticarse en Sandbox, agrega en *Headers* `Authorization: Bearer <accessToken>`:

```graphql
query Me {
  me {
    id
    email
    fullName
  }
}
```

Los errores usan `extensions.code` con los mismos códigos que REST; los de validación incluyen `extensions.details`:

```json
{ "errors": [{ "message": "Authentication required", "path": ["me"], "extensions": { "code": "UNAUTHENTICATED" } }], "data": null }
```

Consultas mal formadas o con campos inexistentes responden `BAD_USER_INPUT`. Nunca se incluyen stack traces.

### Cuentas

```graphql
mutation CreateAccount($input: CreateAccountInput!) {
  createAccount(input: $input) {
    id
    accountNumber
    type
    currency
    balance
    createdAt
  }
}
```

```json
{ "input": { "type": "SAVINGS", "currency": "DOP" } }
```

- `type`: `SAVINGS` | `CHECKING`. `currency`: `DOP` | `USD`, fija para toda la vida de la cuenta.
- `accountNumber`: 10 dígitos generados por el servidor, únicos.
- Los montos se exponen como string decimal con dos decimales (`"1500.00"`).
- Cada usuario puede tener hasta `MAX_ACCOUNTS_PER_USER` cuentas (10 por defecto); la siguiente responde `CONFLICT`.
- Una cuenta ajena o inexistente responde `NOT_FOUND` con el mismo mensaje. Un `id` que no es UUID responde `BAD_USER_INPUT` con `details`.

### Transacciones

`createTransaction` registra un crédito o un débito sobre una cuenta propia y actualiza su saldo en la misma transacción de base de datos.

```graphql
mutation CreateTransaction($input: CreateTransactionInput!) {
  createTransaction(input: $input) {
    id
    accountId
    type
    amount
    balanceAfter
    description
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

- `type`: `CREDIT` suma al saldo, `DEBIT` resta. `amount`: string decimal mayor que cero, con hasta dos decimales y como máximo `MAX_TRANSACTION_AMOUNT` (`1000000000.00` por defecto). `description`: opcional, se recorta, de 1 a 140 caracteres.
- `balanceAfter` es el saldo de la cuenta justo después del movimiento; el saldo de la cuenta siempre coincide con el `balanceAfter` del último.
- Los movimientos son inmutables: no hay operaciones para editarlos ni borrarlos, y la base de datos rechaza `UPDATE` y `DELETE` sobre la tabla.
- **Idempotencia.** El cliente genera un `idempotencyKey` (UUID) por operación y lo reutiliza en cada reintento. La key es única por cuenta: repetirla con los mismos `type`, `amount` y `description` devuelve la transacción original sin aplicarla otra vez; con datos distintos responde `CONFLICT`. Un intento que falló (por ejemplo, `INSUFFICIENT_FUNDS`) no deja registro, así que un reintento se evalúa de nuevo.

| Código               | Cuándo                                                                                  |
| -------------------- | --------------------------------------------------------------------------------------- |
| `BAD_USER_INPUT`     | Monto mal formado, cero, negativo, con más de dos decimales o sobre el tope; UUID inválido; descripción vacía o larga. Incluye `details` con el campo. |
| `NOT_FOUND`          | La cuenta no existe o es de otro usuario (mismo mensaje en ambos casos).               |
| `INSUFFICIENT_FUNDS` | El débito dejaría el saldo por debajo de cero. No se escribe nada.                     |
| `CONFLICT`           | `idempotencyKey` reutilizada con otros datos, o la cuenta siguió bloqueada por otra operación más de 5 s (`Account is busy, retry the request`; reintentar con la misma key es seguro). |

### Movimientos

`transactions` lista los movimientos de una cuenta propia del más reciente al más antiguo. El `balanceAfter` de cada uno forma el historial de balance.

```graphql
query Transactions($accountId: ID!, $filter: TransactionFilterInput, $first: Int, $after: String) {
  transactions(accountId: $accountId, filter: $filter, first: $first, after: $after) {
    items {
      id
      type
      amount
      balanceAfter
      description
      createdAt
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
}
```

```json
{
  "accountId": "<id de una cuenta propia>",
  "filter": {
    "type": "CREDIT",
    "from": "2026-11-30T00:00:00.000-04:00",
    "to": "2026-11-30T23:59:59.999-04:00"
  },
  "first": 20
}
```

- `first`: de 1 a 50, 20 por defecto.
- `after`: el `endCursor` de la página anterior; se omite en la primera. Cuando `hasNextPage` es `false` no hay más páginas. El cursor es opaco: no debe construirse ni modificarse.
- `filter` es opcional y cada campo también: `type` (`CREDIT` | `DEBIT`), `from` y `to` en ISO 8601 con offset (`Z` o `±hh:mm`), ambos inclusivos.
- `BAD_USER_INPUT` con `details` si `first` está fuera de rango, el cursor no es válido, una fecha no tiene offset o `from` es posterior a `to`. `NOT_FOUND` para una cuenta ajena o inexistente.

### Resumen de balance

```graphql
query BalanceSummary($accountId: ID!) {
  balanceSummary(accountId: $accountId) {
    accountId
    currency
    currentBalance
    totalCredits
    totalDebits
    transactionCount
  }
}
```

- Totales de toda la vida de la cuenta, sin rango de fechas. `currentBalance = totalCredits − totalDebits`.
- Se guarda en Redis en `balance-summary:{accountId}` durante `BALANCE_SUMMARY_CACHE_TTL_SECONDS` (300 por defecto) y se borra al registrar cada movimiento de la cuenta. Si Redis no está disponible, responde igual desde PostgreSQL.
- `NOT_FOUND` para una cuenta ajena o inexistente.

### Formato de errores

Los errores REST responden con un cuerpo uniforme y un código estable:

```json
{ "code": "BAD_USER_INPUT", "message": "Validation failed", "details": [{ "field": "email", "messages": ["email must be an email"] }] }
```

Códigos: `UNAUTHENTICATED`, `NOT_FOUND`, `BAD_USER_INPUT`, `INSUFFICIENT_FUNDS`, `CONFLICT`, `TOO_MANY_REQUESTS`, `INTERNAL_SERVER_ERROR`. Nunca se exponen stack traces ni detalles internos.

## Tests

### Backend

```bash
cd backend
npm run test:cov
npm run test:e2e
```

- **Unitarios** (`src/**/*.spec.ts`, junto al código): `Money`, reglas de las entidades, servicios con repositorios en memoria, adaptadores de Redis sobre un cliente falso (incluida la caída de Redis y la carrera de la caché del resumen), validación del entorno y traducción de errores. Umbral del 90% de líneas, funciones y sentencias en `domain` y `application`.
- **E2e** (`test/*.e2e-spec.ts`): la app completa contra PostgreSQL y Redis reales. Cubren camino feliz, validaciones, acceso a cuentas ajenas, idempotencia y concurrencia de movimientos, paginación sin duplicados ni huecos, filtros por tipo y por fecha con offset, coherencia de `balanceAfter`, resumen contra un `SUM` directo en la base de datos, invalidación y versión de la caché, y que ningún error expone stack traces ni SQL.

Las pruebas e2e usan `DB_TEST_NAME` y `REDIS_TEST_DB` en lugar de `DB_NAME` y `REDIS_DB`, aplican las migraciones sobre la base de pruebas antes de correr, vacían las tablas (`TRUNCATE`) y el índice de Redis (`FLUSHDB`) entre pruebas, y se niegan a ejecutar si coinciden con las de desarrollo. Corren en serie (`--runInBand`).

### App móvil

```bash
cd mobile
npm test
npm run test:integration
npm run test:cov
```

Las pruebas verifican lo que el usuario ve y hace (textos, estados de carga y deshabilitado, errores en español, navegación), no detalles de implementación. No necesitan el backend.

- **Unitarias** (`mobile/src/**/*.test.ts(x)`, junto al código):
  - dominio y formato: `Amount` con valores inválidos, normalización del monto escrito (`"1500"` → `"1500.00"`), montos por moneda (incluso mayores que `Number.MAX_SAFE_INTEGER`), fechas y límites del día local, mappers
  - API: mapeo de errores, transporte, cliente REST de auth, cliente Apollo (`Bearer` y cierre de sesión ante `UNAUTHENTICATED`), las políticas de la caché (incluida la paginación sin repetidos) y el armado del filtro de movimientos
  - `SessionProvider` y los hooks (cuentas, creación con actualización de la lista en caché sin otra consulta, resumen, movimientos con `loadMore`, registro de transacciones: misma key al reintentar, key nueva tras un éxito o al cambiar un dato, segundo toque unido a la petición en curso, refresco de lo afectado)
  - componentes y pantallas con `MockedProvider` sobre la caché real de la app, en sus estados de carga, error, vacío y deshabilitado
- **Integración** (`mobile/test/integration/`): la app completa con navegación, sesión y Apollo reales; solo se simulan `fetch` y el almacenamiento seguro del dispositivo. Las respuestas se enrutan por ruta REST u `operationName` de GraphQL, porque varias consultas corren en paralelo. Cubren:
  - sin sesión → registro → cuentas con el nombre → cierre de sesión → login
  - sesión restaurada, sesión expirada (`UNAUTHENTICATED` vuelve al login y borra el token) y backend caído con reintento
  - lista vacía → crear cuenta → aparece sin volver a pedir la lista → detalle con su resumen
  - montos formateados por moneda, tope de cuentas, cuenta ajena o inexistente (`NOT_FOUND`)
  - crédito que actualiza saldo, resumen y movimientos pidiendo solo esas tres consultas (la lista de cuentas no se vuelve a pedir), débito con fondos insuficientes sin cambios, error de red seguido de un reintento con la misma `idempotencyKey`, dos páginas de movimientos sin repetidos y filtros que reinician la lista y vuelven a la lista sin filtros
  - errores del backend en Login y Registro
- Umbral de cobertura global del 70% (`npm run test:cov`, ambos niveles).

## Mejoras futuras

- Rate limiting también en `/graphql`, por usuario, además del de `/auth/*`.
- Si el filtro por tipo se vuelve frecuente en cuentas con muchos movimientos de un solo tipo, un índice `(account_id, type, created_at, id)`; hoy el índice existente lo resuelve filtrando filas dentro del `LIMIT`.
- Protección ante estampida de la caché del resumen (single-flight por cuenta) si se mide carga concurrente sobre una misma cuenta.
- Headers de seguridad (`Strict-Transport-Security`, etc.) y TLS en el proxy de entrada al desplegar.
