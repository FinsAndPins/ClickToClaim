/** Cron heal helpers: poll in-flight cloud jobs, settle finished ones, do not auto-restart remaining_failed. */

export const CLOUD_HEAL_SETTLED_EVENT = "cloud_heal_settled";
export const CLOUD_REMAINING_FAILED_EVENT = "cloud_remaining_failed";

export const CLOUD_HEAL_IN_FLIGHT_STATUSES = [
  "cloud_running",
  "cloud_awaiting_boxes",
  "cloud_confirming",
] as const;

/** D1 query used by healStuckCloudJobs. Queued jobs stay on processQueuedCloudPricing. */
export const CLOUD_HEAL_SELECT_SQL = `
SELECT id, mac_handoff_folder, mac_handoff_status, mac_handoff_at, seller_email, overlay_url
FROM collections
WHERE mac_handoff_status IN ('cloud_running', 'cloud_awaiting_boxes', 'cloud_confirming')
   OR (
     mac_handoff_status = 'cloud_failed'
     AND IFNULL(mac_handoff_folder, '') LIKE 'cloud:%'
   )
   OR (
     mac_handoff_status = 'cloud_done'
     AND IFNULL(mac_handoff_folder, '') LIKE 'cloud:%'
     AND NOT EXISTS (
       SELECT 1 FROM events e
       WHERE e.collection_id = collections.id AND e.type = '${CLOUD_HEAL_SETTLED_EVENT}'
     )
   )
ORDER BY CASE
  WHEN mac_handoff_status IN ('cloud_running', 'cloud_awaiting_boxes', 'cloud_confirming', 'cloud_failed') THEN 0
  ELSE 1
END, IFNULL(mac_handoff_at, updated_at) ASC
LIMIT 20
`;

export const DETECT_DONE_PHASES = ["awaiting_box_confirm", "prefetch_ready", "prefetching"] as const;

export function detectAlreadyFinished(phase: string): boolean {
  const p = String(phase || "");
  return (
    p === "awaiting_box_confirm" ||
    p === "prefetch_ready" ||
    p === "prefetching" ||
    p === "match_ready" ||
    p === "finishing_remaining" ||
    p === "done" ||
    p === "done_partial" ||
    p === "confirmed" ||
    p === "remaining_failed"
  );
}

export function cloudJobPhase(body: Record<string, unknown> | null | undefined): string {
  if (!body) return "";
  return String(body.phase || body.status || "");
}

export function remainingEbayIsOpen(phase: string, remainingDeferred: boolean): boolean {
  const p = String(phase || "");
  if (p === "finishing_remaining" || p === "remaining_failed") return true;
  if ((p === "match_ready" || p === "confirmed") && remainingDeferred) return true;
  return false;
}

export function remainingEbayIsSettled(phase: string, remainingDeferred: boolean): boolean {
  if (remainingDeferred) return false;
  const p = String(phase || "");
  return p === "done" || p === "done_partial";
}

/** Keep watching a finished job until the ready email is sent, skipped as stale, or not configured. */
export function readyEmailHealComplete(opts: {
  emailed: boolean;
  handoffAt: string | null | undefined;
  staffEmailConfigured: boolean;
  nowMs?: number;
}): boolean {
  if (opts.emailed) return true;
  if (!opts.staffEmailConfigured) return true;
  const stamp = Date.parse(String(opts.handoffAt || ""));
  const now = opts.nowMs ?? Date.now();
  return Number.isFinite(stamp) && now - stamp > 6 * 60 * 60 * 1000;
}

export function shouldAutoKickFinishRemaining(opts: {
  phase: string;
  remainingDeferred: boolean;
  handoffAgeMs: number;
}): boolean {
  const phase = String(opts.phase || "");
  if (phase === "remaining_failed") return false;
  if (phase === "match_ready" && opts.remainingDeferred && opts.handoffAgeMs > 90_000) return true;
  if (phase === "finishing_remaining" && opts.handoffAgeMs > 480_000) return true;
  return false;
}

export function remainingFailedStaffNote(error: string | null | undefined): string {
  const detail = String(error || "").trim();
  const quota = /\b429\b|rate limit|quota/i.test(detail);
  const head = quota
    ? "Remaining eBay stopped after a rate limit or quota error."
    : "Remaining eBay stopped with an error.";
  const extra = detail ? ` ${detail.slice(0, 180)}` : "";
  return `${head}${extra} Open CTM still works for pins already priced. Use Retry remaining eBay after the problem is fixed. Cron will not restart this.`;
}
