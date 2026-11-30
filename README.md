# Qik Accounts & Ledger

Servicio de cuentas y libro mayor: backend en NestJS y app móvil en React Native.

## Requisitos

- Node.js 22.12 o superior y npm.
- Docker con Docker Compose.

## Infraestructura local

`docker-compose.yml` levanta PostgreSQL 17 y Redis 7. Al crear el volumen por primera vez, el script `docker/postgres/create-test-database.sh` crea también la base de datos de pruebas.

```bash
docker compose up -d
docker compose ps
```

Ambos servicios deben aparecer como `healthy`. No hace falta un `.env` en la raíz: el Compose trae valores por defecto que coinciden con `backend/.env.example`. Para cambiar credenciales o puertos, copia `.env.example` a `.env` en la raíz y ajusta también `backend/.env`.

| Servicio   | Host             | Credenciales por defecto                    |
| ---------- | ---------------- | ------------------------------------------- |
| PostgreSQL | `localhost:5432` | usuario `qik`, contraseña `qik`             |
| Redis      | `localhost:6379` | sin contraseña                              |

Bases de datos: `qik_ledger` (desarrollo) y `qik_ledger_test` (pruebas e2e).

> El script de init solo corre con el volumen vacío. Si cambias `POSTGRES_TEST_DB` después del primer arranque, recrea el volumen con `docker compose down -v` (borra los datos).

## Backend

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

Todas las operaciones exigen token y solo ven las cuentas del usuario autenticado.

| Operación                                  | Tipo     | Descripción                                                |
| ------------------------------------------ | -------- | ---------------------------------------------------------- |
| `createAccount(input: { type, currency })` | Mutation | Abre una cuenta con saldo `"0.00"`.                        |
| `accounts`                                 | Query    | Cuentas del usuario, de la más antigua a la más reciente.  |
| `account(id)`                              | Query    | Detalle de una cuenta propia.                              |
| `accountBalance(id)`                       | Query    | `accountId`, `balance` y `currency` de una cuenta propia.  |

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

### Scripts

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

Las pruebas e2e usan `DB_TEST_NAME` y `REDIS_TEST_DB` en lugar de `DB_NAME` y `REDIS_DB`, aplican las migraciones sobre la base de pruebas antes de correr y se niegan a ejecutar si coinciden con las de desarrollo.

Las migraciones se generan con un nombre:

```bash
npm run migration:generate -- src/database/migrations/NombreDeLaMigracion
```

### Formato de errores

Los errores REST responden con un cuerpo uniforme y un código estable:

```json
{ "code": "BAD_USER_INPUT", "message": "Validation failed", "details": [{ "field": "email", "messages": ["email must be an email"] }] }
```

Códigos: `UNAUTHENTICATED`, `NOT_FOUND`, `BAD_USER_INPUT`, `INSUFFICIENT_FUNDS`, `CONFLICT`, `TOO_MANY_REQUESTS`, `INTERNAL_SERVER_ERROR`. Nunca se exponen stack traces ni detalles internos.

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
