// A reelscript lesson, read on its own page: the sentences in English and Chinese, the key words, and
// the golden lines. Click any English word to look it up, same as in a PDF.
import { h } from '../dom.js'
import { T } from '../text.js'

const WORD = /[A-Za-z][A-Za-z'’-]*/g

/** Split an English line into text and clickable word spans. `onWord(word, rect, sentence)`. */
function enLine(en, onWord) {
  const nodes = []
  let last = 0
  let m
  WORD.lastIndex = 0
  while ((m = WORD.exec(en))) {
    if (m.index > last) nodes.push(en.slice(last, m.index))
    const token = m[0]
    const word = token.replace(/['’-]+$/, '')
    nodes.push(h('span', { class: 'lw', onclick: (event) => onWord(word, event.target.getBoundingClientRect(), en) }, token))
    last = m.index + token.length
  }
  if (last < en.length) nodes.push(en.slice(last))
  return nodes
}

function readBody(lesson, onWord) {
  if (lesson.segments.length === 0) return h('div', { class: 'quiet' }, T.lesson.empty)
  return h('div', { class: 'lesson-read' }, lesson.segments.map((seg) =>
    h('div', { class: 'seg' },
      h('div', { class: 'seg-en' }, enLine(seg.en, onWord)),
      seg.zh ? h('div', { class: 'seg-zh' }, seg.zh) : null,
    )))
}

function vocabBody(lesson, onWord) {
  if (lesson.vocabulary.length === 0) return h('div', { class: 'quiet' }, T.lesson.noVocab)
  return h('div', { class: 'lesson-vocab' }, lesson.vocabulary.map((w) =>
    h('div', { class: 'lvocab' },
      h('span', { class: 'lvocab-w', onclick: (event) => onWord(w.word, event.target.getBoundingClientRect(), w.word) }, w.word),
      h('span', { class: 'lvocab-t' }, w.translation),
    )))
}

function quotesBody(lesson, onWord) {
  if (lesson.goldenQuotes.length === 0) return h('div', { class: 'quiet' }, T.lesson.noQuotes)
  return h('div', { class: 'lesson-quotes' }, lesson.goldenQuotes.map((q) =>
    h('div', { class: 'lquote' },
      q.en ? h('div', { class: 'lquote-en' }, enLine(q.en, onWord)) : null,
      q.zh ? h('div', { class: 'lquote-zh' }, q.zh) : null,
    )))
}

/** `onTab(name)` switches 讀 / 單字 / 金句; `onWord` and `isStarred` drive the dictionary. */
export function lessonView({ lesson, tab, onTab, onWord }) {
  const header = h('div', { class: 'lesson-head' },
    h('div', { class: 'lesson-title' }, lesson.title),
    lesson.channel ? h('div', { class: 'lesson-sub' }, lesson.channel) : null,
    lesson.theme ? h('div', { class: 'lesson-theme' }, lesson.theme) : null,
    lesson.keyPoints.length ? h('ul', { class: 'lesson-points' }, lesson.keyPoints.map((p) => h('li', {}, p))) : null,
    lesson.source ? h('a', { class: 'lesson-src', href: lesson.source, target: '_blank', rel: 'noreferrer' }, T.lesson.watch) : null,
  )
  const tabsRow = h('div', { class: 'lesson-tabs' },
    ['read', 'vocab', 'quotes'].map((name) => h('button', { class: name === tab ? 'ltab on' : 'ltab', onclick: () => onTab(name) }, T.lesson.tabs[name])),
  )
  const body = tab === 'vocab' ? vocabBody(lesson, onWord)
    : tab === 'quotes' ? quotesBody(lesson, onWord)
      : readBody(lesson, onWord)
  return h('div', { class: 'lesson' }, header, tabsRow, body)
}
