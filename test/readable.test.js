import test from 'node:test'
import assert from 'node:assert'
import { toParagraphs, endsSentence, clean } from '../src/main/youtube/readable.js'

test('把很多短 cue 合併成比較少的段落', () => {
  const segs = []
  for (let i = 0; i < 24; i++) segs.push({ start: i * 3, end: i * 3 + 2.5, text: `This is sentence number ${i}.` })
  const paras = toParagraphs(segs)
  assert.ok(paras.length >= 1, '至少一段')
  assert.ok(paras.length < segs.length, `應該比 cue 少，實得 ${paras.length}`)
  assert.ok(paras.every((p) => p.text.length > 0))
  assert.ok(paras[0].text.length > 40, '合併後的段落應該比單句長')
})

test('長停頓會斷段（自動字幕沒標點也要斷）', () => {
  const segs = [
    { start: 0, end: 2, text: 'hello everyone welcome back' },
    { start: 2, end: 4, text: 'today we talk about rivers' },
    { start: 30, end: 32, text: 'now the second topic begins' },
    { start: 32, end: 34, text: 'and it keeps going right here' },
  ]
  const paras = toParagraphs(segs, { minChars: 10 })
  assert.ok(paras.length >= 2, `30 秒的停頓應該斷段，實得 ${paras.length}`)
})

test('一整段有標點、夠長 → 會在句尾斷成多段', () => {
  const long = 'A'.repeat(30) + '.'
  const segs = []
  for (let i = 0; i < 60; i++) segs.push({ start: i * 2, end: i * 2 + 1.8, text: long })
  const paras = toParagraphs(segs)
  assert.ok(paras.length >= 2, `長內容應該斷成多段，實得 ${paras.length}`)
  assert.ok(paras.every((p) => /\.$/.test(p.text)), '每段都在句尾斷')
})

test('endsSentence 認得句尾標點', () => {
  assert.ok(endsSentence('Done.'))
  assert.ok(endsSentence('Really?'))
  assert.ok(endsSentence('He said "yes."'))
  assert.ok(!endsSentence('and then'))
})

test('clean 收斂空白', () => {
  assert.strictEqual(clean('  a   b\n c  '), 'a b c')
})

test('拿掉音樂符號與 [Music] 之類的非語音標記', () => {
  const segs = [
    { start: 0, end: 2, text: '[♪♪♪] ♪ We are no strangers to love ♪' },
    { start: 2, end: 4, text: '[Music]' },
    { start: 4, end: 6, text: '♫ You know the rules and so do I ♫' },
  ]
  const text = toParagraphs(segs, { minChars: 5 }).map((p) => p.text).join(' ')
  assert.ok(!/[♩-♯]/.test(text), `不該有音樂符號：${text}`)
  assert.ok(!/music/i.test(text), `不該有 [Music]：${text}`)
  assert.ok(!/\[\s*\]/.test(text), `不該留下空括號：${text}`)
  assert.ok(/strangers to love/.test(text) && /know the rules/.test(text), '歌詞文字要留著')
})

test('空輸入 → 空輸出', () => {
  assert.deepStrictEqual(toParagraphs([]), [])
  assert.deepStrictEqual(toParagraphs(null), [])
  assert.deepStrictEqual(toParagraphs(undefined), [])
})
