# GraphQL Cost & Performance Lab
## Testing N+1, Depth Bombs, and Over-Fetching in Serverless GraphQL

A runnable AWS environment with four GraphQL Lambda variants — two anti-patterns, two solutions — wired to DynamoDB. Designed to produce real, measurable differences in latency and infrastructure cost.

**The story:** Two librarians. Same patron request. Wildly different AWS bills.

---

## Architecture

```
API Gateway (HTTP API)
├── POST /naive       → Lambda (N+1 anti-pattern)
├── POST /dataloader  → Lambda (DataLoader batching)
├── POST /unbounded   → Lambda (no depth/complexity limits)
└── POST /optimized   → Lambda (full guardrails)

DynamoDB (PAY_PER_REQUEST)
├── library-books     (GSI: authorId, sectionId)
├── library-authors
├── library-patrons
├── library-loans     (GSI: patronId, bookId)
├── library-reviews   (GSI: bookId, patronId)
└── library-sections
```

---

## What each variant demonstrates

| Variant | Anti-pattern | Key behaviour |
|---------|-------------|---------------|
| `/naive` | N+1 resolvers | Every resolver fires an individual DynamoDB call — 701 calls for 100 patrons |
| `/dataloader` | — (solution) | DataLoader batches all IDs into BatchGetItem — 4 DynamoDB calls for same query |
| `/unbounded` | No query limits | Accepts depth-bomb queries, Lambda times out at 30 s |
| `/optimized` | — (solution) | Depth limit + complexity scoring + response cache — rejects attack in <5 ms |

---

## Prerequisites

- AWS CLI configured (`aws configure`)
- Terraform >= 1.6
- Node.js >= 20
- Artillery (`npm install -g artillery`)

---

## Deploy

```bash
# 1. Copy and fill variables
cp terraform/terraform.tfvars.example terraform/terraform.tfvars

# 2. Build Lambda functions, deploy infra, and seed DynamoDB
bash scripts/deploy.sh
```

---

## Run Experiments

```bash
bash scripts/run-experiments.sh
```

This exports `API_BASE_URL` from Terraform output and runs three Artillery load tests:

1. **Naive N+1** — watch Lambda Duration P99 spike in CloudWatch
2. **DataLoader** — same query, same load, compare the P99 drop
3. **Depth bomb** — `/unbounded` times out, `/optimized` rejects instantly

**What to capture during runs:**
- CloudWatch Dashboard → Lambda Duration P99 (naive vs dataloader = dramatic diff)
- X-Ray Traces → DynamoDB call count per request (701 vs 4)
- DynamoDB → ConsumedReadCapacityUnits during each experiment

---

## Key Numbers (expected from default seed data)

| Query | Variant | DynamoDB calls | Expected P99 latency |
|-------|---------|----------------|---------------------|
| patrons + loans + books + authors | Naive | 701 | ~8,000 ms |
| Same query | DataLoader | 4 | ~400 ms |
| Depth bomb query | Unbounded | timeout | 30,000 ms |
| Depth bomb query | Optimized | 0 (rejected) | <5 ms |

---

## Observed Results (real AWS run, ~1,200 requests per variant)

See [`experiments/cost/cost-analysis.md`](experiments/cost/cost-analysis.md) for full numbers.

| Variant | Avg duration | Max duration | Error rate |
|---------|-------------|-------------|-----------|
| naive | 4,122 ms | 8,892 ms | ~0% |
| dataloader | 687 ms | 2,979 ms | 0% |
| unbounded | 30,000 ms | 30,000 ms | 100% (timeout) |
| optimized | 17 ms | 188 ms | 0% |

---

## Destroy (stop billing)

```bash
bash scripts/destroy.sh
```

**Estimated cost:** $1–3/day while running (DynamoDB on-demand + Lambda + API Gateway).

---

## Project structure

```
src/
  lambda/
    naive/        # Anti-pattern: individual GetItem per resolver
    dataloader/   # Solution: DataLoader batching + depth limit
    unbounded/    # Anti-pattern: no validation rules
    optimized/    # Solution: DataLoader + depth + complexity + cache
  schema/         # Shared GraphQL schema
  seed/           # DynamoDB seed script
terraform/        # All AWS infrastructure as code
scripts/          # build, deploy, seed, run-experiments, destroy
experiments/
  artillery/      # Load test configs (reads API_BASE_URL from env)
  queries/        # Raw GraphQL queries for manual testing
  cost/           # Cost analysis from real runs
```

> **Note:** `optimized` reuses `dataloader`'s resolvers — it imports `../dataloader/loaders` and `../dataloader/resolvers` at build time. esbuild bundles both into a single file so each Lambda is self-contained.
