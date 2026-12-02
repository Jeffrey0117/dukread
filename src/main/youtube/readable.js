// dukRead「從 YouTube 匯入」的核心新邏輯:把字幕大小的一句句 cues,合併成「好讀的段落」。
// 字幕是為了「一行一行跟著唸」切的,太碎不好閱讀;閱讀要的是成段的文字。
// 斷段:句尾標點 + 夠長 + (停頓夠久 或 已經太長) → 斷;長停頓(換主題)沒標點也斷;單段爆長硬斷。

const PAUSE_BREAK = 2.0 // 秒:cue 之間靜默超過這麼久 → 換段
const MIN_PARA_CHARS = 200 // 短於這個不輕易斷
const MAX_PARA_CHARS = 650 // 大約到這個長度就找機會斷

// 音樂符號 ♩♪♫♬♭♮♯,和 [Music] / [Applause] / (music) / 【音樂】 這類非語音標記。
const MUSIC_NOTE = /[♩-♯]/g
const SOUND_CUE = /[[(【]\s*(?:music|applause|laughter|cheering|cheers|singing|instrumental|音樂|掌聲|笑聲|歡呼)[^\])】]*[\])】]/gi

export const clean = (t) => String(t == null ? '' : t).replace(/\s+/g, ' ').trim()
// 音符拿掉後可能留下空括號 [ ] ( ) 【 】,一併清掉。
const EMPTY_BRACKET = /[[(【]\s*[\])】]/g
/** clean + 拿掉音樂符號和非語音標記(給閱讀用,字幕裡的 ♪、[Music]、[♪♪♪] 讀起來是雜訊)。 */
export const stripNoise = (t) =>
  clean(String(t == null ? '' : t).replace(SOUND_CUE, ' ').replace(MUSIC_NOTE, ' ').replace(EMPTY_BRACKET, ' '))
export const endsSentence = (t) => /[.?!。？！]["'”’)\]]*$/.test(clean(t))

/**
 * segments: [{ start, end, text }] → paragraphs: [{ start, end, text }]
 * opts: { pauseBreak, minChars, maxChars }
 */
export function toParagraphs(segments, opts = {}) {
  const pause = opts.pauseBreak != null ? opts.pauseBreak : PAUSE_BREAK
  const minC = opts.minChars != null ? opts.minChars : MIN_PARA_CHARS
  const maxC = opts.maxChars != null ? opts.maxChars : MAX_PARA_CHARS

  const cues = (Array.isArray(segments) ? segments : [])
    .map((s) => ({ start: +s.start || 0, end: +s.end || +s.start || 0, text: stripNoise(s.text) }))
    .filter((c) => c.text)

  const out = []
  let cur = null
  const push = () => {
    if (cur && cur.text) out.push({ start: cur.start, end: cur.end, text: cur.text })
    cur = null
  }

  for (let i = 0; i < cues.length; i++) {
    const c = cues[i]
    if (!cur) cur = { start: c.start, end: c.end, text: c.text }
    else cur = { start: cur.start, end: c.end, text: clean(`${cur.text} ${c.text}`) }

    const next = cues[i + 1]
    if (!next) {
      push()
      break
    }
    const gap = next.start - c.end
    const len = cur.text.length
    const atSentence = endsSentence(c.text)
    const bigPause = gap >= pause

    if (
      (atSentence && len >= minC && (bigPause || len >= maxC)) ||
      (bigPause && len >= 40) ||
      len >= maxC * 1.8
    ) {
      push()
    }
  }
  if (cur) push()
  return out
}
