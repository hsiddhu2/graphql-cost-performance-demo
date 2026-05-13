# Cost & Performance Analysis
## Real AWS Run — ~1,200 requests per variant

Data pulled from CloudWatch after a full Artillery experiment session.
Seed: 20 authors, 100 books, 100 patrons, 300 loans, 500 reviews.

---

## Lambda Duration

Both naive and dataloader received the **same Artillery load profile** (identical phases and rate) so the comparison is apples-to-apples. DataLoader does not reduce the number of Lambda invocations — it reduces DynamoDB calls *within* each invocation (701 → 4). The difference surfaces as duration and RCU, not invocation count.

| Variant | Invocations | Avg duration | Max duration | Errors |
|---------|------------|-------------|-------------|--------|
| naive | 1,220 | 4,122 ms | 8,892 ms | 1 |
| dataloader | 1,218 | 687 ms | 2,979 ms | 0 |
| unbounded | 68 | 30,000 ms | 30,000 ms | 68 (100% timeout) |
| optimized | 54 | 17 ms | 188 ms | 0 |

**Takeaway:** DataLoader is **6× faster** at P50. Optimized is **240× faster** because it rejects the depth bomb before execution starts.

---

## DynamoDB Consumed Read Capacity Units (RCU)

All reads across the experiment session (naive + dataloader combined on same tables):

| Table / Index | RCU consumed |
|--------------|-------------|
| library-books (direct) | 252,946 |
| library-authors (direct) | 194,720 |
| library-patrons (direct) | 46,206 |
| library-loans / patronId-index | 142,451 |
| library-loans / bookId-index | 10,200 |
| library-reviews | ~0 (not queried in main experiment) |
| **Total** | **646,523 RCU** |

---

## Cost Calculation

### DynamoDB (on-demand, us-east-1)
- Rate: $0.25 per million RCU
- Session total: 646,523 RCU × ($0.25 / 1,000,000) = **$0.16**

### Lambda compute (512 MB memory)
- Rate: $0.0000166667 per GB-second

| Variant | Invocations × avg duration | GB-seconds | Cost |
|---------|--------------------------|-----------|------|
| naive | 1,220 × 4.12 s | 2,513 GB-s | $0.042 |
| dataloader | 1,218 × 0.69 s | 420 GB-s | $0.007 |
| unbounded | 68 × 30 s | 1,020 GB-s | $0.017 |
| optimized | 54 × 0.017 s | 0.5 GB-s | <$0.001 |
| **Total** | | **3,954 GB-s** | **~$0.066** |

### Lambda requests
- Rate: $0.20 per million requests
- Total: (1,220 + 1,218 + 68 + 54) = 2,560 requests → **<$0.001**

### Session total
| Component | Cost |
|-----------|------|
| DynamoDB reads | $0.16 |
| Lambda compute | $0.07 |
| Lambda requests | <$0.01 |
| API Gateway (HTTP API) | <$0.01 |
| **Total session** | **~$0.23** |

---

## Per-Request Cost Comparison

Naive generates ~530 RCU per request (701 DDB calls × ~0.75 RCU avg).
DataLoader generates ~4 RCU per request (4 batched calls, projecting all fields).

| Metric | Naive | DataLoader | Ratio |
|--------|-------|-----------|-------|
| DynamoDB calls | 701 | 4 | 175× |
| Estimated RCU/request | ~530 | ~4 | 133× |
| DDB cost per 1M requests | $132.50 | $1.00 | 133× |
| Lambda compute per request | 4,122 ms | 687 ms | 6× |
| Lambda cost per 1M requests | $34.32 | $5.72 | 6× |
| **Total infra cost/1M requests** | **~$167** | **~$7** | **~24×** |

---

## Depth Bomb Impact

The unbounded variant accepted queries 9 levels deep. Every request timed out at 30 seconds.
68 invocations × 30 s × 0.5 GB = 1,020 GB-seconds = **$0.017** for zero successful responses.

The optimized variant rejected the same query in <5 ms with a `QUERY_TOO_COMPLEX` error.
54 invocations × 0.017 s × 0.5 GB = 0.46 GB-seconds = **$0.000008** — essentially free.

**At scale:** 1 million depth-bomb requests to unbounded = ~$250 in Lambda compute alone, all wasted (1M × 30s × 0.5 GB × $0.0000166667/GB-s).
Same load to optimized = ~$0.14 — 1,800× cheaper, with actual responses returned.
