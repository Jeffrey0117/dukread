// Left column, first tab: what there is to read. reelscript lessons (video-derived material) on top,
// then the PDFs. Plus the two ways in: open a PDF, or go browse reelscript's public lessons.
import { h, icon } from '../dom.js'
import { fill, T } from '../text.js'

function bookRow(book, { current, onOpen, onRemove }) {
  const progress = book.missing ? T.shelf.missing : book.pages > 0 ? fill(T.shelf.progress, { page: book.lastPage, pages: book.pages }) : ''
  const classes = ['row', 'book', current ? 'current' : '', book.missing ? 'missing' : ''].filter(Boolean).join(' ')
  return h('div', { class: classes, title: book.path, onclick: () => { if (!book.missing) onOpen(book) } },
    h('div', { class: 'row-main' },
      h('div', { class: 'book-title' }, book.title),
      h('div', { class: 'row-meta' }, progress),
    ),
    h('button', { class: 'row-remove', title: T.shelf.remove, onclick: (event) => { event.stopPropagation(); onRemove(book) } }, icon('close')),
  )
}

function lessonRow(lesson, { current, onOpen, onRemove }) {
  const classes = ['row', 'book', current ? 'current' : ''].filter(Boolean).join(' ')
  return h('div', { class: classes, title: lesson.title, onclick: () => onOpen(lesson.id) },
    h('div', { class: 'row-main' },
      h('div', { class: 'book-title' }, lesson.title),
      h('div', { class: 'row-meta' }, fill(T.shelf.lessonMeta, { n: lesson.segments })),
    ),
    h('button', { class: 'row-remove', title: T.shelf.remove, onclick: (event) => { event.stopPropagation(); onRemove(lesson.id) } }, icon('close')),
  )
}

export function shelfPanel({ books, lessons, currentId, onOpen, onRemove, onPick, onImport, onBrowse, onOpenLesson, onRemoveLesson }) {
  const input = h('input', { class: 'yt-url', type: 'text', spellcheck: 'false', placeholder: T.shelf.ytPlaceholder,
    onkeydown: (event) => { if (event.key === 'Enter') go() } })
  const go = () => { const url = input.value.trim(); if (url) { input.value = ''; onImport(url) } }

  const rows = []
  const both = lessons.length > 0 && books.length > 0
  if (lessons.length > 0) {
    if (both) rows.push(h('div', { class: 'shelf-label' }, T.shelf.lessons))
    for (const lesson of lessons) rows.push(lessonRow(lesson, { current: lesson.id === currentId, onOpen: onOpenLesson, onRemove: onRemoveLesson }))
  }
  if (books.length > 0) {
    if (both) rows.push(h('div', { class: 'shelf-label' }, T.shelf.books))
    for (const book of books) rows.push(bookRow(book, { current: book.id === currentId, onOpen, onRemove }))
  }

  return [
    h('button', { class: 'wide', onclick: onPick }, T.shelf.open),
    h('div', { class: 'yt-row' }, input, h('button', { class: 'yt-go', title: T.shelf.ytHint, onclick: go }, T.shelf.yt)),
    h('button', { class: 'wide browse-btn', onclick: onBrowse }, T.shelf.browse),
    rows.length > 0 ? h('div', { class: 'rows' }, rows) : h('div', { class: 'quiet' }, T.shelf.empty),
  ]
}
