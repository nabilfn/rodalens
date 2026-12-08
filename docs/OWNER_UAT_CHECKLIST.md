# Owner UAT checklist (~20 minutes)

Sign in (or create an account), then walk these steps. Record PASS/FAIL + notes. Device used: ____________ Browser: ____________

## 1. Garage (4 min)
- [ ] Add a vehicle (real make/model/year). Expect: appears in list and sidebar.
- [ ] Record odometer by scan (photo of a dashboard) AND manually. Expect: scan shows an editable value; wrong values correctable; future date rejected with a clear message.
- [ ] Try a reading LOWER than the latest without ticking "correction". Expect: clear rejection asking for a correction note.
- [ ] Open Maintenance. Expect: per-item status (Due/Unknown/In interval) with source links.

## 2. Verify (6 min)
- [ ] Upload a quotation photo (consent box required). Expect: extracted items you can edit; unreadable values empty/flagged, never guessed.
- [ ] Confirm the quote. Expect: totals reconcile; mismatch gives a clear error.
- [ ] Enter a second quote manually and compare in Compare. Expect: side-by-side with the lowest total marked as fact, ambiguous items flagged.

## 3. Repair → Protect (6 min)
- [ ] Accept only some items. Expect: immutable snapshot recorded "by you", not the workshop.
- [ ] Mark work completed, enter the final invoice, review differences. Expect: matched/changed/added/removed/ambiguous clearly labelled.
- [ ] Close the repair. Expect: history updated exactly once (try closing twice — second attempt must not duplicate).
- [ ] Open Expenses and History & Passport. Expect: the completed service appears once; export PDF works.

## 4. Ask RodaLens (2 min)
- [ ] "When did I last service this car?" Expect: answer grounded in your records with source links.
- [ ] Ask about something you never recorded. Expect: honest "no record", not an invention.
- [ ] Ask a brakes-safety question. Expect: recommendation to see a mechanic, no reassurance.

## 5. Account (2 min)
- [ ] Sign out, sign back in, reload mid-page. Expect: session holds; no other account's data ever visible.
- [ ] Install as PWA on your phone if possible (Add to Home Screen). Note: device install support varies by browser.

## Defects found (owner fills in)
| # | What happened | Screenshot/notes | Severity (your call) |
|---|---|---|---|
| 1 | | | |
| 2 | | | |
