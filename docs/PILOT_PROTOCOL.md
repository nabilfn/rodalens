# Pilot protocol — real-user validation

**Status: DRAFT pending owner approval. No real user is contacted and no real data is collected until the owner signs this off.** Developer test accounts and synthetic fixtures do NOT count as pilot evidence.

## 1. Recruitment (owner only)

- One consenting vehicle owner personally known to the project owner; Honda City 1.5 GN2 (2023–2026, petrol CVT) preferred so the imported maintenance schedule applies.
- The owner is contacted by the project owner only. The agent does not contact anyone.
- Voluntary participation; withdrawal at any time without reason.

## 2. Consent and retention note (one page, shown before signup)

> **What RodaLens stores:** your email (login) and the vehicle/service information you enter: vehicle details, mileage readings, service history, and photos/PDFs of quotations and invoices you choose to upload.
> **Where it goes:** a private database and private file storage accessible only to your account. Uploaded documents are sent to the ILMU AI service for text extraction **only when you tick the consent box and press "extract"**. ILMU processes the document to read line items; RodaLens does not use your documents for training or share them with third parties. Do not upload documents containing other people's personal data.
> **What we ask:** use RodaLens for one genuine service decision, allow us to note the time taken and your feedback, and optionally give permission for anonymised screenshots/testimonial.
> **Deletion:** you may request deletion of your account, records and uploaded files at any time during or after the pilot; we will delete them and confirm.
> **Retention:** unless you ask earlier, pilot data is deleted within 30 days after the pilot ends.
> **No claims:** RodaLens is informational. It does not judge workshops, diagnose faults, or guarantee prices.

- [ ] Owner approves this text before the pilot starts.
- [ ] Consent is recorded (date + participant initials) before any document upload.

## 3. Task script (record actual observations only)

**Baseline (before showing RodaLens):** "How do you normally check a workshop quotation?" — note current method and time.

**Task with RodaLens (note time per step, corrections, confusion):**
1. Add your vehicle and current odometer.
2. (Optional) Record previous services.
3. Enter or upload the real quotation (consent box before any upload).
4. Review the extracted items — do they match the paper? Note every correction.
5. Review price evidence — is it clear? (Expected: insufficient-evidence state for most categories; that honesty is the point.)
6. Start a repair session and accept the items you approve.
7. After work: enter the final invoice, review the comparison, confirm and close.

**Feedback questions:** What was clear/confusing? Would you use this at a workshop again? What's missing?

## 4. Evidence rules

- Record completion times, corrections, comprehension answers as plain notes.
- Screenshots of the pilot's own data only with separate explicit permission.
- If no full repair occurs during the pilot window, report exactly which stages were exercised on a genuine quotation/task and label the rest as not exercised.
- Synthetic demo data is labelled SYNTHETIC wherever displayed.

## 5. Privacy before collecting real data (owner checklist)

- [ ] Deletion procedure tested on staging (account + storage objects) and documented in DEPLOYMENT_GUIDE.
- [ ] ILMU data-handling terms reviewed and recorded in DECISIONS.md.
- [ ] Production deployment and secrets separated from staging.
- [ ] Pilot consent note signed by owner.
