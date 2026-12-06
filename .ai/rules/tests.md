---
paths:
  - 'tests/**'
---

# Tests

## Expected constraint violations go inside inSavepoint()
Production runs Postgres: a failed statement there aborts the whole RefreshDatabase transaction, so any query after an expected QueryException fails with SQLSTATE 25P02 (SQLite never shows this). When a test asserts a constraint violation and keeps going, wrap the statement: `expect(inSavepoint(fn () => ...))->toThrow(QueryException::class)`. The helper in tests/Pest.php runs it in DB::transaction, i.e. a savepoint.

## The suite runs on PostgreSQL, like production
phpunit.xml points at the `la_linda_testing` database of the `compose.yaml` container (created by its init script; host, port and credentials come from `.env`). There is no SQLite fallback: don't add `getDriverName()` skips or branches.

## Tests that commit data must clean up
A test that runs outside RefreshDatabase's transaction (e.g. `tests/Unit/WebOrderReservationConcurrencyTest.php`, whose worker processes need committed rows) must leave the database empty: it uses `afterEach` with `migrate:fresh`. Rows left behind leak into every later test (its online warehouse broke ~220 tests through the single-active-online-channel index).

## Parallel runs: one suite at a time
`composer run test` uses `php artisan test --parallel`: each process gets its own `la_linda_testing_test_N` database. Two suites running at once on the same machine (e.g. an agent and a terminal) share those databases and fail at random. If a parallel run fails out of nowhere, rerun it alone before debugging.

## CI shards the suite by tests/.pest/shards.json
CI runs Pest in 2 parallel shards (`vendor/bin/pest --parallel --shard=N/2`), split by the per-class timings in `tests/.pest/shards.json`. New test classes still run (spread round-robin, with an "out of date" warning), but after adding a slow test file regenerate it with `vendor/bin/pest --parallel --update-shards` and commit it. `php artisan test` can't combine --shard with --parallel, so CI calls Pest directly. Tests run with `withoutVite()` (tests/TestCase.php): don't make them depend on built assets.
