import type { Ticket, TranscriptMessage } from './types.ts'
import { escapeHtml } from './utils.ts'

function formatDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return `${new Intl.DateTimeFormat('es-UY', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'America/Montevideo',
  }).format(date)} (UY)`
}

function safeUrl(url: string): string {
  return /^https?:\/\//i.test(url) ? escapeHtml(url) : '#'
}

function renderMessage(message: TranscriptMessage): string {
  const avatar = message.authorAvatarUrl
    ? `<img class="avatar" src="${safeUrl(message.authorAvatarUrl)}" alt="" loading="lazy">`
    : `<div class="avatar avatar-fallback">${escapeHtml(message.authorTag.slice(0, 1).toUpperCase())}</div>`

  const attachments = message.attachments
    .map(
      (file) =>
        `<a class="attachment" href="${safeUrl(file.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(file.name)}</a>`,
    )
    .join('')

  const embeds = message.embeds
    .map((embed) => {
      const title = embed.title
        ? `<div class="embed-title">${escapeHtml(embed.title)}</div>`
        : ''
      const description = embed.description
        ? `<div class="embed-description">${escapeHtml(embed.description)}</div>`
        : ''
      const fields = (embed.fields ?? [])
        .map(
          (field) =>
            `<div class="embed-field"><span>${escapeHtml(field.name)}</span><p>${escapeHtml(field.value)}</p></div>`,
        )
        .join('')
      return `<div class="embed">${title}${description}${fields}</div>`
    })
    .join('')

  const content = message.content
    ? `<div class="content">${escapeHtml(message.content)}</div>`
    : '<div class="content empty">(sin texto)</div>'

  return `<article class="message">
    ${avatar}
    <div class="body">
      <header>
        <span class="author">${escapeHtml(message.authorTag)}</span>
        ${message.bot ? '<span class="bot">BOT</span>' : ''}
        <time datetime="${escapeHtml(message.timestamp)}">${escapeHtml(formatDate(message.timestamp))}</time>
      </header>
      ${content}
      ${embeds}
      ${attachments ? `<div class="attachments">${attachments}</div>` : ''}
    </div>
  </article>`
}

export interface TranscriptInput {
  ticket: Pick<
    Ticket,
    | 'number'
    | 'subject'
    | 'description'
    | 'userTag'
    | 'createdAt'
    | 'claimedByTag'
  >
  guildName: string
  closedByTag: string | null
  closedAt: string
  messages: TranscriptMessage[]
}

