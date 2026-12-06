---
paths:
  - 'app/Actions/**'
---

# Actions

## No lockForUpdate() on aggregates (max/count/sum)
Postgres rejects `SELECT max(...) ... FOR UPDATE` (SQLSTATE 0A000). To serialize a "next number" sequence, lock the parent row (e.g. the PointOfSale in IssueInvoice) and run the aggregate unlocked; keep a UNIQUE index as the safety net. Same family: `distinct()->pluck()` on a relation with an orderBy fails in Postgres. The test suite runs on Postgres, so it catches both.
