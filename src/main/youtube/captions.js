// yt-dlp:影片資訊、挑哪條字幕、json3 轉成一句一句、抓字幕成逐字稿。
// 從 dukReel/src/youtube.js 搬來(只留抓字幕要用的部分,拿掉下載影片/切段)。

import { readFileSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { ytDlp, ytArgs, run } from './tools.js'
import { AppError } from '../errors.js'

function exe() {
  const found = ytDlp()
  if (!found) throw new AppError('no_ytdlp')
  return found
}

const lastLine = (text) => String(text || '').trim().split('\n').pop()

/** 影片資訊(標題、長度、語言、字幕清單),不下載影片 */
export async function videoInfo(url) {
  const { code, stdout, stderr } = await run(exe(), [...ytArgs(), '-J', '--skip-download', url], { timeoutMs: 120000 })
  if (code !== 0) throw new AppError('yt_info_failed', lastLine(stderr))
  const full = JSON.parse(stdout)
  return {
    id: full.id,
    url: full.webpage_url || url,
    title: full.title,
    duration: full.duration,
    language: full.language || null,
    subtitles: Object.keys(full.subtitles || {}).filter((k) => k !== 'live_chat'),
    automatic: Object.keys(full.automatic_captions || {}),
  }
}

/**
 * 用哪一條字幕:人工上的(原文)優先,再來自動產生的原文。
 * 自動字幕清單裡有一堆「翻譯成別的語言」的,只認原文那條(-orig 結尾,或跟影片語言同名)。
 * 回傳 { key, auto, language } 或 null(沒字幕 → 只能下載音訊自己聽寫)。
 */
export function pickCaptionTrack(info) {
  const orig = info.automatic.find((k) => k.endsWith('-orig'))
  const lang = info.language || (orig ? orig.replace(/-orig$/, '') : null)
  if (!lang) return null
  const base = lang.split('-')[0]
  const manual = info.subtitles.find((k) => k === lang) || info.subtitles.find((k) => k.split('-')[0] === base)
  if (manual) return { key: manual, auto: false, language: lang }
  const auto = orig || info.automatic.find((k) => k === lang)
  return auto ? { key: auto, auto: true, language: lang } : null
}

const CJK = /[぀-ヿ㐀-䶿一-鿿豈-﫿가-힯]/

/**
 * YouTube 的 json3 字幕 → 一句一句的 cues [{start,end,text}](秒)。
 * 自動字幕每個字都有時間 → 照停頓和長度重新切;人工字幕一個 event 就是一句。
 */
export function parseJson3(doc) {
  const events = (doc.events || []).filter((e) => Array.isArray(e.segs))
  const hasWordTimes = events.some((e) => e.segs.some((s) => s.tOffsetMs != null))
  if (!hasWordTimes) {
    return events
      .map((e) => ({
        start: e.tStartMs / 1000,
        end: (e.tStartMs + (e.dDurationMs || 0)) / 1000,
        text: e.segs.map((s) => s.utf8 || '').join('').replace(/\s+/g, ' ').trim(),
      }))
      .filter((c) => c.text)
  }
  const words = events.flatMap((e) =>
    e.segs
      .filter((s) => (s.utf8 || '').trim())
      .map((s, i) => ({ t: (e.tStartMs + (s.tOffsetMs || 0)) / 1000, text: i === 0 && !CJK.test(s.utf8) ? ` ${s.utf8.trimStart()}` : s.utf8 }))
  )
  return groupWords(words)
}

const MAX_GAP = 0.8
const MAX_SECONDS = 4.5

/** 字(帶時間) → 字幕大小的句:停頓超過 MAX_GAP、太長、或句尾標點就斷 */
export function groupWords(words) {
  const cues = []
  let current = null
  const close = (end) => {
    if (!current) return
    const text = current.text.replace(/\s+/g, ' ').trim()
    if (text) cues.push({ start: round(current.start), end: round(Math.max(end, current.last + 0.3)), text })
    current = null
  }
  for (const [i, w] of words.entries()) {
    const next = words[i + 1]
    if (current) {
      const joined = (current.text + w.text).trim()
      const limit = CJK.test(joined) ? 16 : 42
      if (joined.length > limit || w.t - current.start >= MAX_SECONDS) close(w.t)
    }
    if (!current) current = { start: w.t, last: w.t, text: '' }
    current = { ...current, last: w.t, text: current.text + w.text }
    const gap = next ? next.t - w.t : Infinity
    const sentenceEnd = /[.?!。？！]\s*$/.test(w.text)
    if (!next || gap > MAX_GAP || sentenceEnd) close(next ? Math.min(next.t, w.t + MAX_GAP) : w.t + 0.6)
  }
  return cues.map((c, i) => (cues[i + 1] && c.end > cues[i + 1].start ? { ...c, end: cues[i + 1].start } : c))
}

const round = (n) => Math.round(n * 100) / 100

/** 抓那條字幕並轉成逐字稿 { language, duration, source:'youtube', segments } */
export async function fetchCaptions(info, track, dir) {
  const { stderr } = await run(exe(), [
    ...ytArgs(), '--skip-download',
    track.auto ? '--write-auto-subs' : '--write-subs', '--sub-langs', track.key, '--sub-format', 'json3',
    '-o', join(dir, 'yt-subs'), info.url,
  ], { timeoutMs: 120000 })
  const file = readdirSync(dir).find((f) => f.startsWith('yt-subs.') && f.endsWith('.json3'))
  if (!file) throw new AppError('yt_captions_failed', lastLine(stderr))
  const doc = JSON.parse(readFileSync(join(dir, file), 'utf8'))
  rmSync(join(dir, file), { force: true })
  return { language: track.language, duration: info.duration, source: 'youtube', segments: parseJson3(doc) }
}
