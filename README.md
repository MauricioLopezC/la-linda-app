# La Linda App

Sistema de gestión (estilo ERP) para Supermercados La Linda: catálogo de productos, listas de
precios, stock multi-depósito, compras a proveedores, ventas/facturación y canal de e-commerce,
con un dashboard de ingresos y gastos.

Construido con Laravel 13 + Inertia/React.

## Requisitos

- PHP >= 8.3 (el CI corre sobre 8.5)
- Composer 2.x
- Node.js 22.x + pnpm (versión fijada en `packageManager` de `package.json`; con Corepack: `corepack enable`)
- Docker con Compose v2 (levanta PostgreSQL 17, el mismo motor que producción, para desarrollo y tests)

## Puesta en marcha

Cloná el repo y corré:

```
composer run setup
```

Este comando hace todo lo necesario para levantar el entorno local:

- `composer install`
- copia `.env.example` a `.env` (si no existe)
- `php artisan key:generate`
- `docker compose up -d --wait` (levanta PostgreSQL según `compose.yaml`, con los `DB_*` del `.env`)
- `php artisan migrate --force`
- `pnpm install`
- `pnpm run build`

Para cargar los datos de demostración: `php artisan db:seed`.

Después, para levantar el servidor de desarrollo (Laravel + Vite + queue; también se asegura de que
el contenedor de PostgreSQL esté corriendo):

```
composer run dev
```

La app queda disponible en `http://localhost:8000`.

## Sincronización tras `git pull`

Cuando bajes cambios del repositorio remoto (`git pull`), corre:

```
composer run sync
```

Este comando instala nuevas dependencias de PHP y Node (`composer install` y `pnpm install`) y aplica migraciones pendientes (`php artisan migrate --force`).

> [!TIP]
> Al ejecutar `composer run dev`, las migraciones pendientes también se ejecutan automáticamente antes de levantar el servidor.

## Problemas comunes

- **`Connection refused` al conectar con la base**: el contenedor de PostgreSQL no está corriendo.
  Levantalo con `docker compose up -d --wait` (`composer run dev` lo hace solo).
- **El puerto 5432 ya está en uso** (otro Postgres en tu máquina): cambiá `DB_PORT` en tu `.env`
  (por ejemplo a `5433`) y corré `docker compose up -d` de nuevo; el contenedor publica el puerto
  que diga el `.env`.
- **Falta la base `la_linda_testing`**: el contenedor la crea la primera vez que arranca con el
  volumen vacío. Si el volumen es anterior, creala a mano:
  `docker compose exec pgsql createdb -U la_linda la_linda_testing` (o recreá el volumen con
  `docker compose down -v`, que borra los datos de desarrollo).

## Tests y calidad de código

```
composer run test      # tests (Pest) + lint + análisis de tipos
composer run ci:check  # lo mismo que corre el CI: lint, formato, tipos y tests
```

Los tests corren contra PostgreSQL, en la base `la_linda_testing` del mismo contenedor (no en
SQLite), así que necesitan el contenedor levantado.

Ver [CONTRIBUTING.md](CONTRIBUTING.md) para el flujo de ramas y Pull Requests.
