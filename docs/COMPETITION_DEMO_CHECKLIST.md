# Competition demonstration checklist

**Honesty rules: label all synthetic data as synthetic; never claim user adoption, market validation or competition results; the demo is the working product, not a promise.**

## Pre-demo (owner, day before)
- [ ] Staging URL live; health endpoint 200
- [ ] Logged in on the demo device (phone + laptop); charging; backup hotspot
- [ ] Test vehicle present (e.g. Honda City 1.5, labelled as a demo/test record — not a real person's)
- [ ] One real quotation photo ready (pilot-consented) OR the labelled synthetic fixture
- [ ] Fresh browser profile; no other personal accounts visible
- [ ] Know the honest answer to: "is this real data?" — demo vehicle/test fixtures are labelled; the pilot's real usage is described only as actually observed

## Demo flow (8–10 minutes)
1. **Landing → Garage** (1 min): add vehicle view, explain privacy-first, no workshop account.
2. **Odometer scan** (1 min): photo → consent → extracted reading → editable confirm. Mention manual fallback.
3. **Verify** (3 min): upload quote → extraction review (show a deliberately corrected field) → confirm → analysis with sourced evidence; show an "insufficient evidence" state honestly if no comparable data exists.
4. **Compare** (1 min): two confirmed quotes side by side, deterministic matching, "lowest total is a fact not a recommendation".
5. **Repair** (2 min): accept items → immutable snapshot → progress timeline → final invoice → matched/changed/added → close → service history updated once.
6. **Passport export** (1 min): PDF with disclaimer.
7. **Ask RodaLens** (1 min): grounded answer with source links; show it refuses to invent (ask about a record that doesn't exist).

## Likely questions & honest answers
- "Are these real prices?" — Evidence comes from curated references (currently Honda Malaysia's published schedule for one model). With fewer than the required independent sources, RodaLens shows insufficient evidence rather than guessing.
- "Is this production?" — It's a staging deployment of a tested release candidate; production deploy is a separate decision.
- "Does the workshop use this?" — No. Consumer-only by design; workshop confirmation is a different thing from owner approval, and the app never conflates them.
- "What about privacy?" — Private DB + storage with row-level security; AI processing only on explicit per-document consent; deletion on request.

## Do NOT say
- "First in Malaysia" / any market claim · "guaranteed savings" · "workshop-approved" · any user count or testimonial that doesn't exist · "production-ready" for an environment that hasn't finished its gates.