/** Genera una transcripción HTML autocontenida y escapada. */
export function buildTranscriptHtml(input: TranscriptInput): string {
  const { ticket } = input
  const rows = input.messages.map(renderMessage).join('\n')
  const meta = [
    ['Servidor', input.guildName],
    ['Ticket', `#${String(ticket.number).padStart(4, '0')}`],
    ['Abierto por', ticket.userTag],
    ['Asunto', ticket.subject],
    ['Atendido por', ticket.claimedByTag ?? 'Sin reclamar'],
    ['Cerrado por', input.closedByTag ?? 'Sistema'],
    ['Abierto', formatDate(ticket.createdAt)],
    ['Cerrado', formatDate(input.closedAt)],
    ['Mensajes', String(input.messages.length)],
  ]
    .map(
      ([label, value]) =>
        `<div><dt>${escapeHtml(label ?? '')}</dt><dd>${escapeHtml(value ?? '')}</dd></div>`,
    )
    .join('')

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Transcript #${String(ticket.number).padStart(4, '0')} · ${escapeHtml(input.guildName)}</title>
<style>
  :root { color-scheme: dark; --bg:#0e1110; --surface:#151a18; --surface-2:#1c231f; --line:#2a332e; --text:#edf2ee; --muted:#9aa8a0; --accent:#b7f36b; }
  * { box-sizing: border-box; }
  body { margin:0; background:var(--bg); color:var(--text); font:15px/1.55 "Segoe UI", system-ui, -apple-system, sans-serif; }
  .wrap { max-width: 920px; margin: 0 auto; padding: 32px 20px 64px; }
  header.top { display:flex; flex-wrap:wrap; gap:12px; align-items:baseline; justify-content:space-between; margin-bottom:20px; }
  h1 { margin:0; font-size:24px; letter-spacing:-0.02em; }
  .brand { color:var(--accent); font-weight:650; letter-spacing:0.04em; text-transform:uppercase; font-size:12px; }
  .meta { display:grid; grid-template-columns:repeat(auto-fit,minmax(180px,1fr)); gap:1px; background:var(--line); border:1px solid var(--line); border-radius:14px; overflow:hidden; margin-bottom:20px; }
  .meta > div { background:var(--surface); padding:12px 14px; }
  dt { color:var(--muted); font-size:12px; text-transform:uppercase; letter-spacing:0.05em; }
  dd { margin:4px 0 0; overflow-wrap:anywhere; }
  .reason { background:var(--surface); border:1px solid var(--line); border-radius:14px; padding:14px 16px; margin-bottom:20px; white-space:pre-wrap; overflow-wrap:anywhere; }
  .reason strong { display:block; color:var(--muted); font-size:12px; text-transform:uppercase; letter-spacing:0.05em; margin-bottom:6px; }
  .messages { display:flex; flex-direction:column; gap:10px; }
  .message { display:flex; gap:12px; background:var(--surface); border:1px solid var(--line); border-radius:14px; padding:12px 14px; }
  .avatar { width:36px; height:36px; border-radius:50%; flex:none; object-fit:cover; background:var(--surface-2); }
  .avatar-fallback { display:grid; place-items:center; font-weight:650; color:var(--accent); }
  .body { min-width:0; flex:1; }
  .body header { display:flex; flex-wrap:wrap; align-items:center; gap:8px; margin-bottom:4px; }
  .author { font-weight:650; }
  .bot { font-size:11px; letter-spacing:0.05em; background:#3a2f6b; color:#d9d2ff; padding:2px 5px; border-radius:4px; }
  time { color:var(--muted); font-size:12px; font-variant-numeric:tabular-nums; }
  .content { white-space:pre-wrap; overflow-wrap:anywhere; }
  .content.empty { color:var(--muted); font-style:italic; }
  .embed { margin-top:8px; padding:10px 12px; background:var(--surface-2); border-left:3px solid var(--accent); border-radius:6px; }
  .embed-title { font-weight:650; margin-bottom:4px; }
  .embed-description { white-space:pre-wrap; overflow-wrap:anywhere; color:var(--text); }
  .embed-field span { display:block; font-weight:650; font-size:13px; margin-top:8px; }
  .embed-field p { margin:2px 0 0; white-space:pre-wrap; overflow-wrap:anywhere; color:var(--muted); }
  .attachments { display:flex; flex-wrap:wrap; gap:8px; margin-top:8px; }
  .attachment { color:var(--accent); text-decoration:none; border:1px solid var(--line); border-radius:8px; padding:4px 8px; font-size:13px; }
  .attachment:hover { text-decoration:underline; }
  footer { margin-top:24px; color:var(--muted); font-size:12px; text-align:center; }
</style>
</head>
<body>
<div class="wrap">
  <header class="top">
    <div>
      <div class="brand">Hades · Transcripción</div>
      <h1>${escapeHtml(input.guildName)} · Ticket #${String(ticket.number).padStart(4, '0')}</h1>
    </div>
  </header>
  <dl class="meta">${meta}</dl>
  <div class="reason"><strong>Motivo</strong>${escapeHtml(ticket.description || ticket.subject)}</div>
  <section class="messages">
    ${rows || '<div class="message"><div class="body"><div class="content empty">No se pudieron recuperar mensajes.</div></div></div>'}
  </section>
  <footer>Generado por Hades el ${escapeHtml(formatDate(input.closedAt))}</footer>
</div>
</body>
</html>`
}

export function transcriptFileName(
  ticketNumber: number,
  userTag: string,
): string {
  const safeUser =
    userTag.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'usuario'
  return `transcript-${String(ticketNumber).padStart(4, '0')}-${safeUser}.html`
}
