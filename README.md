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
npm run start:dev
```

Cada variable está documentada en `backend/.env.example`. Si falta o es inválida alguna obligatoria, la app no arranca e indica cuál.

- API: `http://localhost:3000`
- Swagger: `http://localhost:3000/docs` (deshabilitado con `NODE_ENV=production`)
- Health check: `GET http://localhost:3000/health` responde `200` si PostgreSQL y Redis responden, `503` indicando cuál falla si no.

Los logs salen en JSON por la salida estándar. Cada respuesta incluye el header `X-Request-Id`, que también aparece en el log de la petición.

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
