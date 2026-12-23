# Intake lessons

## 2026-12-23 CTM tab title said mac_run on cloud jobs

- **Symptom:** Texted Open CTM links showed `ClickToMatch · mac_run` even though pricing ran on Cloud Run.
- **Cause:** Cloud jobs still write the reused Mac harness into a folder named `mac_run`, and the page title used that folder name.
- **Rule:** Rewrite only the visible title and header to `CTM · seller name`. Do not rename `mac_run` or change `RUN_NAME`, or saved Match progress breaks.
- **Where:** `rewriteHarnessVisibleTitle` in `intake-cloud/src/harness_title.ts`; applied when the Worker serves CTM/CTP HTML

## 2026-12-22 Detect timeout left Disney Girl and April unpriced

- **Symptom:** Disney Girl (121 pins) and April russman (191 pins) showed `cloud_failed` with no Open CTM. Detect later finished on Cloud Run.
- **Cause:** Worker timed out (HTTP 524) and marked the collections failed. The detect-complete callback refused to continue because status was already `cloud_failed`. Heal cron did not watch failed jobs. Dashboard Re-detect would have found pins again.
- **Rule:** If Cloud Run already finished detect, reuse those boxes and continue eBay. Heal `cloud_failed` jobs that still have a `cloud:` folder. Email staff when pricing fails, not only when it succeeds.
- **Where:** `healStuckCloudJobs`, `send-to-ctp`, `notifyPricingFailedOnce` in `intake-cloud/src/app.ts`

## 2026-12-22 Heal cron: stop polling finished cloud jobs, do not auto-restart remaining_failed

- **Symptom:** Cloud Run access logs showed `GET .../file/status.json` every 2 minutes for Mike and older `cloud_done` collections, long after pricing finished.
- **Cause:** `healStuckCloudJobs` selected the newest 20 collections still marked `cloud_done`. Finished jobs never left that set. The same heal also auto-rekicked `remaining_failed`, which can restart eBay after a 429.
- **Rule:** Keep the `*/2` heal for in-flight jobs and unfinished remaining eBay. After overlay + remaining eBay are done and the ready email is sent or skipped as stale, write `cloud_heal_settled` and stop polling. `cloud_queued` stays on `processQueuedCloudPricing`. On `remaining_failed`, record the note and wait for staff **Retry remaining eBay**. Do not auto-kick that phase.
- **Where:** `intake-cloud/src/cloud_heal.ts`; `healStuckCloudJobs` and `/admin/collections/:id/retry-remaining-ebay` in `intake-cloud/src/app.ts`

## 2026-12-21 Public-launch moderation: keep log-only, update privacy copy

- **Symptom:** SafeSearch looked useless after false rejects; live copy still promised auto-delete on failed photos.
- **Cause:** Old strict `racy` rules plus HTTP 403 withdraws. Current rules on 177 real pin boards: 0 would-rejects. Log-only already stores photos.
- **Rule:** Keep `MODERATION_LOG_ONLY=1` and the Vision key at public launch. Staff review while pricing is the real control. Privacy/checkbox must not say failed photos are deleted. Acceptable-use + CSAM reporting language only; do not say all inappropriate uploads go to law enforcement. Have counsel review before wide public open.
- **Where:** `intake-cloud/src/app.ts` `/privacy`, checkbox, upload lede, `/thanks`; `wrangler.toml` `MODERATION_LOG_ONLY`

## 2026-12-20 Vision HTTP 403 withdrew collections during log-only

- **Symptom:** 32- and 33-photo submits stored ~12 boards, then auto-withdrew with `http_403`. Remaining temps deleted. No SafeSearch content codes.
- **Cause:** Log-only converted SafeSearch category hits to pass, but Vision HTTP failures still returned `ok:false`. Finish treated any `ok:false` as a content reject: withdraw + delete temps + seller reject email.
- **Rule:** Retry Vision/Sightengine on 403/408/429/5xx/fetch errors. HTTP/API failures are **not** content rejects. Soft launch (`MODERATION_LOG_ONLY=1`): store + log `http_*` on `/admin/alerts`. Reject mode: leave the temp and let cron retry; never withdraw the collection for an API error.
- **Where:** `intake-cloud/src/moderation.ts` `apiFailure` / retries; `app.ts` `mod_api`; `progressive.ts`

