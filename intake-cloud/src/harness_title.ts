function escapeHtmlLite(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Visible tab/header title only. Keep RUN_NAME=mac_run so saved Match progress still works. */
export function rewriteHarnessVisibleTitle(
  html: string,
  filePath: string,
  sellerName: string
): string {
  const lower = filePath.toLowerCase();
  const name = escapeHtmlLite(sellerName.trim());
  let title = "";
  let headerFrom = "";
  if (lower.endsWith("new_ctm.html")) {
    title = name ? `CTM · ${name}` : "CTM";
    headerFrom = "ClickToMatch";
  } else if (lower.includes("new_ctp.html")) {
    title = name ? `CTP · ${name}` : "CTP";
    headerFrom = "ClickToPrice v2";
  } else if (/mac_run/i.test(html.match(/<title>[^<]*<\/title>/i)?.[0] || "")) {
    title = name ? `Overlay · ${name}` : "Overlay";
  } else {
    return html;
  }
  let out = html.replace(/<title>[^<]*<\/title>/i, `<title>${title}</title>`);
  if (headerFrom) {
    out = out.replace(
      new RegExp(`(<div class="hdr-title">)${headerFrom}(</div>)`),
      `$1${title}$2`
    );
  }
  return out;
}
