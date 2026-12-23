import type { Bindings } from "./types";

export type EmailAttachment = {
  filename: string;
  content: string; // base64
  content_type?: string;
};

export type OutboundEmail = {
  to: string[];
  subject: string;
  text: string;
  html?: string;
  attachments?: EmailAttachment[];
};

const NO_REPLY_LINE =
  "Please don’t reply to this email. This inbox isn’t monitored. Use the link in the message if we sent one.";

export async function sendEmail(
  env: Bindings,
  email: OutboundEmail
): Promise<{ sent: boolean; error?: string }> {
  const key = env.RESEND_API_KEY;
  if (!key) {
    return { sent: false, error: "RESEND_API_KEY missing (logged only)" };
  }
  const replyTo = (env.NOREPLY_EMAIL || "noreply@finsandpins.shop").trim();
  const payload: Record<string, unknown> = {
    from: `Sell My Collection <${env.FROM_EMAIL}>`,
    reply_to: replyTo,
    to: email.to,
    subject: email.subject,
    text: email.text,
  };
  if (email.html) payload.html = email.html;
  if (email.attachments?.length) {
    payload.attachments = email.attachments.map((a) => ({
      filename: a.filename,
      content: a.content,
      content_type: a.content_type || "image/jpeg",
    }));
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const body = await res.text();
    return { sent: false, error: `resend ${res.status}: ${body.slice(0, 300)}` };
  }
  return { sent: true };
}

export function staffEmails(env: Bindings): string[] {
  return splitEmails(env.STAFF_ALERT_EMAILS);
}

