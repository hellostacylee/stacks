# AI generation cost audit

As of 29 November 2026, Stacks defaults to Vercel AI Gateway's `openai/gpt-5-mini`. The gateway lists input at $0.25 per million tokens and output at $2.00 per million tokens for the standard rate; provider, service tier, cached tokens and future pricing can differ. [Model pricing](https://vercel.com/ai-gateway/models/gpt-5-mini/providers).

GPT-5 mini remains a reasonable default: it supports structured output and has already produced useful Stacks documents. Cheaper models may be worth evaluating against a representative set of saved sources, but should not replace it solely on price without measuring quality.

The previous implementation generated a full document whenever Quick Add saved a URL. Its one request already covered title, summary, sections, category and tags, but automatic SDK retries were not disabled, input was limited only by a 40,000-character front truncation, and no spend was logged. Previously generated items were already persisted in browser storage. Browser reload and navigation did not themselves invoke generation; explicit capture and regeneration did.

The development branch changes Inbox captures to metadata-only; generation occurs only on explicit promotion, direct-to-Library capture, or regeneration. It limits source text to 24,000 characters while preserving excerpts from the beginning, middle and end; disables SDK retries; logs token counts, model and estimated cost; and provides a labeled, network-free mock generation mode. It has URL duplicate checks, in-tab guards, and a per-user database reservation and generation cache for cross-instance deduplication.

## Illustrative estimate

Assume one request per document with **5,000 input tokens and 800 output tokens**, including any billed reasoning tokens. At the standard rates above, that is $0.00285 per document before any price changes, cache discounts, or additional services.

| Documents | Estimated model usage |
| ---: | ---: |
| 100 | $0.285 |
| 500 | $1.425 |
| 1,000 | $2.85 |

These are estimates, not a spend guarantee; source length, reasoning, retries outside the SDK, model/provider routing and gateway accounting affect actual cost. Check actual usage in AI Gateway Logs. A small existing sample of six project requests showed $0.02206055 in gateway-reported spend across 10,831 input and 2,526 output tokens; the reported cost does not reconcile with the simple standard-rate calculation, so investigate billing details before relying on either estimate as a hard limit.

## Outstanding controls

The isolated development project now has authenticated identities, user-owned storage and a database-backed reservation ledger with configurable monthly request limits (100 per user and 500 globally by default). Failed attempts also count, so repeated failures cannot bypass the quota. Cache entries are private to each user; explicit regeneration bypasses a completed cache. These controls have been exercised with two database identities, but full browser-to-database integration and production rollout remain outstanding. The separate project Gateway budget is a soft cap and does not provide per-application-user accounting.

A $5 monthly **project** budget with 75% and 100% alerts was enabled for the existing Stacks deployment at the user’s request. Gateway budgets are soft caps, reset at UTC month boundaries, and metering begins when the budget becomes active; an in-flight request can exceed the limit. This project budget does not enforce a per-application-user limit or limit other projects on the Vercel team.
