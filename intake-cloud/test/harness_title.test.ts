import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { rewriteHarnessVisibleTitle } from "../src/harness_title.ts";

describe("harness visible title", () => {
  it("uses CTM and the seller name, and leaves mac_run storage key alone", () => {
    const html = `<title>ClickToMatch · mac_run</title>
<div class="hdr-title">ClickToMatch</div>
const RUN_NAME    = "mac_run";`;
    const out = rewriteHarnessVisibleTitle(html, "testing_ui_visual_baseline/new_ctm.html", "Disney Girl");
    assert.match(out, /<title>CTM · Disney Girl<\/title>/);
    assert.match(out, /<div class="hdr-title">CTM · Disney Girl<\/div>/);
    assert.match(out, /const RUN_NAME    = "mac_run";/);
    assert.doesNotMatch(out, /ClickToMatch · mac_run/);
  });

  it("escapes seller names in the title", () => {
    const html = `<title>ClickToMatch · mac_run</title><div class="hdr-title">ClickToMatch</div>`;
    const out = rewriteHarnessVisibleTitle(html, "new_ctm.html", `Ann & "Bo"`);
    assert.match(out, /<title>CTM · Ann &amp; &quot;Bo&quot;<\/title>/);
  });
});