export function splitEmails(raw: string | undefined): string[] {
  return (raw || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

function escapeEmailHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Seller: collection received (photos attached as thumbs when provided). */
export function submissionReceivedEmail(opts: {
  sellerName: string;
  attachments?: EmailAttachment[];
}): OutboundEmail {
  const text = [
    "Hello!",
    "",
    "Thank you for submitting your collection to Sell My Collection by Fins and Pins. We will review your submitted photos and give an estimate of what we could purchase this collection for to this same email address within 1-2 business days. If you agree to sell to us, there will be a link attached in the offer email with next steps so we can proceed with purchasing your collection.",
    "",
    "Thank you for considering selling your collection to Fins and Pins.",
    "",
    "Happy Pinning!",
    "Sell My Collection",
    "Fins And Pins",
  ].join("\n");
  const html = `<p>Hello!</p>
<p>Thank you for submitting your collection to Sell My Collection by Fins and Pins. We will review your submitted photos and give an estimate of what we could purchase this collection for to this same email address within 1-2 business days. If you agree to sell to us, there will be a link attached in the offer email with next steps so we can proceed with purchasing your collection.</p>
<p>Thank you for considering selling your collection to Fins and Pins.</p>
<p>Happy Pinning!<br>Sell My Collection<br>Fins And Pins</p>`;
  return {
    to: [],
    subject: "We received your collection submission",
    text,
    html,
    attachments: opts.attachments,
  };
}

export function offerEmail(opts: {
  sellerName: string;
  offerLabel: string;
  link: string;
  days: number;
  attachments?: EmailAttachment[];
}): OutboundEmail {
  const name = opts.sellerName.trim() || "there";
  const text = [
    `Hello ${name},`,
    "",
    "Thank you for uploading your collection to Sell My Collection By Fins and Pins!",
    "",
    `After reviewing the photos you’ve submitted, we’d be looking at ${opts.offerLabel} for the lot.`,
    "",
    "If you’d like to accept the offer, view the offer details, or decline the offer you can click the link here:",
    opts.link,
    "",
    "Thank you for considering selling your collection to Fins and Pins, and we look forward to hearing from you!",
    "",
    "If you have any questions, please do not respond to this email, as this inbox is not monitored. Instead, visit the link for offer details, or email FinsAndPins@gmail.com directly with any questions.",
    "",
    "Happy Pinning!",
    "Sell My Collection",
    "Fins And Pins",
  ].join("\n");
  const html = `<p>Hello ${escapeEmailHtml(name)},</p>
<p>Thank you for uploading your collection to Sell My Collection By Fins and Pins!</p>
<p>After reviewing the photos you’ve submitted, we’d be looking at <strong>${escapeEmailHtml(opts.offerLabel)}</strong> for the lot.</p>
<p>If you’d like to accept the offer, view the offer details, or decline the offer, please
<a href="${escapeEmailHtml(opts.link)}" style="display:inline-block;margin:8px 0;padding:12px 18px;background:#111;color:#fff;text-decoration:none;border-radius:8px;font-weight:700">View offer details</a>.</p>
<p style="font-size:14px;color:#555">Or open this link: <a href="${escapeEmailHtml(opts.link)}">${escapeEmailHtml(opts.link)}</a></p>
<p>Thank you for considering selling your collection to Fins and Pins, and we look forward to hearing from you!</p>
<p>If you have any questions, please do not respond to this email, as this inbox is not monitored. Instead, visit the link for offer details, or email
<a href="mailto:finsandpins@gmail.com">FinsAndPins@gmail.com</a> directly with any questions.</p>
<p>Happy Pinning!<br>Sell My Collection<br>Fins And Pins</p>`;
  return {
    to: [],
    subject: `Your collection offer: ${opts.offerLabel}`,
    text,
    html,
    attachments: opts.attachments,
  };
}

export function readyToPayEmail(opts: {
  collectionId: string;
  sellerName: string;
  sellerEmail: string;
  paypal: string;
  offerLabel: string;
  adminLink: string;
}): OutboundEmail {
  return {
    to: [],
    subject: `Ready to pay: ${opts.sellerName} accepted ${opts.offerLabel}`,
    text: [
      `${opts.sellerName} accepted the offer.`,
      "",
      `Amount: ${opts.offerLabel}`,
      `PayPal G&S: ${opts.paypal}`,
      `Seller email: ${opts.sellerEmail}`,
      `Collection: ${opts.collectionId}`,
      "",
      "Pay in PayPal (manual for v1), then mark Paid on the dashboard.",
      opts.adminLink,
    ].join("\n"),
  };
}

export function dropoffContactStaffEmail(opts: {
  sellerName: string;
  sellerEmail: string;
  preferredContact: string;
  offerLabel: string;
  adminLink: string;
}): OutboundEmail {
  return {
    to: [],
    subject: `Drop-off contact preference: ${opts.sellerName}`,
    text: [
      `${opts.sellerName} accepted a drop-off offer and shared a preferred contact method.`,
      "",
      `Offer: ${opts.offerLabel}`,
      `Seller email: ${opts.sellerEmail}`,
      `Preferred contact: ${opts.preferredContact}`,
      "",
      opts.adminLink,
    ].join("\n"),
  };
}

export function moderationAlertEmail(opts: {
  sellerName: string;
  sellerEmail: string;
  paypal: string;
  codes: string[];
  count: number;
}): OutboundEmail {
  return {
    to: [],
    subject: "Intake moderation reject (no image attached)",
    text: [
      "An upload was rejected by automated moderation.",
      "No image was stored.",
      "",
      `Name: ${opts.sellerName}`,
      `Email: ${opts.sellerEmail}`,
      `PayPal G&S: ${opts.paypal}`,
      `Photos attempted: ${opts.count}`,
      `Reason codes: ${opts.codes.join(", ") || "(none)"}`,
    ].join("\n"),
  };
}

export function sellerPhotosRejectedEmail(sellerName: string): OutboundEmail {
  return {
    to: [],
    subject: "We couldn't accept one or more photos",
    text: [
      `Hi ${sellerName},`,
      "",
      "Thanks for submitting. One or more photos didn't pass our automated safety checks, so we could not keep this submission.",
      "Those files were not saved, and nothing was sent on for pricing.",
      "",
      "Please try again with photos of pin boards only: a clear picture of the pins, without people or other content. Use the same invite link you were given; don’t reply to this email.",
      "",
      NO_REPLY_LINE,
      "",
      "- Fins & Pins",
    ].join("\n"),
  };
}

/** Staff: finish background died or stored fewer photos than expected (no auto text to Lexi). */
export function finishIncompleteStaffEmail(opts: {
  sellerName: string;
  sellerEmail: string;
  collectionId: string;
  expected: number;
  stored: number;
  adminLink: string;
  detail: string;
}): OutboundEmail {
  return {
    to: [],
    subject: `Intake finish incomplete: ${opts.sellerName} (${opts.stored}/${opts.expected} photos)`,
    text: [
      "A seller submission did not finish storing all photos. It was NOT sent to CollectionsToPrice.",
      "Ask the seller to submit again if photos are missing. Do not rely on the empty drop folder.",
      "",
      `Name: ${opts.sellerName}`,
      `Email: ${opts.sellerEmail}`,
      `Collection: ${opts.collectionId}`,
      `Photos stored: ${opts.stored} of ${opts.expected}`,
      `Detail: ${opts.detail}`,
      "",
      opts.adminLink,
    ].join("\n"),
  };
}

/** Staff: Detect+price failed. */
export function pricingFailedStaffEmail(opts: {
  sellerName: string;
  sellerEmail: string;
  collectionId: string;
  photoCount: number;
  adminLink: string;
  error: string;
}): OutboundEmail {
  return {
    to: [],
    subject: `Pricing failed: ${opts.sellerName}`,
    text: [
      "A collection did not finish Detect + price.",
      "",
      `Name: ${opts.sellerName}`,
      `Email: ${opts.sellerEmail}`,
      `Photos: ${opts.photoCount}`,
      `Collection: ${opts.collectionId}`,
      `Error: ${opts.error}`,
      "",
      "Admin card:",
      opts.adminLink,
      "",
      "Please don't reply to this email. Use the link above.",
    ].join("\n"),
  };
}

/** Staff: Detect+price finished; Open CTM is ready (replaces Mac iMessage for cloud). */
export function pricingReadyStaffEmail(opts: {
  sellerName: string;
  sellerEmail: string;
  collectionId: string;
  photoCount: number;
  adminLink: string;
  ctmLink: string;
}): OutboundEmail {
  return {
    to: [],
    subject: `Ready to price: ${opts.sellerName}`,
    text: [
      "A collection is ready for CTM / pricing.",
      "",
      `Name: ${opts.sellerName}`,
      `Email: ${opts.sellerEmail}`,
      `Photos: ${opts.photoCount}`,
      `Collection: ${opts.collectionId}`,
      "",
      "Open CTM:",
      opts.ctmLink,
      "",
      "Admin card:",
      opts.adminLink,
      "",
      "Please don’t reply to this email. Use the links above.",
    ].join("\n"),
  };
}
