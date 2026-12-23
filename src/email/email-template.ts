/**
 * Shared terminal-ui HTML email layout for Zar Auth.
 * Uses table layout + inline styles so it renders consistently across Gmail,
 * Apple Mail, Outlook, and mobile clients without external stylesheets.
 */

const FONT =
    "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', monospace";

export function escapeHtml(value: string): string {
    return value
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}

function layout({
    path,
    title,
    preview,
    bodyHtml,
    footerNote,
}: {
    path: string;
    title: string;
    preview: string;
    bodyHtml: string;
    footerNote?: string;
}): string {
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta name="color-scheme" content="dark" />
<meta name="supported-color-schemes" content="dark" />
<title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#000000;color:#e4e6ea;font-family:${FONT};-webkit-font-smoothing:antialiased;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${escapeHtml(preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#000000;">
  <tr>
    <td align="center" style="padding:32px 16px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:540px;background-color:#050607;border:1px solid #f8c301;border-radius:4px;">
        <tr>
          <td style="padding:16px 24px;border-bottom:1px solid #23272e;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td style="font-family:${FONT};font-size:13px;font-weight:700;color:#e4e6ea;letter-spacing:-0.01em;">
                  zar auth<span style="color:#f8c301;">_</span>
                </td>
                <td align="right" style="font-family:${FONT};font-size:12px;color:#f8c301;">
                  ~/${escapeHtml(path)}
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          <td style="padding:28px 24px 24px 24px;font-family:${FONT};font-size:13px;line-height:1.65;color:#e4e6ea;">
            <h1 style="margin:0 0 16px 0;font-family:${FONT};font-size:18px;font-weight:700;line-height:1.3;color:#e4e6ea;">${escapeHtml(title)}</h1>
            ${bodyHtml}
          </td>
        </tr>
        <tr>
          <td style="padding:14px 24px;border-top:1px solid #23272e;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td style="font-family:${FONT};font-size:11px;color:#f8c301;">
                  <a href="https://zar.mx" style="color:#f8c301;text-decoration:none;">zar.mx</a>
                </td>
                <td align="right" style="font-family:${FONT};font-size:11px;color:#8a909b;">
                  ${escapeHtml(footerNote ?? "auth.zar.mx")}
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
}

export function renderActionEmail({
    path,
    title,
    intro,
    actionLabel,
    actionUrl,
    actionHint,
    after,
    note,
    fallbackLabel,
}: {
    path: string;
    title: string;
    intro: string;
    actionLabel: string;
    actionUrl: string;
    actionHint: string;
    after?: string | null;
    note: string;
    fallbackLabel: string;
}): string {
    const safeUrl = escapeHtml(actionUrl);
    const bodyHtml = [
        `<p style="margin:0 0 14px 0;color:#e4e6ea;">${escapeHtml(intro)}</p>`,
        `<p style="margin:0 0 20px 0;color:#8a909b;">${escapeHtml(actionHint)}</p>`,
        `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 22px 0;">
          <tr>
            <td align="center" style="background-color:#f8c301;border-radius:3px;">
              <a href="${safeUrl}" style="display:inline-block;padding:11px 20px;font-family:${FONT};font-size:13px;font-weight:700;color:#0b0d10;text-decoration:none;">${escapeHtml(actionLabel)}</a>
            </td>
          </tr>
        </table>`,
        after
            ? `<p style="margin:0 0 16px 0;color:#e4e6ea;">${escapeHtml(after)}</p>`
            : "",
        `<div style="margin:0 0 18px 0;padding:12px 14px;background-color:#000000;border:1px solid #23272e;border-radius:3px;">
          <p style="margin:0 0 6px 0;font-size:11px;color:#8a909b;">${escapeHtml(fallbackLabel)}</p>
          <p style="margin:0;font-size:11px;line-height:1.5;word-break:break-all;color:#e4e6ea;">
            <a href="${safeUrl}" style="color:#f8c301;text-decoration:underline;">${safeUrl}</a>
          </p>
        </div>`,
        `<p style="margin:0;font-size:12px;line-height:1.6;color:#8a909b;">${escapeHtml(note)}</p>`,
    ]
        .filter(Boolean)
        .join("\n");

    return layout({
        path,
        title,
        preview: intro,
        bodyHtml,
    });
}

export function renderContactEmail({
    appName,
    name,
    email,
    message,
    ip,
    locale,
}: {
    appName: string;
    name: string;
    email: string;
    message: string;
    ip?: string;
    locale?: string;
}): string {
    const rows: [string, string][] = [
        ["from", name],
        ["email", email],
        ["app", appName],
        ...(ip ? [["ip", ip] as [string, string]] : []),
        ...(locale ? [["lang", locale] as [string, string]] : []),
    ];

    const metaRows = rows
        .map(
            ([k, v]) => `<tr>
              <td style="padding:5px 12px 5px 0;font-family:${FONT};font-size:11px;color:#8a909b;vertical-align:top;white-space:nowrap;">${escapeHtml(k)}</td>
              <td style="padding:5px 0;font-family:${FONT};font-size:12px;color:#e4e6ea;word-break:break-word;">${escapeHtml(v)}</td>
            </tr>`,
        )
        .join("\n");

    const bodyHtml = `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 18px 0;padding:12px 14px;background-color:#000000;border:1px solid #23272e;border-radius:3px;">
        ${metaRows}
      </table>
      <div style="margin:0 0 20px 0;padding:14px 16px;background-color:#000000;border:1px solid #23272e;border-radius:3px;font-family:${FONT};font-size:13px;line-height:1.65;color:#e4e6ea;white-space:pre-wrap;word-break:break-word;">${escapeHtml(message)}</div>
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 14px 0;">
        <tr>
          <td align="center" style="background-color:#f8c301;border-radius:3px;">
            <a href="mailto:${escapeHtml(email)}" style="display:inline-block;padding:10px 18px;font-family:${FONT};font-size:12px;font-weight:700;color:#0b0d10;text-decoration:none;">reply to ${escapeHtml(name)}</a>
          </td>
        </tr>
      </table>
      <p style="margin:0;font-size:11px;color:#8a909b;">Replying directly to this email goes to ${escapeHtml(email)}.</p>
    `;

    return layout({
        path: "contact",
        title: `message via ${appName}`,
        preview: `${name} (${email}): ${message.slice(0, 120)}`,
        bodyHtml,
        footerNote: appName,
    });
}
