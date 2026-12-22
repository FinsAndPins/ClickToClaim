# Cloud intake — current setup (for Steve + agents)

**Audience:** Steve (why) and future agents (where / how).  
**Live site:** `https://sellmycollection.finsandpins.shop`  
**As of:** 2026-12-20 (America/New_York)

This is the source of truth for **what is live now** after Phase 1 parity, Phase 2 cutover, SafeSearch relax, Lexi copy, and CTM eBay thumb proxy. Older docs (`HOME_DAY.md`, `STATUS.md` under Cursor Projects, `LOCKED_DECISIONS.md`) may still say “lab” or “Mac pricing”; prefer this file when they conflict.

---

## One-sentence product

Sellers upload board photos → we moderate → cloud RF-DETR + eBay prices → Lexi uses CTM → we email one lot offer → seller accepts/declines → ship or Florida drop-off.

---

## Why it looks like this

| Choice | Why |
|--------|-----|
| **Cloud Worker on the real domain** | Lexi/users should test the final URL; Mac laptop should not be required for pricing. |
| **Mac Worker parked on `sellmycollection-mac…`** | Emergency rollback without losing the old codepath. |
| **Shared production D1 `intake` + R2 `finsandpins-intake`** | Keep historical collections (Sacha, Jasmine, etc.) and PinHQ on the same admin board after cutover. |
| **Invite-only** | Soft launch / Lexi testing without random public traffic. Production always requires an invite code when `ENVIRONMENT=production`. |
| **Cloudflare Access on `/admin*`** | Staff-only Kanban, photos, CTM/CTP. Sellers never see admin. |
| **CTM/CTP under `/admin/cloud-jobs/…`** | Access only injects staff identity on `/admin*`. `/api/cloud/…` alone caused “Staff only” / `new_ctp.txt` downloads. |
| **eBay thumbs proxied via `/admin/ebay-img`** | Our Pin is embedded `data:`; eBay was hotlinked and could blank on mobile/Access. Same-origin proxy fixes the pane. |
| **SafeSearch thresholds** | Ignore `racy`; `adult` only at `VERY_LIKELY`; violence/medical at `LIKELY+`. |
| **`MODERATION_LOG_ONLY=1` (keep for public launch)** | Vision still scores every photo; would-reject codes land on `/admin/alerts` and `photos.moderation_status`. Photos **still store and price**. Staff review every collection while pricing. Do **not** turn reject back on at go-live: 177 real pin boards scored 0 would-rejects under current thresholds, and old strict `racy` rules false-positived. Flip to `0` only after real abuse, and keep the current thresholds (ignore `racy`, `adult` only `VERY_LIKELY`). Do **not** remove the Vision key: missing provider pauses uploads. |
| **Vision HTTP/API errors are not content rejects** | Retry 403/429/5xx. Soft launch stores the photo and logs `http_*`. Reject mode leaves the temp for cron retry. Do not withdraw a collection because Vision returned 403 (2026-12-17 and 2026-12-20 incidents). |
| **One RF-DETR load per Cloud Run job** | Avoid the Mac failure mode of reloading the model per photo. One job loops all boards. |
| **Cloud Run `concurrency=1`, `max-instances=2`, `min-instances=1`** | Model is heavy; one detect job per instance. Min 1 avoids cold-start. Max 2 caps cost and eBay hammering. Extra collections **queue** in D1 (`cloud_queued`). |
| **`NOTIFY_LEXI=0`** | Staff “CTM ready” is email to `finsandpins@gmail.com`, not iMessage, until Lexi wants texts again. |
| **Seller path = upload → Submit → thanks → staff prices** | No seller Board Box Editor / Match. Matches non-cloud Lexi liked. |
| **Cron heal every 2 minutes, then stop** | Worker `waitUntil` and Cloud Run background work can die. Heal restarts detect/confirm and re-kicks remaining eBay only while a job is still in flight or remaining pins are unfinished. After Open CTM exists, remaining eBay is done, and the ready email is sent or skipped as stale, the job is marked `cloud_heal_settled` and is no longer polled. `remaining_failed` (including 429) waits for staff **Retry remaining eBay**. |

---

## Pieces and URLs

| Piece | What | Where |
|-------|------|--------|
| Seller site | Invite + upload + offer links | `sellmycollection.finsandpins.shop` |
| Staff admin | Kanban, Open CTM, offers | `/admin` (Access: `finsandpins@gmail.com`, `steve.fierstein@gmail.com`) |
| Cloud Worker | `finsandpins-intake-cloud` | This folder; custom domain above |
| Mac rollback Worker | `finsandpins-intake` | `sellmycollection-mac.finsandpins.shop` |
| D1 | `intake` | id `b3cab9a9-1171-4421-9fb3-2cbdc2634c9e` |
| R2 | board JPEGs + temps | `finsandpins-intake` |
| Cloud Run detect/price | RF-DETR ONNX + eBay + harness | `intake-cloud-detect-parallel` (GCP); Worker env `CLOUD_PRICE_URL` |
| Job files / CTM | Per-job harness | Admin: `/admin/collections/{id}/cloud-ctm` → `/admin/cloud-jobs/{jobId}/file/…` |
| Email | Resend | Secret `RESEND_API_KEY`; from `offer@finsandpins.shop` |
| Cutover backups | SQL + R2 copy notes | `Cursor Projects/IntakeCutover_20261206/` |

