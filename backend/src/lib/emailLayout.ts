import type { Language } from "./i18n.js";

interface Link {
  label: string;
  url: string;
}

export interface Email {
  language: Language;
  /** Also the heading of the message. */
  subject: string;
  /** Who receives the answers, when it is not the address that sends. */
  replyTo?: string;
  /** A text is a paragraph, a list of rows is a table. */
  body: (string | { label: string; value: string }[])[];
  action: Link;
  footer?: { text: string; link: Link };
}

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Mail clients ignore style sheets and CSS variables: the light theme's colours, inline.
const CELL = "padding:10px 0;border-top:1px solid #ecebe8";

function toHtml({ language, subject, body, action, footer }: Email): string {
  const blocks = body.map((block) =>
    typeof block === "string"
      ? `<p style="margin:0 0 16px">${escapeHtml(block)}</p>`
      : `<table style="width:100%;border-collapse:collapse;margin:0 0 16px">${block
          .map(
            ({ label, value }) =>
              `<tr><td style="${CELL}">${escapeHtml(label)}</td><td style="${CELL};text-align:right;white-space:nowrap;font-weight:600">${escapeHtml(value)}</td></tr>`
          )
          .join("")}</table>`
  );
  return `<!DOCTYPE html>
<html lang="${language}">
<body style="margin:0;padding:24px 12px;background:#fbf9f7;color:#142e45;font:16px/1.5 Inter,Segoe UI,Helvetica,Arial,sans-serif">
<div style="max-width:560px;margin:0 auto">
<p style="margin:0 0 16px;font-size:20px;font-weight:700">Finéa</p>
<div style="padding:24px;background:#fff;border:1px solid #ecebe8;border-radius:12px">
<h1 style="margin:0 0 16px;font-size:20px;line-height:1.3">${escapeHtml(subject)}</h1>
${blocks.join("\n")}
<p style="margin:24px 0 0"><a href="${escapeHtml(action.url)}" style="display:inline-block;padding:12px 20px;background:#142e45;color:#fff;border-radius:8px;font-weight:600;text-decoration:none">${escapeHtml(action.label)}</a></p>
</div>${
    footer
      ? `\n<p style="margin:16px 0 0;font-size:13px;color:#42566a">${escapeHtml(footer.text)} <a href="${escapeHtml(footer.link.url)}" style="color:#1d5fa6">${escapeHtml(footer.link.label)}</a></p>`
      : ""
  }
</div>
</body>
</html>`;
}

function toText({ language, body, action, footer }: Email): string {
  // Only French sets a space before a colon.
  const colon = language === "fr" ? " :" : ":";
  return [
    ...body.map((block) =>
      typeof block === "string"
        ? block
        : block.map(({ label, value }) => `- ${label}${colon} ${value}`).join("\n")
    ),
    `${action.label}${colon} ${action.url}`,
    ...(footer ? [`${footer.text}\n${footer.link.label}${colon} ${footer.link.url}`] : [])
  ].join("\n\n");
}

export function renderEmail(email: Email) {
  return { subject: email.subject, replyTo: email.replyTo, text: toText(email), html: toHtml(email) };
}