## 2026-12-17 Soft launch: moderation log-only (no withdraw)

- **Symptom:** Clean pin boards still rejected / whole collection withdrawn on one SafeSearch hit (adult.VERY_LIKELY, medical/violence LIKELY+).
- **Cause:** Reject path deletes temps and sets `withdrawn`; false positives cost real inventory while only Steve/Lexi use invite.
- **Rule:** Soft launch uses `MODERATION_LOG_ONLY=1` in `wrangler.toml`. Vision still runs; would-reject codes go to `/admin/alerts` (`log_only,…`) and `photos.moderation_status`. Photos store and price normally. No seller reject email. Set `MODERATION_LOG_ONLY=0` and redeploy when ready to reject again (e.g. public open + real abuse).
- **Where:** `intake-cloud/src/moderation.ts` `passOrReject`; `app.ts` / `progressive.ts`; `/health` → `moderation: log_only`

## 2026-12-08 CTM Our Pin shows, eBay listing pane blank

- **Symptom:** Staff CTM on sellmycollection showed crop (“Our Pin”) but solid dark eBay pane (Olivia Hall, progress like 1/93 after matches).
- **Cause:** Listing thumbs are hotlinked `https://i.ebayimg.com/...` while Our Pin is embedded `data:` JPEG. Third-party listing images can fail in mobile Safari / Access sessions; page still renders.
- **Rule:** Rewrite eBay thumb URLs in harness HTML to `/admin/ebay-img?u=...` (staff Access same-origin proxy, ebayimg.com allowlist). Also keep CTM queue filter `&& p.thumb` on admin harness rewrite.
- **Where:** `intake-cloud/src/cloud_price.ts` `rewriteEbayThumbUrls` / `rewriteCloudHarnessHtml`; `app.ts` `GET /admin/ebay-img`

## 2026-12-06 Git push emptied app.ts after iCloud cp timeout

- **Symptom:** Commit on `main` deleted all of `intake-cloud/src/app.ts` and `intake/src/app.ts` (6864 deletions).
- **Cause:** Disk nearly full; `cp` from iCloud timed out into a sparse checkout, so git staged empty/truncated files; force-forward merged that to `main`. Live Workers were still fine (deployed earlier from a temp tree).
- **Rule:** Before committing large Worker sources from iCloud, verify `wc -c` / file size on staged paths. Prefer patching inside a fresh git clone (not `cp` from iCloud into sparse checkout). If a bad empty push lands, restore files from the last good commit immediately.
- **Where:** GitHub `main`; recovery commit restored both files + drop-off PayPal hide.

## 2026-12-06 CTM works, Continue to CTP shows Staff only / new_ctp.txt

- **Symptom:** After Access login, Open CTM worked; “Continue to ClickToPrice (no match)” showed plain “Staff only. Sign in with Cloudflare Access.” and Chrome downloaded `new_ctp.txt`.
- **Cause:** Harness `<base>` pointed at `/api/cloud/jobs/.../file/`. Access protects `/admin*` only, so that navigation never got `Cf-Access-Authenticated-User-Email`; Worker `requireStaff` returned text/plain 403. Dashboard login (`dash.cloudflare.com`) is unrelated.
- **Rule:** Browser harness bases must live under `/admin/cloud-jobs/{jobId}/file/` so Access covers CTM, CTP, and assets. Keep `/api/cloud/jobs/...` for API clients. Staff must Access-auth on sellmycollection (Google), not the Cloudflare account dashboard.
- **Where:** `intake-cloud/src/cloud_price.ts` `rewriteCloudHarnessHtml`; `app.ts` `GET /admin/cloud-jobs/:jobId/file/*`

## 2026-12-06 SafeSearch false-positives on pin boards (adult + racy)

- **Symptom:** Clean Disneyland D boards rejected (`adult.LIKELY` + `racy.VERY_LIKELY`); after relaxing adult, same boards still failed on `racy.VERY_LIKELY` alone.
- **Cause:** Google SafeSearch misfires on cartoon enamel / skin-tone paint / glitter; `racy` is not a reliable signal for this product.
- **Rule:** For intake pin boards, **ignore `racy`**. Reject `adult` only at `VERY_LIKELY`. Keep `violence` / `medical` at `LIKELY+`.
- **Where:** `intake-cloud/src/moderation.ts` (and `intake/src/moderation.ts` for mac rollback Worker)

