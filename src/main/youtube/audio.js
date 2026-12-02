// 沒字幕時:只抓音訊(不抓畫面),交給 whisper 聽寫。

import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { ytDlp, ytArgs, run } from './tools.js'
import { AppError } from '../errors.js'

const PERCENT = /\[download\]\s+([\d.]+)%/

/** 下載 url 的音訊到 dir/audio.m4a,回傳路徑;下載過就直接用 */
export async function fetchAudio(url, dir, onProgress) {
  const target = join(dir, 'audio.m4a')
  if (existsSync(target)) return target
  const exe = ytDlp()
  if (!exe) throw new AppError('no_ytdlp')
  const { code, stderr } = await run(exe, [
    ...ytArgs(), '-f', 'ba[ext=m4a]/ba/bestaudio', '--newline', '-o', target, url,
  ], {
    onLine: (line) => {
      const m = line.match(PERCENT)
      if (m && onProgress) onProgress(Number(m[1]))
    },
  })
  if (code !== 0 || !existsSync(target)) throw new AppError('yt_audio_failed', stderr.trim().split('\n').pop())
  return target
}
