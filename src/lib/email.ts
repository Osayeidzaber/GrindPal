import "server-only";
import { siteUrl } from "./env";

const DEFAULT_FROM = "GrindPal <grindpal@zaber.tech>";

export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY);

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function layout(opts: { preheader: string; heading: string; body: string; ctaLabel?: string; ctaUrl?: string; foot?: string }) {
  const cta = opts.ctaLabel && opts.ctaUrl
    ? `<div style="margin:28px 0 24px"><a href="${escapeHtml(opts.ctaUrl)}" style="display:inline-block;padding:14px 26px;border-radius:999px;background:#98e8de;color:#14131a;font-weight:700;font-size:15px;text-decoration:none">${escapeHtml(opts.ctaLabel)}</a></div>`
    : "";
  const fallback = opts.ctaUrl
    ? `<p style="margin:16px 0 0;font-size:12px;line-height:1.5;color:#9c9aa8;word-break:break-all">Or paste this link in your browser:<br/><a href="${escapeHtml(opts.ctaUrl)}" style="color:#98e8de">${escapeHtml(opts.ctaUrl)}</a></p>`
    : "";
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/></head>
<body style="margin:0;padding:32px 16px;background:#131218;color:#f7f6fb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif">
  <span style="display:none;max-height:0;overflow:hidden">${escapeHtml(opts.preheader)}</span>
  <div style="max-width:520px;margin:0 auto;background:#1d1c24;border:1px solid rgba(255,255,255,0.08);border-radius:20px;padding:32px">
    <div style="font-size:24px;font-weight:900;letter-spacing:-0.03em;margin-bottom:24px">Grind<span style="color:#ff2d95">Pal</span></div>
    <h1 style="margin:0 0 12px;font-size:24px;line-height:1.2;letter-spacing:-0.02em;color:#f7f6fb">${escapeHtml(opts.heading)}</h1>
    <p style="margin:0;font-size:15px;line-height:1.55;color:#c9c7d6">${opts.body}</p>
    ${cta}
    ${fallback}
    <hr style="border:0;border-top:1px solid rgba(255,255,255,0.08);margin:28px 0 16px"/>
    <p style="margin:0;font-size:12px;line-height:1.5;color:#8e8c9c">${escapeHtml(opts.foot ?? "GrindPal · Messy diary, calm night. Sent from zaber.tech.")}</p>
  </div>
</body>
</html>`;
}

async function sendEmail(to: string, subject: string, html: string, text: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  const from = process.env.RESEND_FROM || DEFAULT_FROM;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [to], subject, html, text }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    console.error("[email] resend", res.status, (await res.text().catch(() => "")).slice(0, 300));
    return false;
  }
  return true;
}

export function sendConfirmEmail(to: string, nickname: string, link: string) {
  const safeName = escapeHtml(nickname);
  return sendEmail(
    to,
    "Confirm your GrindPal account",
    layout({
      preheader: "One tap to confirm your email and start your study space.",
      heading: `Welcome to GrindPal, ${nickname}`,
      body: `Hey ${safeName}, confirm your email to open your smart study space. If you didn&apos;t sign up, you can safely ignore this email.`,
      ctaLabel: "Confirm email",
      ctaUrl: link,
    }),
    `Welcome to GrindPal, ${nickname}.\n\nConfirm your email to open your study space:\n${link}\n\nIf you didn't sign up, ignore this email.`,
  );
}

export function sendResetEmail(to: string, link: string) {
  return sendEmail(
    to,
    "Reset your GrindPal password",
    layout({
      preheader: "Use this link to choose a new GrindPal password.",
      heading: "Reset your password",
      body: "Someone asked to reset the password for your GrindPal account. Tap below to pick a new one. If that wasn&apos;t you, you can ignore this email.",
      ctaLabel: "Choose new password",
      ctaUrl: link,
    }),
    `Reset your GrindPal password:\n${link}\n\nIf you didn't request this, ignore this email.`,
  );
}

export function sendWelcomeEmail(to: string, nickname: string) {
  const url = `${siteUrl()}/dashboard`;
  return sendEmail(
    to,
    "Welcome to GrindPal — Messy diary, calm night.",
    layout({
      preheader: "Your study space is ready.",
      heading: `You're in, ${nickname}`,
      body: "Snap today&apos;s school diary, get tonight&apos;s plan, and focus one step at a time. Pal is ready whenever you are.",
      ctaLabel: "Open GrindPal",
      ctaUrl: url,
    }),
    `You're in, ${nickname}!\n\nOpen your study space: ${url}`,
  );
}

export function sendPasswordChangedEmail(to: string) {
  return sendEmail(
    to,
    "Your GrindPal password was changed",
    layout({
      preheader: "Security notice: your GrindPal password was just updated.",
      heading: "Password updated",
      body: "Your GrindPal password was just changed. If this was you, no action is needed. If not, reset it right away.",
      ctaLabel: "Reset password",
      ctaUrl: `${siteUrl()}/forgot`,
    }),
    `Your GrindPal password was just changed. If this wasn't you, reset it immediately at ${siteUrl()}/forgot.`,
  );
}
