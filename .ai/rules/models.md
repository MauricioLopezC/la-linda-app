---
paths:
  - 'app/Models/**'
---

# Models

## Portable normalized uniqueness
When business uniqueness ignores case or outer whitespace, persist a normalized comparison column populated by NormalizesUniqueAttributes and back it with a UNIQUE index instead of relying on database collation. For nullable hierarchy scopes, use a non-null scope key such as 0 for roots.

## Use native PHP enums for multi-state fields, not booleans
When a domain field has explicit enumerated states (e.g. Article's status: `active`/`inactive`), define a string-backed enum in `app/Enums/{Module}/...` and cast the column to it via `casts()` — don't extend the `is_active` boolean pattern with extra flags. `App\Enums\Catalog\ArticleStatus` (with a `label()` method for Spanish UI labels) is a reference example. Binary fields without domain-specific state transitions continue using `is_active` boolean + `scopeActive()`.

## Comparar columnas `date` en SQL con whereDate, no con where
Al comparar una columna con cast `date` contra un string de fecha, usar `whereDate()` / `orWhereDate()`. La regla nació cuando dev/tests corrían SQLite (que guardaba `Y-m-d H:i:s` y rompía la comparación de strings para el mismo día); hoy todo corre en Postgres, pero `whereDate` deja explícita la intención y es la convención del código.

Encontrado en `PriceList::scopeCurrentlyValid()` y `scopeOverlapping()`, donde además hacía que dos periodos que se tocan en un mismo día no se detectaran como superpuestos.
