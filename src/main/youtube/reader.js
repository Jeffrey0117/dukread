// 把段落排成一份「好讀、可列印」的 HTML,交給 printToPDF 變成有文字層的 PDF
// (這樣匯進 dukRead 後,查字/畫線/中英對照全部適用)。

const esc = (s) =>
  String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

export function fmtTime(sec) {
  sec = Math.max(0, Math.floor(sec || 0))
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60
  const mm = h ? String(m).padStart(2, '0') : String(m)
  return `${h ? h + ':' : ''}${mm}:${String(s).padStart(2, '0')}`
}

const CSS = `
:root { color-scheme: light; }
* { box-sizing: border-box; }
html, body { margin: 0; background: #fff; }
body { font-family: Georgia, "Noto Serif TC", "Songti TC", serif; color: #23201b; line-height: 1.85; }
article { max-width: 42rem; margin: 0 auto; padding: 1.4rem 0 2rem; }
header { margin-bottom: 1.8rem; border-bottom: 1px solid #ddd6c7; padding-bottom: 1rem; }
h1 { font-size: 1.55rem; line-height: 1.3; margin: 0 0 .4rem; }
a.src { font-size: .78rem; color: #8a6d3b; text-decoration: none; word-break: break-all; }
.meta { font-size: .74rem; color: #9a9384; margin-top: .35rem; letter-spacing: .02em; }
p { margin: 0 0 1.1rem; font-size: 1.05rem; text-align: left; orphans: 2; widows: 2; }
p .t { display: inline-block; min-width: 3.2rem; margin-right: .55rem; color: #b6ab93;
       font-family: ui-monospace, Menlo, Consolas, monospace; font-size: .72rem; vertical-align: 1px; }
`

/**
 * doc: { title, url, source, language, paragraphs:[{start,text}], showTimestamps }
 * 回傳完整 HTML 字串。
 */
export function readingHtml(doc) {
  const { title = '', url = '', source = '', language = '', paragraphs = [], showTimestamps = false } = doc || {}
  const body = (paragraphs || [])
    .map((p) => `<p>${showTimestamps ? `<span class="t">${fmtTime(p.start)}</span>` : ''}${esc(p.text)}</p>`)
    .join('\n')
  const sub = [
    language ? String(language).toUpperCase() : '',
    source === 'whisper' ? '語音辨識' : source === 'youtube' ? 'YouTube 字幕' : '',
  ]
    .filter(Boolean)
    .join(' · ')
  return `<!doctype html>
<html lang="${esc(language || 'en')}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title || 'dukRead')}</title>
<style>${CSS}</style></head>
<body><article>
<header>
<h1>${esc(title || '(無標題)')}</h1>
${url ? `<a class="src" href="${esc(url)}">${esc(url)}</a>` : ''}
${sub ? `<div class="meta">${esc(sub)}</div>` : ''}
</header>
${body || '<p>(沒有可讀的內容)</p>'}
</article></body></html>`
}
