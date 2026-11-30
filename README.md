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
