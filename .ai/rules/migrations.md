---
paths:
  - 'database/migrations/**'
---

# Migrations

## Portable normalized unique indexes
Back case/outer-space-insensitive business uniqueness with normalized columns and UNIQUE indexes instead of relying on database collation. For nullable hierarchy scopes, index a non-null scope key such as 0 for roots.

## Postgres only: no driver branches
Dev, tests and production all run PostgreSQL (since 2026-12; before that dev/tests ran SQLite). Write plain Postgres DDL and never branch on `DB::getDriverName()`. The SQLite branch in `add_price_list_id_to_sales_table` and the inline/tolerance patterns below are leftovers of that era: leave old migrations untouched, but don't copy the workaround into new ones.

## CHECK constraints go inline via rawColumn
Declare a CHECK inline on the column, as the existing tables do:

    $table->rawColumn('quantity', 'decimal(12, 3) check (quantity >= 0)')->default(0);

See `create_stock_balances_table` and `create_stock_movement_items_table`. `ALTER TABLE ... ADD CONSTRAINT` also works now, for a constraint added to an existing table.

## Partial unique indexes and money equalities in CHECKs
- "At most one open X" rules are partial unique indexes created with `DB::statement("create unique index ... on t (col) where status = 'abierta'")` after `Schema::create()`. See `create_cash_sessions_table`.
- Existing CHECKs that compare sums of money (`net + vat = total`) use a half-cent tolerance, `abs(a + b - c) < 0.005`, because SQLite stored decimals as floats. Postgres `numeric` is exact, so a new CHECK doesn't need the tolerance as long as the app writes values already rounded to the column's scale. See `create_invoices_table`, `revise_sale_items_for_vat`.
- A column CHECK may reference other columns of the same row. Use it for state/timestamp pairs such as `(status = 'cerrada' and closed_at is not null) or (status = 'abierta' and closed_at is null)`.

## Migrations use literal values, never enum cases
Write role/status values in migrations as string literals ('personal_interno', 'cliente'), not `UserRole::X->value`. Enum cases get renamed or removed later (Sprint 5 dropped UserRole::PersonalInterno), and an old migration that references them breaks `migrate:fresh` and the test suite. The past state the migration describes has to stay frozen in the migration itself.
