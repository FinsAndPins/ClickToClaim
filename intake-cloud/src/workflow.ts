import type { Status } from "./types";

/** Dashboard column ids. `pricing_running` is display-only (DB status stays `pricing`). */
export type BoardColumnId = Status | "pricing_running";

export const KANBAN_COLUMNS: { id: BoardColumnId; label: string }[] = [
  { id: "submitted", label: "Submitted" },
  { id: "pricing_running", label: "Pricing Running" },
  { id: "pricing", label: "Ready to Price" },
  { id: "offer_sent", label: "Offer sent" },
  { id: "accepted", label: "Accepted" },
  { id: "paid", label: "Paid" },
  { id: "waiting_for_package", label: "Waiting for package" },
  { id: "received", label: "Received" },
  { id: "done", label: "Done" },
  { id: "declined", label: "Declined" },
  { id: "withdrawn", label: "Withdrawn" },
];

const PRICING_RUNNING_HANDOFF = new Set([
  "cloud_queued",
  "cloud_running",
  "cloud_awaiting_boxes",
  "cloud_confirming",
  "queued",
]);

/** Split DB `pricing` into Running vs Ready to Price (CTM/CTP). */
export function adminBoardColumn(row: {
  status: Status | string;
  mac_handoff_status?: string | null;
  overlay_url?: string | null;
}): BoardColumnId {
  if (row.status !== "pricing") return row.status as Status;
  const handoff = String(row.mac_handoff_status || "").trim();
  if (PRICING_RUNNING_HANDOFF.has(handoff)) return "pricing_running";
  // Harness ready, or staff can open/retry (done / delivered / failed / held).
  if (
    row.overlay_url ||
    handoff === "cloud_done" ||
    handoff === "delivered" ||
    handoff === "cloud_failed" ||
    handoff === "failed" ||
    handoff === "held"
  ) {
    return "pricing";
  }
  // Status flipped to pricing but job not claimed yet.
  return "pricing_running";
}

/** Staff-driven status changes (not accept/decline/send-offer). */
const STAFF_NEXT: Partial<Record<Status, Status[]>> = {
  submitted: ["pricing", "withdrawn"],
  pricing: ["submitted", "withdrawn"],
  offer_sent: ["withdrawn"],
  accepted: ["paid", "withdrawn"],
  paid: ["waiting_for_package"],
  waiting_for_package: ["received"],
  received: ["done"],
};

export function staffNextStatuses(current: Status): Status[] {
  return STAFF_NEXT[current] ?? [];
}

export function canStaffMove(from: Status, to: Status): boolean {
  return staffNextStatuses(from).includes(to);
}

export function offerExpired(expiresAt: string | null, now = new Date()): boolean {
  if (!expiresAt) return true;
  return new Date(expiresAt).getTime() < now.getTime();
}

export function addDaysIso(days: number, from = new Date()): string {
  const d = new Date(from.getTime() + days * 24 * 60 * 60 * 1000);
  return d.toISOString();
}

/** Staff helper: 24h offer promise from submission time. */
export function offerDueLabel(createdAt: string, status: Status, now = new Date()): string | null {
  if (status !== "submitted" && status !== "pricing") return null;
  const due = new Date(createdAt).getTime() + 24 * 60 * 60 * 1000;
  const ms = due - now.getTime();
  if (ms <= 0) return "Over 24h — send offer";
  const hours = Math.max(1, Math.ceil(ms / (60 * 60 * 1000)));
  return `${hours}h to send offer`;
}
