// 串整條線:輸入 YouTube 網址 → 逐字稿 { meta, transcript }。
// 有字幕先抓字幕(秒級、不下載影片);沒有才下載音訊用 whisper 聽寫。

import { createRequire } from 'node:module'
import { videoInfo, pickCaptionTrack, fetchCaptions } from './captions.js'
import { fetchAudio } from './audio.js'
import { AppError } from '../errors.js'

// whisper-kit 是 CommonJS,從 ESM 用 createRequire 載入 vendor 那份。
const require = createRequire(import.meta.url)

function metaOf(info) {
  return { title: info.title, url: info.url, duration: info.duration, language: info.language }
}

async function runWhisper(file, onProgress) {
  const createWhisper = require('./vendor/whisper-kit/index.js')
  const whisper = createWhisper({ python: process.env.PYTHON || 'python', maxWords: 0 })
  try {
    return await whisper.transcribe(file, { onProgress })
  } catch (err) {
    // whisper 的 WhisperError.code 是 'spawn_failed' | 'failed' | ...;轉成頁面看得懂的 code
    if (err && err.code === 'spawn_failed') throw new AppError('no_whisper', err.message)
    throw new AppError('whisper_failed', err && err.message ? err.message : String(err))
  }
}

/**
 * input: YouTube 網址
 * opts: { onStage(ev), workDir }  ev = { stage, detail?, percent? }
 *       stage: 'info' | 'captions' | 'audio' | 'transcribe'
 * 回傳 { meta:{title,url,duration,language}, transcript:{language,duration,source,segments} }
 */
export async function getTranscript(input, { onStage = () => {}, workDir } = {}) {
  onStage({ stage: 'info' })
  const info = await videoInfo(input)
  const track = pickCaptionTrack(info)

  if (track) {
    onStage({ stage: 'captions', detail: track.auto ? '自動字幕' : '人工字幕' })
    const transcript = await fetchCaptions(info, track, workDir)
    return { meta: metaOf(info), transcript }
  }

  onStage({ stage: 'audio' })
  const audio = await fetchAudio(input, workDir, (p) => onStage({ stage: 'audio', percent: p }))
  onStage({ stage: 'transcribe' })
  const r = await runWhisper(audio, (p) => onStage({ stage: 'transcribe', percent: p }))
  return {
    meta: metaOf(info),
    transcript: { language: r.language, duration: r.duration, source: 'whisper', segments: r.segments || [] },
  }
}