## 2026-12-06 Phase 2: sellmycollection → cloud Worker

- **Symptom:** Needed real hostname for Lexi/users without losing non-cloud history.
- **Cause:** Two Workers / two DBs; DNS-only flip would hide production collections.
- **Rule:** Backup both D1s. Merge cloud rows + copy cloud R2 keys into production `intake` / `finsandpins-intake`. Park old Worker on `sellmycollection-mac.finsandpins.shop`. Point `sellmycollection.finsandpins.shop` at `finsandpins-intake-cloud` with production DB/R2 bindings. Keep invite-only. Access on public admin; DEV_ADMIN bypass only on `*.workers.dev`.
- **Where:** `Cursor Projects/IntakeCutover_20261206/`; `intake-cloud/wrangler.toml`; `intake/wrangler.toml`

## 2026-12-06 Phase 1: seller parity + Resend + ready email

- **Symptom:** Lab looked like a lab (CLOUD LAB banner); Lexi had no mail when CTM was ready; offer mail blocked without Resend.
- **Cause:** Lab chrome + `NOTIFY_LEXI` off without a staff-email substitute; Resend secret missing until wired.
- **Rule:** Seller chrome matches non-cloud (no lab banner). Keep invite-only. Staff ready mail = `pricingReadyStaffEmail` to `STAFF_ALERT_EMAILS` (finsandpins@gmail.com) once per collection when `overlay_url` + `cloud_done`. Do not flip `NOTIFY_LEXI` for this. Wire Resend before Lexi reviews offer email. Skip ready-mail for collections idle >6h so cron heal after deploy does not spam.
- **Where:** `intake-cloud/src/html.ts`, `email.ts`, `app.ts` `notifyPricingReadyOnce`; secret via `scripts/wire_lab_resend.sh`

## 2026-11-16 — Preflight: double Detect + missing overlay button

- **Risks before next seller test:** (1) `send-to-ctp` left `cloud_queued` while also `waitUntil(detect)` → cron could start a second Cloud Run job. (2) Admin page did not auto-refresh, so Open pricing overlay looked “missing” after Detect. (3) waitUntil could die after claiming `cloud_running` with only `cloud_pending:…` folder.
- **Rule:** Claim `cloud_running` immediately after queue; cron atomically claims `cloud_queued` before detect. Admin collection page polls until Open pricing overlay exists. Cron restarts detect if still `cloud_running` with no `cloud:` job after ~90s. Keep overlay heal for `cloud_confirming` + harness-ready phases.
- **Where:** `send-to-ctp`, `processQueuedCloudPricing`, admin collection poll script, `healStuckCloudJobs`

## 2026-11-16 — Overlay missing after Detect: heal cloud_confirming → cloud_done

- **Symptom:** Detect + price ran; Cloud Run harness existed; admin still said Open pricing overlay appears after Detect + price (no button).
- **Cause:** `continuePricingAfterDetect` / confirm `waitUntil` died after Cloud Run reached `match_ready`, before D1 wrote `overlay_url` + `cloud_done`.
- **Rule:** Cron heal: if `cloud_confirming` and Cloud Run phase is harness-ready (`match_ready` / `done` / …), set `cloud_done` + `overlay_url`. Also restore missing `overlay_url` when already `cloud_done`.
- **Where:** `healStuckCloudJobs` in `intake-cloud/src/app.ts`

## 2026-11-16 — Admin pricing overlay: invite blocked CTM/CTP assets

- **Symptom:** Staff could open `/admin/.../cloud-harness` but ClickToMatch / ClickToPrice assets 403’d; button label also unclear vs Mac “Open pricing overlay”.
- **Cause:** Invite middleware required a cookie for `/api/cloud/*` even though those routes are staff-gated. Cloud Run `<base href>` pointed at Cloud Run, so asset URLs never hit the Worker proxy.
- **Rule:** Bypass invite for `/api/cloud/` (staff auth on the route). Browser harness `<base>` must be `/admin/cloud-jobs/{id}/file/...` so Access covers CTM/CTP (see 2026-12-06 CTP Staff-only lesson). Admin button = **Open CTM**.
- **Where:** `app.ts` invite middleware; `cloud_price.ts` `rewriteCloudHarnessHtml`

