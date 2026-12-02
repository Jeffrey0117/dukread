import test from 'node:test'
import assert from 'node:assert'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { normalizeVideoList, normalizeLesson } from '../src/main/reelscript/shape.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const fixture = (name) => JSON.parse(readFileSync(path.join(HERE, 'fixtures', name), 'utf8'))

test('normalizeVideoList：真實公開影片清單', () => {
  const d = normalizeVideoList(fixture('reelscript-videos.json'))
  assert.ok(d.total > 0)
  assert.ok(d.videos.length > 0)
  assert.ok(d.videos.every((v) => v.id && v.title), '每支要有 id 和標題')
})

test('normalizeLesson：逐句英中 + 單字 + 金句', () => {
  const l = normalizeLesson(fixture('reelscript-lesson.json'))
  assert.ok(l.id && l.title)
  assert.ok(l.segments.length > 0, '要有句子')
  assert.ok(l.segments.every((s) => s.en || s.zh), '每句至少有英或中')
  const withZh = l.segments.filter((s) => s.en && s.zh)
  assert.ok(withZh.length > 0, '要有逐句英中對照')
  assert.ok(l.goldenQuotes.length > 0 && l.goldenQuotes.every((q) => q.en && q.zh), '金句要有英中')
  assert.ok(Array.isArray(l.keyPoints) && l.keyPoints.length > 0, '要有重點')
  // 單字:至少有一個(fixture 裡 shiny objects / bad habits 等)
  assert.ok(l.vocabulary.length > 0, '要有彙整的重點單字')
  assert.ok(l.vocabulary.every((w) => w.word && w.translation))
})

test('normalizeLesson：單字去重(同一個字不重複)', () => {
  const l = normalizeLesson({
    segments: [
      { en: 'a', zh: '甲', vocabulary: [{ word: 'focus', translation: '專注' }] },
      { en: 'b', zh: '乙', vocabulary: [{ word: 'focus', translation: '專注' }, { word: 'goal', translation: '目標' }] },
    ],
  })
  assert.strictEqual(l.vocabulary.length, 2)
})

test('normalizeLesson：空輸入不炸', () => {
  const l = normalizeLesson({})
  assert.deepStrictEqual(l.segments, [])
  assert.deepStrictEqual(l.vocabulary, [])
  assert.deepStrictEqual(l.goldenQuotes, [])
})
