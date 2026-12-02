// reelscript 公開 API 客戶端。只打 /api/public/*(read、免登入、不吃額度)。
// base URL 可用 REELSCRIPT_BASE_URL 覆蓋(測試/換站用)。

import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { AppError } from '../errors.js'
import { normalizeVideoList, normalizeLesson } from './shape.js'

// base URL 不寫死在源碼(這是公開 repo,私人主機不進版控)。
// 來源:環境變數 REELSCRIPT_BASE_URL,或 repo 根的 reelscript.config.json(gitignored,打包時帶進去)。
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
let configuredBase

function readConfiguredBase() {
  if (configuredBase !== undefined) return configuredBase
  try {
    const cfg = JSON.parse(readFileSync(path.join(ROOT, 'reelscript.config.json'), 'utf8'))
    configuredBase = typeof cfg.baseUrl === 'string' ? cfg.baseUrl : ''
  } catch {
    configuredBase = ''
  }
  return configuredBase
}

export const baseUrl = () => (process.env.REELSCRIPT_BASE_URL || readConfiguredBase() || '').replace(/\/+$/, '')

async function getJson(pathAndQuery) {
  if (!baseUrl()) throw new AppError('reelscript_not_configured')
  let res
  try {
    res = await fetch(baseUrl() + pathAndQuery, { headers: { Accept: 'application/json' } })
  } catch (err) {
    throw new AppError('reelscript_offline', err && err.message)
  }
  if (!res.ok) throw new AppError('reelscript_http', `HTTP ${res.status} ${pathAndQuery}`)
  try {
    return await res.json()
  } catch (err) {
    throw new AppError('reelscript_bad_response', err && err.message)
  }
}

/** 逛公開影片清單 { total, offset, limit, videos:[...] } */
export async function listVideos({ limit = 24, offset = 0 } = {}) {
  const lim = Math.max(1, Math.min(60, +limit || 24))
  const off = Math.max(0, +offset || 0)
  return normalizeVideoList(await getJson(`/api/public/videos?limit=${lim}&offset=${off}`))
}

/** 一支影片的雙語課(逐句英中 + 單字 + 金句 + 重點) */
export async function fetchLesson(id) {
  if (!id) throw new AppError('bad_input')
  return normalizeLesson(await getJson(`/api/public/videos/${encodeURIComponent(id)}/lesson`))
}