## 2026-11-16 — Staff Detect auto-prices; BBE optional delta

- **Symptom:** Admin collection page parked on Board Box Editor after RF-DETR; harness only after Confirm.
- **Cause:** Progressive seller UX treated BBE as a required gate before eBay finish.
- **Rule:** Staff **Detect + price** runs RF-DETR then auto confirm-as-detected (finish eBay + harness). Board Box Editor is optional for bad boards; Save delta-reprices (drop deleted, price added, re-price moved, keep unchanged). Cron heals stuck `cloud_awaiting_boxes` the same way.
- **Where:** `intake-cloud/src/app.ts` `continuePricingAfterDetect`; Cloud Run `confirm-boxes` / `apply_box_confirm_delta`

## 2026-11-16 — Seller path = non-cloud; detect+BBE is internal later

- **Symptom:** Agree-and-choose + early detect + seller BBE made cloud intake feel harder than the Mac form Lexi already liked.
- **Cause:** Optimized for pricing speed on the public seller path; Lexi’s real win is Instagram → site, not seller box editing.
- **Rule:** Seller cloud = upload → Submit privacy checkbox → SafeSearch → `/thanks` → staff prices → offer email. No seller BBE/Match/early detect. Keep detect + Board Box Editor for a **separate** internal BoardsToPrice tool (staff auth, no privacy acknowledgments). Spec: `FUTURE_DEVELOPMENT.md`.
- **Where:** `seller-home.js`, `app.ts` finish/`/thanks`; docs `NORTH_STAR.md`, `ADVISOR_NOTES.md`, `FUTURE_DEVELOPMENT.md`

## 2026-11-15 — Processing consent before Choose; detect-only until Submit (retired)

- **Goal (retired):** Start RF-DETR as soon as boards upload, without eBay on abandoners.
- **Was:** Agree-and-choose modal → `processing_consent_at` → progressive promote + `prefetch_n=0`. Replaced by non-cloud seller path above; consent column may linger unused in schema.
- **Where (historical):** `seller-home.js` / `app.ts`; `IntakeCloudPricing` `start-prefetch`

## 2026-11-15 — Match “Opening Match…” forever while still awaiting boxes

- **Symptom:** Seller Match spun on Opening Match; CTM 404; poll never exited.
- **Cause:** `/boxes/:token/match` treated `cloud_awaiting_boxes` like `cloud_confirming`.
- **Rule:** Awaiting boxes → redirect to Board Box Editor. Opening Match only after Confirm (`cloud_confirming`). Heal `cloud_running` → awaiting when Cloud Run phase already has boxes. Confirming visits to `/boxes/:token` go to Match, not Thanks.
- **Where:** `intake-cloud/src/app.ts` Match + status + healStuckCloudJobs

## 2026-11-15 — Finish: Vision on full-res + HEIC moderated before convert

- **Symptom / risk:** After JPEG passthrough, finish still slow or dies: SafeSearch base64 of ~7MB boards. HEIC path moderated raw HEIC before convert.
- **Rule:** `ensureJpegBytes` first, then `moderateImage`. If payload >1.5MB, Cloud Run `/convert-to-jpeg` with `x-max-edge: 1280` for Vision only; store full-res JPEG as before.
- **Where:** `app.ts` / `progressive.ts` finish order; `moderation.ts`; Cloud Run 0.9.5

## 2026-11-15 — “Saving your photos…” stuck: Worker reencode OOMs large JPEGs

- **Symptom:** Waiting page stayed on “Saving your photos…”; D1 note `Finish stuck: 0/3 stored; 3 temp object(s) missing` while R2 temps still existed (~6–7MB JPEGs).
- **Cause:** After HEIC harden, failed `ensureJpegBytes` refused passthrough for *all* types. Full jsquash decode/encode of iPhone JPEGs OOMs/fails on the Worker; failures were miscounted as missing temps.
- **Rule:** Already-JPEG: store as-is (Cloud Run still EXIF-transposes + downscales). HEIC only: require Cloud Run convert. Do not count normalize failures as missing R2 objects.
- **Where:** `intake-cloud/src/cloud_price.ts` `ensureJpegBytes`; finish loop in `app.ts`

