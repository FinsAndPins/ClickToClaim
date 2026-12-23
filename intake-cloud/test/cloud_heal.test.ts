import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  CLOUD_HEAL_SELECT_SQL,
  readyEmailHealComplete,
  remainingEbayIsOpen,
  remainingEbayIsSettled,
  remainingFailedStaffNote,
  shouldAutoKickFinishRemaining,
  detectAlreadyFinished,
} from "../src/cloud_heal.ts";

describe("cloud heal selection", () => {
  it("treats finished detect jobs as reusable", () => {
    assert.equal(detectAlreadyFinished("awaiting_box_confirm"), true);
    assert.equal(detectAlreadyFinished("detecting"), false);
  });
  it("polls in-flight jobs and unsettled cloud_done jobs only", () => {
    assert.match(CLOUD_HEAL_SELECT_SQL, /cloud_running/);
    assert.match(CLOUD_HEAL_SELECT_SQL, /cloud_awaiting_boxes/);
    assert.match(CLOUD_HEAL_SELECT_SQL, /cloud_confirming/);
    assert.match(CLOUD_HEAL_SELECT_SQL, /cloud_done/);
    assert.match(CLOUD_HEAL_SELECT_SQL, /cloud_failed/);
    assert.match(CLOUD_HEAL_SELECT_SQL, /cloud_heal_settled/);
    assert.doesNotMatch(CLOUD_HEAL_SELECT_SQL, /cloud_queued/);
    assert.match(CLOUD_HEAL_SELECT_SQL, /THEN 0/);
  });
});

describe("remaining eBay heal", () => {
  it("keeps deferred remaining open until done", () => {
    assert.equal(remainingEbayIsOpen("match_ready", true), true);
    assert.equal(remainingEbayIsOpen("finishing_remaining", false), true);
    assert.equal(remainingEbayIsOpen("remaining_failed", false), true);
    assert.equal(remainingEbayIsSettled("done", false), true);
    assert.equal(remainingEbayIsSettled("done_partial", false), true);
    assert.equal(remainingEbayIsSettled("done", true), false);
    assert.equal(remainingEbayIsSettled("remaining_failed", false), false);
  });

  it("re-kicks stuck deferred eBay, not a hard remaining_failed", () => {
    assert.equal(
      shouldAutoKickFinishRemaining({
        phase: "match_ready",
        remainingDeferred: true,
        handoffAgeMs: 91_000,
      }),
      true
    );
    assert.equal(
      shouldAutoKickFinishRemaining({
        phase: "finishing_remaining",
        remainingDeferred: true,
        handoffAgeMs: 481_000,
      }),
      true
    );
    assert.equal(
      shouldAutoKickFinishRemaining({
        phase: "remaining_failed",
        remainingDeferred: false,
        handoffAgeMs: 60_000,
      }),
      false
    );
  });

  it("tells staff that cron will not restart a remaining failure", () => {
    const note = remainingFailedStaffNote("eBay search exhausted retries: 429");
    assert.match(note, /rate limit or quota/i);
    assert.match(note, /Cron will not restart this/);
    assert.doesNotMatch(note, /\u2014/);
    assert.doesNotMatch(note, /\u2013/);
  });

  it("keeps watching a fresh finished job until the ready email is sent", () => {
    const now = Date.parse("2026-12-22T16:00:00.000Z");
    assert.equal(
      readyEmailHealComplete({
        emailed: false,
        handoffAt: "2026-12-22T15:30:00.000Z",
        staffEmailConfigured: true,
        nowMs: now,
      }),
      false
    );
    assert.equal(
      readyEmailHealComplete({
        emailed: true,
        handoffAt: "2026-12-22T15:30:00.000Z",
        staffEmailConfigured: true,
        nowMs: now,
      }),
      true
    );
    assert.equal(
      readyEmailHealComplete({
        emailed: false,
        handoffAt: "2026-12-22T08:00:00.000Z",
        staffEmailConfigured: true,
        nowMs: now,
      }),
      true
    );
  });
});