Health check: `GET /health` → `service: intake-cloud`, `moderation` / `email` configured, `notify_lexi: false`.

---

## Seller flow (live)

1. Invite cookie (`?invite=` or `/invite`).
2. Choose photos → contact form (name, email, asking price, notes, ship vs drop-off, privacy checkbox).
3. Submit → `/thanks` immediately; finish + SafeSearch + store run in background.
4. Submission confirmation email (thumbs attached) once photos are stored.
5. Auto Detect + price on Cloud Run (staff opens CTM when ready; email to finsandpins@gmail.com).
6. Lexi Match → pull harness total → send offer email (HTML button + thumbs).
7. Seller `/o/{token}` accept/decline (ship asks PayPal; drop-off does not show PayPal field).

---

## Staff flow (live)

1. Access sign-in in a dedicated browser profile (Google → `finsandpins@gmail.com`).
2. `/admin` → collection → **Open CTM**.
3. Match / no-match → optional Edit boxes → Pull total from Firebase → percent tiles → Send offer email.
4. After accept: pay PayPal G&S manually (ship) or coordinate drop-off.

---

## Capacity (honest expectations)

**Not a hard SLA.** Rough guide for soft launch:

| Activity | Rough comfort zone | Bottleneck |
|----------|--------------------|------------|
| Sellers browsing / filling forms | Dozens concurrent | Worker + D1 (usually fine) |
| Sellers uploading photos | Tens concurrent | Worker CPU (Vision/reencode), R2 |
| Collections in **Detect + price** at once | **About 1–2** | Cloud Run `max-instances=2`, `concurrency=1` |
| Extra submissions while pricing busy | Queue in admin (`cloud_queued` / cron) | Wait time grows; site should not “crash” |
| Lexi on CTM | 1–2 staff browsers | Access + Firebase; fine |

**“Crash” vs “slow”:** Uploads and the website can stay up while pricing backs up. The failure mode under load is **long wait for Open CTM**, not the seller homepage dying. If many collections submit the same hour, raise Cloud Run `max-instances` (and watch eBay rate limits / cost) before marketing widely.

**Reasonable soft-launch expectation:** Invite circle or low public trickle (a few submissions per day, occasional overlapping uploads). Not a viral spike of dozens of simultaneous pricing jobs without scaling Cloud Run.

---

## Before “Lexi launches tomorrow” (invite-only)

Checklist (plan only; no code required unless she finds bugs):

1. **Lexi Access profile** working: dedicated browser profile → Access → admin → Open CTM → eBay pane visible → Continue to CTP.
2. **One full E2E** on live domain: submit → confirmation email → CTM ready email → offer email → accept (ship and/or drop-off) → decline path smoke.
3. **Invite code** she will share; confirm sellers use invite URL.
4. **Staff email** inbox (`finsandpins@gmail.com`) watched for ready + accept alerts.
5. **Know rollback:** `sellmycollection-mac.finsandpins.shop` still exists; DNS/Worker route flip is the emergency brake.
6. **Optional cleanup:** hide Steve/Test admin cards so her board is quieter (not required).
7. **Do not** turn off invite or raise Cloud Run max until she asks for public / more volume.

---

## Opening to the public (later)

Do these deliberately (Steve + Lexi):

1. **Product sign-off** on seller copy, offer email, accept/decline, ship vs drop-off.
2. **Turn off invite** (clear or change `INVITE_CODE` / invite gate policy) only when both agree.
3. **Moderation:** keep `MODERATION_LOG_ONLY=1` at public open unless real junk appears. Staff review is the backstop. If reject is turned on later, keep current thresholds. Do not restore old `racy` rejects.
4. **Capacity:** raise Cloud Run `max-instances` if expecting overlapping detects; confirm eBay quota.
5. **Alerts:** decide if `NOTIFY_LEXI` texts come back, or email-only is enough at volume.
6. **Legal / privacy** if crops are shown to third parties (matching game, contractors). See below. Current privacy page is **not** explicit about showing crops to other humans outside Fins & Pins staff.
7. **Support path:** `finsandpins@gmail.com` for seller questions (offer email already says don’t reply to the automated inbox).

---

## Privacy / crops / “showing images to other users”

**What sellers agree to today (checkbox + `/privacy`):**

- We may keep board photos and **pin detections for research**.
- Board photos kept for now; may delete later after time / received / declined / not a reviewable pin collection.
- Upload pin-collection photos only. Sexual or illegal content may be refused and deleted.
- Apparent CSAM or other legally reportable content: preserve as required and report to proper authorities. Do **not** promise that all “inappropriate” uploads go to law enforcement.
- Log-only SafeSearch still runs; `/privacy` no longer says failed photos are auto-deleted.
- Have counsel review the live privacy wording before a wide public launch.