## 2026-11-14 — HEIC: Mac uses sips; cloud lab converts in browser + Cloud Run

- **Symptom:** iPhone HEIC uploads accepted by allowlist, then Worker `reencodeToJpeg` returned `heic_unsupported_on_worker` and used to passthrough raw HEIC (or fail detect).
- **Cause:** Production intake converts HEIC on the Mac with `sips` during handoff. Cloud lab never hits that path. Workers cannot decode HEIC.
- **Rule:** Convert HEIC→JPEG in `seller-home.js` before upload (createImageBitmap / canvas). Worker `ensureJpegBytes` falls back to Cloud Run `POST /convert-to-jpeg` (pillow-heif). Never store raw HEIC in `photos`. Already-JPEG must not go through full Worker reencode.
- **Where:** `intake-cloud/public/seller-home.js`; `cloud_price.ts` `ensureJpegBytes`; `IntakeCloudPricing` `/convert-to-jpeg` + `pillow-heif`

## 2026-11-14 — Anticipated: deferred eBay dies; Confirm waitUntil; stale CTM

- **Symptom (would hit next upload):** Match opens with few pins; remaining eBay never finishes; Confirm stuck if waitUntil dies before Cloud Run; CTM stays stale after background pricing; Match heal could skip BBE.
- **Cause:** Cloud Run request-only CPU kills `BackgroundTasks` after confirm returns. Worker had a manual `finish-remaining` but no auto kick. Confirm boards were not persisted. CTM HTML is a one-shot embed. Match heal flipped `cloud_awaiting_boxes` → done.
- **Rule:** Deploy Cloud Run with `--no-cpu-throttling` so Confirm’s BackgroundTask keeps CPU. Cron (`*/2`) retries Confirm from R2 `confirm_pending/{id}.json` and re-kicks `finish-remaining` only when still stuck (`match_ready`+deferred >90s, or hung `finishing_remaining`). Do not auto-rekick `remaining_failed`. CTM soft-reloads once when phase hits `done`. Heal Match status only from `cloud_confirming` (never skip BBE).
- **Where:** `intake-cloud` `app.ts` / `cloud_price.ts` / `wrangler.toml`; `IntakeCloudPricing/cloud_detect/deploy.sh` (0.9.3)

## 2026-11-14 — Confirm stuck on cloud_confirming after Match is ready

- **Symptom:** Seller Match page spun on “Opening Match…” while Cloud Run job was already `finishing_remaining` / harness 200. After open, pins still missing.
- **Cause:** (1) Confirm `waitUntil` dies before D1 → `cloud_done`. (2) Harness `<base href>` rewrite left the Cloud Run host in front of `/api/boxes/.../match-file/`, so crops/`ui_data` 401’d.
- **Rule:** Seller Match serves **CTM v2** `testing_ui_visual_baseline/new_ctm.html` (not Overlay `index.html`). Inject `<base href="/api/boxes/:token/match-file/testing_ui_visual_baseline/">` so **CTP v2** `new_ctp.html?filter=no_match` works after CTM done. Skip CTM queue pins with empty `thumb` while deferred eBay is still running. Staff admin harness can stay on Overlay.
- **Where:** `intake-cloud/src/app.ts` `GET /boxes/:token/match`; Cloud Run `POST /jobs/{id}/finish-remaining` to re-kick stuck deferred eBay

## 2026-11-14 — Import movie must not gate editor open

- **Symptom:** Box-overlay “movie” on the waiting page felt like it delayed Board Box Editor.
- **Cause:** Poll awaited session/box fetches for the animation *before* checking `status.ready`, then waited another 450ms before redirect.
- **Rule:** Treat the import movie as entertainment only. Check ready first and `location.replace` to the editor immediately; refresh overlays in the background.
- **Where:** `intake-cloud/public/import-waiting.html`

## 2026-11-14 — Upside-down boards: reencode stripped EXIF without transpose

- **Symptom:** Cloud lab BBE / detect photos all upside down after upload.
- **Cause:** Worker `reencodeToJpeg` (jsquash) decoded JPEG and re-saved without applying EXIF Orientation, stripping the tag. Cloud Run `_downscale_jpeg_bytes` did the same. Watcher / `rfdetr_onnx_detector` use `ImageOps.exif_transpose`; that only helps when Orientation is still present.
- **Rule:** Bake orientation into pixels before any re-encode or downscale (Worker + Cloud Run), same as Mac pricing. Redeploy both after changing either path.
- **Where:** `intake-cloud/src/reencode.ts`; `IntakeCloudPricing/cloud_detect/main.py` `_downscale_jpeg_bytes`

