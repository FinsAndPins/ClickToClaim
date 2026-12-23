# Cloud intake improvement ideas

**Audience:** Steve (plain language) and later agents.  
**As of:** 2026-12-22 (America/New_York)  
**Rule:** These are suggestions only. Do not implement unless Steve asks.

This list came from the 2026-12-21 eBay quota incident: an unrelated test used the same daily eBay budget as live seller pricing. The heal-cron cleanup is already live. The rest is still optional.

Do not implement from this file on your own. If Steve asks for one item, do that item only.

---

## Already done

| Idea | Status |
|---|---|
| Heal cron: stop polling finished jobs; do not auto-restart `remaining_failed` | Live on `sellmycollection.finsandpins.shop` as of 2026-12-22. Finished collections settle after Open CTM, remaining eBay, and the ready email. |
| Reuse existing boxes after a Detect timeout; heal failed jobs; email staff on pricing failure | Code written 2026-12-22. Live Worker deploy still needs SHIP TO PRODUCTION. |

---

## Now, before a real seller rush

### 1. Separate test eBay keys from live seller keys

- **Benefit:** A test can fail without blocking a real collection.
- **Risk:** Low if test keys are labeled and agents cannot use live keys for tests.
- **Time:** About half a day.
- **Money:** Usually $0. The limit is daily lookups, not a bill.
- **When:** Now.
- **Why:** Last night a leftover test emptied the shared 5,000 lookups/day budget.

### 2. Make tests stop themselves

- **Benefit:** A runaway test cannot quietly burn the rest of the day.
- **Risk:** Low. A test stops early, which is the goal.
- **Time:** A few hours.
- **Money:** None.
- **When:** Now, with item 1.
- **Why:** Chat rules fade. A hard cap in the job does not. Cap tests around 50 to 100 eBay hits and stop on quota or failure.

### 3. Show remaining eBay budget before a real collection starts

- **Benefit:** Staff can see “plenty left” or “wait until 3:00 AM ET” before pricing starts.
- **Risk:** Low. Read-only check.
- **Time:** A few hours.
- **Money:** None.
- **When:** Before Lexi launch.
- **Why:** Quota should not be discovered only after a seller submits.

---

## Soon after that

### 4. Keep large tests off the live pricing machine

- **Benefit:** A long test cannot occupy the Cloud Run service Lexi needs.
- **Risk:** A second test service costs a little if left running.
- **Time:** Half a day to a day.
- **Money:** Small if the test service is off when idle.
- **When:** After the key split.
- **Cheaper middle step:** Forbid large tests on the live service, and require tests to stop when done.

### 5. One-page launch check for Lexi

- **Benefit:** Launch fails in practice, not in front of a seller.
- **Risk:** None.
- **Time:** About an hour.
- **Money:** None.
- **When:** Before she invites real sellers.
- **Check:** Admin login, one practice collection, invite link, staff email, rollback site.

### 6. Hide old test cards on the admin board

- **Benefit:** Lexi sees real sellers, not leftover experiments.
- **Risk:** Low if we hide, not delete.
- **Time:** Under an hour.
- **Money:** None.
- **When:** Nice before launch, not required.

---

## Later, not for invite-only launch

### 7. Counsel review of privacy wording before a wide public open

- **Benefit:** The live page matches what we actually do with photos.
- **Risk:** Waiting is fine while the site stays invite-only.
- **Time:** Lawyer time.
- **Money:** Real legal cost.
- **When:** Before public, not before invite-only.

### 8. Matching game using seller pin crops

- **Benefit:** Other people could help match pins.
- **Risk:** High if live seller crops are shown to outsiders without a clear disclosure. `crop_stem` is not a global pin ID.
- **Time:** Days, plus legal review.
- **Money:** Build time, plus possible legal cost.
- **When:** Later, and only after privacy wording.

### 9. Raise Cloud Run capacity

- **Benefit:** More collections can detect/price at once.
- **Risk:** More machines can burn the eBay daily cap faster. Quota is often the tighter limit.
- **Time:** Small once decided.
- **Money:** Higher Google bill when busy.
- **When:** Only if volume actually grows. Soft launch is a few collections a day.

### 10. Separate internal “price our own boards” tool

- **Benefit:** Lexi could drop our boards in without using the seller form.
- **Risk:** Easy to mix with production pricing if built carelessly.
- **Time:** Several days.
- **Money:** Build time, plus Cloud Run and eBay use.
- **When:** Later. Seller intake is the launch path. BoardsToPrice already exists for internal work.

---

## Skip unless the facts change

- A big monitoring dashboard.
- Pricing every pin up front before Match opens. The current Match-window approach already prices a first batch so Lexi can start, then finishes the rest in the background.
- Turning SafeSearch reject back on. Real pin boards were getting false rejects.
- Auto-restarting failed eBay jobs. That is how a 429 becomes a loop.

---

## Capacity note: 50 people on the site is not 50 pricing jobs

The website, invite, forms, and uploads can take many people at once. The slow kitchen is Detect + price: about 1 or 2 collections at a time on the current Cloud Run setup. Extra collections wait in line. The homepage should stay up. The wait for Open CTM gets longer.

If 50 collections arrived the same hour, we would need a longer queue, a clear staff view of the line, and only then more Cloud Run machines. We would also need to watch the 5,000 eBay lookups/day cap, because more machines can spend that budget faster.

---

## Related

- Current live setup: `docs/CURRENT_SETUP.md`
- Incidents: `docs/LESSONS.md`
- Older deferred specs: `docs/FUTURE_DEVELOPMENT.md`