**What is missing for a public matching game:**

- There is **no** clear disclosure that **cropped pin images may be shown to other people** (volunteers, players, contractors) to help identify or price pins.
- “Research” is staff/internal-leaning; a matching game is a different use.
- **Recommendation before wiring a matching game to live seller crops:** add explicit privacy/terms language (and ideally a checkbox line) that crops may be shown to trusted helpers or in internal tools. Prefer declined / purchased / anonymized sets first if legal comfort is low.

---

## Pin identity: is `crop_stem` a global UUID?

**No.**

| Field | Example | Scope |
|-------|---------|--------|
| `crop_stem` | `img1001_pin03` | **Within one pricing job / collection boards set.** Board numbers restart per job. The same stem can appear in many collections. |
| Crop file | `img1001_pin03.jpg` | Same as stem; lives under that job’s `mac_run/crops/` (Cloud Run / harness), not a global CDN UUID. |
| CTM `pin_key` / `pk` | Usually the crop stem (or job-local key) | Unique **inside** that harness / Firebase path for that run. |
| Collection id | UUID in D1 | Global for the intake row. |
| Cloud `job_id` | `20261208_234415_0f6d10ad` | Global for that detect/price run. |

**To find the same pin across systems, agents must use a composite key**, for example:

`collection_id` + `crop_stem`  
or `cloud_job_id` + `crop_stem`

Do **not** assume `img3_pin01` in Collection A is the same physical pin as `img3_pin01` in Collection B.

Standing Fins & Pins rule (CTR + pricing): one box set / one stem namespace **per show or collection photo set**. That keeps CTR and pricing joined; it does not create a forever UUID across unrelated sellers.

---

## Matching game (other agent) — handoff map

Agent link Steve mentioned was not readable from this environment (`bc-ac6afc3b-…`). Use this contract when wiring:

### Pull pin images

| Source | Path / pattern | Notes |
|--------|----------------|-------|
| Preferred for quality | Full-res crops from the cloud job `mac_run/crops/{crop_stem}.jpg` (via Cloud Run job files or R2 if mirrored) | Best pixels. |
| Admin-accessible | `/admin/cloud-jobs/{jobId}/file/mac_run/crops/{crop_stem}.jpg` (Access) | Same bytes the harness uses if published there. |
| Embedded CTM | `data:` thumbs inside `new_ctm.html` | Convenient but soft; not ideal as master. |
| Intake R2 boards | Original board JPEGs in `finsandpins-intake` | Whole boards, not pin crops. |

`jobId` is on the collection as `mac_handoff_folder = cloud:{jobId}`.

### Write / read match data

| Store | What | Notes |
|-------|------|-------|
| Firebase (CTM today) | `pin_pricing_tests/{test_run_id}/…/pins` style paths used by harness collab | Lexi’s Match already writes `match_status`, `display_price`, `selected_candidate`. A game should **not** silently overwrite Lexi’s CTM state unless designed to. |
| Safer for a game | Separate Firebase path or D1/R2 JSON keyed by `collection_id` + `crop_stem` | Then a sync job copies into CTM/pricing when trusted. |
| Read Lexi matches | Same Firebase pin docs / harness after Match | Use `pin_key` (= crop stem in cloud runs) + collection/job context. |

**Suggested agent rule:** treat `collection_id` (or `job_id`) + `crop_stem` as the join key; never `crop_stem` alone across collections.

---

## Rollback

1. Point `sellmycollection.finsandpins.shop` back at Worker `finsandpins-intake` (mac), **or**
2. Use `sellmycollection-mac.finsandpins.shop` which should already serve that Worker.

Data: production D1/R2 are shared; flipping Workers does not by itself delete collections. Cutover artifacts: `Cursor Projects/IntakeCutover_20261206/`.

---

## Related files

- `docs/LESSONS.md` — incidents (Access CTP, SafeSearch, eBay thumbs, cutover)
- `docs/FUTURE_DEVELOPMENT.md` — internal BoardsToPrice vs seller path
- `docs/IMPROVEMENT_IDEAS.md` — optional intake improvements; do not implement unless Steve asks
- `LOCKED_DECISIONS.md` — early product locks (some URLs outdated; domain is sellmycollection now)
- `wrangler.toml` — routes, D1, R2, env flags
- Cursor Projects `IntakeCloudPricing/` — Cloud Run detect service source

---

## Agent rules of thumb

1. Soft launch = invite on; don’t open invite without Steve + Lexi.
2. Don’t edit production pricing watchers / PrepareClickToClaim without **SHIP TO PRODUCTION**.
3. Staff browser assets must stay under `/admin*` (or Access-covered proxies).
4. One RF box set / stem namespace per collection photo set; no dual detect.
5. When in doubt, read this file + `LESSONS.md` before inventing a second pipeline.