## 2026-11-14 — Finish deadlock: temps never cleared → detect never queued

- **Symptom:** Waiting page stuck on “Saving your photos…” / “Hang tight” with board visible; `mac_handoff_status` stayed null while all photos were already in `photos`.
- **Cause:** Completion required `upload_temp_photos` count == 0, but temp rows were only deleted *after* completion. Fake random boxes on the wait screen also looked like bad RF-DETR.
- **Rule:** Delete each temp row when its photo is stored; complete when `stored >= finish batch size`. Wait UI draws **real** boxes from `prefetch.json` only (no random placeholders).
- **Where:** `processSubmissionBackground`, `processPendingFinishes`, `public/import-waiting.html`

## 2026-11-14 — Vision wired; upload confirmation email is intentional no-op

- **Symptom:** Lab health showed `moderation:dev_pass`. Tests with an email address got no message.
- **Cause:** Lab lacked `GOOGLE_VISION_API_KEY`. Success path is offer-only by design (same as production); reject/offer need `RESEND_API_KEY` when those paths are tested.
- **Rule:** Wire Vision on `finsandpins-intake-cloud` for SafeSearch. Do **not** send an upload receipt. Put Resend only when testing offer/reject mail.
- **Where:** `wrangler secret put GOOGLE_VISION_API_KEY`; `/health`

## 2026-11-14 — “No photos yet” on import movie; lab moderation is dev_pass

- **Symptom:** After upload showed “uploaded” on each photo, `/boxes/:token` said “No photos yet.”
- **Cause:** Finish redirects to the waiting page before background finish writes rows into `photos`. Waiting page failed hard on empty list. Cloud lab `ENVIRONMENT=development` with no Vision/Sightengine secrets → moderation is `dev_pass` (not production SafeSearch).
- **Rule:** Waiting UI must poll until photos appear. Real moderation needs `GOOGLE_VISION_API_KEY` (or Sightengine) on the Worker; production stays fail-closed without it.
- **Where:** `intake-cloud/public/import-waiting.html`, `src/moderation.ts`, `wrangler.toml` ENVIRONMENT

## 2026-11-13 — Seller Board Box Editor (app-like), not staff-only

- **Symptom:** Uploader saw “Init failed: Invite required” / no BBE after cloud upload; editor lived only on admin.
- **Cause:** BBE APIs required staff + invite; finish redirected to `/thanks` with no review link.
- **Rule:** Mint `box_review_token` at finish; redirect to `/boxes/:token` (wait → editor). Token auth on `/api/boxes/*` (no staff). Invite bypass for `/boxes/` like `/o/`.
- **Where:** `intake-cloud` `schema_box_review_token.sql`, `app.ts`, `cloud-board-box-editor.html`, `seller-home.js`

## 2026-10-31 — Form “missing data” with photos on admin; pricing never ran

**Symptom:** Lexi uploaded photos, saw a missing-data style error, saw photos on the admin page, but pricing never started for the new attempts. One Melyssa collection had worked earlier.

**Cause:** Failed attempts never reached `finish` / `submitted` (only `photo_session_started`). Admin photos were the prior successful Melyssa/Tink cards, not the failed tries. Browser HTML5 `required` blocked submit with a vague native tooltip before our JS could name every blank field (delivery / privacy / price / autofill). Closing the tab and reopening the invite link starts a new attempt; it does not submit the abandoned session.

**Rule:** Form uses `novalidate`; client + server errors list every missing field by label. Resume `intakeSession` + temp photos after refresh. Do not treat admin gallery photos as proof the latest upload finished.

**Where:** `intake/public/seller-home.js`, `intake/src/app.ts` (`finishIdentityError`, temp photo list/preview)

## 2026-10-06 — Upload-first landing (photos then contact)

**Symptom:** Two-page flow felt slow. Lexi stayed on upload during moderation (fixed separately). Sellers waited on photos with nothing to do.

**Cause:** Contact form was required before any upload started.

