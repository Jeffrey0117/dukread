// 「從 YouTube 匯入」的總指揮:網址 → 逐字稿 → 好讀段落 → 有文字層的 PDF → 進書櫃。
// 產出的 PDF 存在使用者資料夾的 youtube/ 底下(書櫃只記路徑,不複製),之後就是一本普通的書。

import { BrowserWindow } from 'electron'
import { mkdtemp, rm, mkdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { getTranscript } from './transcript.js'
import { toParagraphs } from './readable.js'
import { readingHtml } from './reader.js'
import { AppError } from '../errors.js'

const safeName = (s) =>
  String(s || 'youtube').replace(/[\\/:*?"<>|]/g, '_').replace(/\s+/g, ' ').trim().slice(0, 80) || 'youtube'

async function htmlToPdf(html, pdfPath) {
  const tmp = `${pdfPath}.src.html`
  await writeFile(tmp, html, 'utf8')
  // 隱藏視窗(不是 offscreen——offscreen 的 printToPDF 會卡);印好就銷毀。
  const off = new BrowserWindow({ show: false })
  try {
    await off.loadFile(tmp)
    const pdf = await off.webContents.printToPDF({
      printBackground: true,
      pageSize: 'A4',
      margins: { top: 0.8, bottom: 0.8, left: 0.8, right: 0.8 },
    })
    await writeFile(pdfPath, pdf)
  } finally {
    off.destroy()
    rm(tmp, { force: true }).catch(() => {})
  }
}

/**
 * createImporter({ library, dataDir, send })
 *   library  — 書櫃(library.add(pdfPath) 上架)
 *   dataDir  — 使用者資料夾(產出的 PDF 放這底下 youtube/)
 *   send(ev) — 把進度送給視窗(stage: info|captions|audio|transcribe|pdf|done)
 */
export function createImporter({ library, dataDir, send = () => {} }) {
  async function importUrl(url, opts = {}) {
    const u = String(url || '').trim()
    if (!/^https?:\/\//i.test(u)) throw new AppError('bad_url')

    const work = await mkdtemp(path.join(tmpdir(), 'dukread-yt-'))
    try {
      const { meta, transcript } = await getTranscript(u, { onStage: send, workDir: work })
      const paragraphs = toParagraphs(transcript.segments)
      if (paragraphs.length === 0) throw new AppError('yt_empty')

      send({ stage: 'pdf' })
      const html = readingHtml({
        title: meta.title,
        url: meta.url,
        source: transcript.source,
        language: transcript.language,
        paragraphs,
        showTimestamps: !!opts.showTimestamps,
      })

      const outDir = path.join(dataDir, 'youtube')
      await mkdir(outDir, { recursive: true })
      const pdfPath = path.join(outDir, `${safeName(meta.title)}.pdf`)
      await htmlToPdf(html, pdfPath)

      const book = await library.add(pdfPath)
      send({ stage: 'done' })
      return book
    } finally {
      rm(work, { recursive: true, force: true }).catch(() => {})
    }
  }

  return { import: importUrl }
}
