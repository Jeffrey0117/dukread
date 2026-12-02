// reelscript 教材在 DukRead 這端的書櫃 + 離線快取。
// 打開一堂課:先讀本機快取,沒有才打 API 抓回來存起來(之後離線也讀得到)。
// 跟 PDF 書櫃(library.js)分開:PDF 是硬碟上的檔,課是 reelscript 的內容。

import { mkdir, readFile, writeFile, rm } from 'node:fs/promises'
import path from 'node:path'

import { AppError } from '../errors.js'
import { createJsonFile } from '../json-store.js'
import { fetchLesson, listVideos } from './client.js'

export function createLessons({ dataDir, now = Date.now }) {
  const dir = path.join(dataDir, 'reelscript')
  const shelf = createJsonFile(path.join(dir, 'lessons.json'), []) // 進過書櫃的課
  const cacheFile = (id) => path.join(dir, bare(id), 'lesson.json')

  function bare(id) {
    const safe = String(id || '').replace(/[^a-zA-Z0-9_-]/g, '')
    if (!safe) throw new AppError('bad_input')
    return safe
  }

  /** 逛 reelscript 公開影片(即時,不存) */
  function browse(opts) {
    return listVideos(opts || {})
  }

  /** 打開一堂課:快取優先,沒有才抓;回正規化後的 lesson,並進書櫃 */
  async function open(id) {
    bare(id)
    let lesson = await readCache(id)
    if (lesson) {
      await touch(id)
      return lesson
    }
    lesson = await fetchLesson(id) // 沒快取又離線 → 這裡丟 reelscript_offline
    await writeCache(id, lesson)
    await remember(lesson)
    return lesson
  }

  /** 書櫃裡的課(最近開的在前) */
  async function list() {
    const items = await shelf.read()
    return [...items].sort((a, b) => (b.openedAt || 0) - (a.openedAt || 0))
  }

  /** 從書櫃移除並刪掉快取 */
  async function remove(id) {
    bare(id)
    await shelf.update((items) => ({ value: items.filter((x) => x.id !== id), result: null }))
    await rm(path.join(dir, bare(id)), { recursive: true, force: true }).catch(() => {})
    return null
  }

  async function readCache(id) {
    try {
      return JSON.parse(await readFile(cacheFile(id), 'utf8'))
    } catch {
      return null
    }
  }
  async function writeCache(id, lesson) {
    await mkdir(path.dirname(cacheFile(id)), { recursive: true })
    await writeFile(cacheFile(id), JSON.stringify(lesson), 'utf8')
  }
  function remember(lesson) {
    const item = {
      id: lesson.id,
      title: lesson.title,
      channel: lesson.channel,
      source: lesson.source,
      segments: lesson.segments.length,
      openedAt: now(),
      cachedAt: now(),
    }
    return shelf.update((items) => ({ value: [item, ...items.filter((x) => x.id !== item.id)], result: item }))
  }
  function touch(id) {
    return shelf.update((items) => ({
      value: items.map((x) => (x.id === id ? { ...x, openedAt: now() } : x)),
      result: null,
    }))
  }

  return { browse, open, list, remove }
}