**Rule:** Photos start uploading on pick. Step 2 unlocks as soon as upload starts. Submit collection is the only moment that creates a real submission (moderation + Mac handoff). Abandoned temp files expire and are deleted. Rollback: `docs/ROLLBACK_TWO_PAGE_20261006.md` and Worker `55276018-ad61-4938-aeff-fba58840f873`.

**Where:** `intake/` Worker only. Not NamedCollections, BoardsToPrice, or CTR watchers.

## 2026-10-06 — Overlay button + Pull total from Firebase

**Symptom:** Staff pasted the CTM URL and typed the harness total by hand.

**Cause:** Pricing publish lived in Named Collections / Pages with no intake callback.

**Rule:** Intake-only `link_pricing_overlay_once.py` (same handoff LaunchAgent) links the Open pricing overlay button. Staff clicks **Pull total from Firebase** after Lexi finishes pricing (sums `display_price`). Do not edit Named Collections for this.

**Where:** intake Worker admin card; `Cursor Projects/IntakeToCollectionsToPrice/link_pricing_overlay_once.py`

## 2026-10-07 — Open pricing overlay → index.html (not CTM)

**Symptom:** Dashboard Open pricing overlay opened `new_ctm.html`.

**Cause:** Intake linker used Named Collections’ CTM share URL.

**Rule (superseded 2026-12-06 for cloud lab):** Was store/link Overlay `index.html`. Cloud admin now labels **Open CTM** and opens `new_ctm.html` (pricing starts on Match). Stored `overlay_url` may still be Overlay; CTA rewrites or uses `/cloud-ctm`.

**Where:** `link_pricing_overlay_once.py`; intake `POST /api/mac/handoff/:id/pricing-overlay`

## 2026-12-06 — Admin CTA Open CTM (not Overlay)

**Symptom:** Staff “Open pricing overlay” opened Overlay `index.html`; pricing process starts on CTM.

**Cause:** Earlier rule preferred Overlay for the staff button.

**Rule:** Cloud admin button = **Open CTM** → `/admin/collections/:id/cloud-ctm` (`testing_ui_visual_baseline/new_ctm.html`). Poll/copy look for that label. Keep `/cloud-harness` for Overlay if needed.

**Where:** `intake-cloud/src/app.ts`

## 2026-10-11 — Safari autofill not counting as filled

**Symptom:** Lexi (and sellers) autofill name/email; fields look filled but Submit still says the form is incomplete until they type.

**Cause:** Contact fieldset started `disabled` until photos unlock Step 2. Safari/Chrome often paint autofill without firing `input` or syncing `.value`. Our finish check only read `.value`.

**Rule:** Do not disable the contact fieldset (visual lock + `pointer-events` is enough). Listen for `change`/`blur`/`focusin` and `:-webkit-autofill` animation; commit/re-read values before `formValid` and on unlock/pageshow.

**Where:** `intake/public/seller-home.js`, `intake/public/styles.css`, `intake/src/app.ts`

## 2026-10-30 — Submit stuck on “Submitting…” with fields filled

**Symptom:** Photos all said Uploaded; pink bar said Submitting; red error asked to fill name/email/price/delivery/privacy even when they looked filled.

**Cause:** Asking price `0` (or other ≤0) passed the client “non-empty” check but `parseDollarsToCents` returns null (`n <= 0`). Finish 400 used the generic fill-all message. Catch did not reset the upload status bar, so it stayed on Submitting.

**Rule:** Client and server both require price > $0 with a specific error. On finish failure, restore the uploaded-photos status. Cron must not re-alert failed/empty Melyssa-style orphans every 2 minutes.

**Where:** `intake/public/seller-home.js`, `intake/src/app.ts` (`parseDollarsToCents`, finish errors, `scanIncompleteCollections`)

## 2026-10-28 — Large finish died; empty handoff; one text for two uploads

**Symptom:** Lexi submitted Melyssa (21 boards) + Tinkandgoldie. Only one pricing text. Melyssa drop folder had markers only (0 JPEGs). Lexi had to press Send to CollectionsToPrice; Tink was missing a photo.

**Cause:** Background finish (`waitUntil`) hit Worker CPU limits mid-job: collection row created, not all photos stored, **auto handoff never ran** (`submitted` / `mac_handoff_queued auto:true` missing). Manual re-queue then delivered whatever photos existed. Helper also marked 0-photo Melyssa delivered.

**Rule:** Finish is resumable in ticks of 4 photos; cron every 2 minutes resumes claimed sessions and auto-queues handoff when complete. Refuse deliver on count mismatch. Seller must re-submit boards that never landed in `photos`.

**Where:** `intake/src/app.ts`, cron `*/2`, `schema_finish_collection_id.sql`, Mac handoff helper

## 2026-11-16 — Admin harness total $402 vs Overlay $304

**Symptom:** Pull total from Firebase showed $402; Overlay badges summed to $304 on the same cloud job.

**Cause:** Cloud Run built the harness with `--firebase-local-only`. Overlay kept pipeline `ui_data` prices (item `$304`). CTM/CTP still wrote/read Firebase (PinDad matches, often shipping-inclusive / re-picked listings → `$402`). Admin pull always summed Firebase.

**Rule:** Cloud harness builds use `--firebase-collab` (Mac parity). Worker proxy also forces `firebase_collab` / `load_existing_from_firebase` on `ui_data.json` and embedded Overlay payloads so older jobs sync. Pull falls back to `global_total_value` only when Firebase has no priced pins; skips `not_a_pin` and orphan keys.

**Where:** `Cursor Projects/IntakeCloudPricing/cloud_detect/price_job.py`; `intake-cloud/src/cloud_price.ts`; `intake-cloud/src/app.ts` (`pullHarnessTotalFromFirebase`)

## 2026-11-17 — Cloud harness must use Mac firebase-collab

**Symptom:** Steve expected Overlay to show CTM/CTP Match prices like non-cloud; cloud Overlay kept pipeline badges.

**Cause:** Mac `price_boards_from_inbox.sh` passes `--harness-firebase-collab`. Cloud `_build_mac_harness` had been using `--firebase-local-only` (writes only). CTM/CTP still hydrated Firebase; Overlay did not.

**Rule:** Cloud builds always `--firebase-collab`. Assert `ui_data.firebase_collab` after build. Worker proxy still forces collab on served files for older jobs. On Re-detect, clear `overlay_url` + `harness_total_cents` so admin cannot show a stale total from the previous job.

**Where:** `IntakeCloudPricing/cloud_detect/price_job.py`; `intake-cloud` Worker proxy + `queueMacHandoff`

## 2026-11-17 — Cloud pricing crops use full camera boards

**Symptom:** Another agent noted lab boards were shrunk to 1600px long side; Whatnot/CTR need full-res crops.

**Cause:** Cloud Run detect path downscaled after fetching R2 photos (speed shortcut). Crops were cut from that 1600 image.

**Rule:** Cloud Detect keeps full-res EXIF-baked boards for crops (RF-DETR letterboxes to 560 itself). Worker still stores upload JPEG as-is. Re-detect after deploy to refresh crops.

**Where:** `IntakeCloudPricing/cloud_detect/main.py` (`_board_jpeg_for_crops`); not Worker upload path

## 2026-11-18 — Auto Detect + price on seller submit

**Symptom:** Steve expected pricing to start after upload like non-cloud; admin sat on Detect + price.

**Cause:** Cloud lab had been changed to staff-triggered Detect after we removed seller-side early detect/BBE.

**Rule:** Seller Submit auto-queues Cloud Detect + price (same moment non-cloud queues Mac handoff). Staff opens the harness when ready. Keep Re-detect for retries only. Lexi notify stays off in lab.

**Where:** `intake-cloud/src/app.ts` (`autoStartCloudPricingOnSubmit`)

## 2026-11-21 — Finish resume must not treat remaining temps as the full set

**Symptom:** Lexi Jasmine/Pinspired cloud replay auto-priced early (8/12 and 12/17 boards).

**Cause:** Cloud deletes each temp after store. Cron resume passed only remaining temps as `photos`, then `stored >= photos.length` looked complete.

**Rule:** Keep `collections.photo_count` from finish claim. Yield while `upload_temp_photos` remain. Auto Detect + price only when temps are gone and stored >= claimed count. Never shrink photo_count to remaining temps mid-finish. Also never bump expected with stored+photos.length in the same tick (inflated 12→16).

**Where:** `intake-cloud/src/app.ts` (`processSubmissionBackground` / `processPendingFinishes`)
