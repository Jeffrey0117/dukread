// Holds what the window knows (which book, which page, the marks, the words) and wires the parts
// together. Each part draws itself from what it is handed; nothing else keeps state of its own.
import { api } from './bridge.js'
import { h, icon, setChildren } from './dom.js'
import { flash, paintAll, paintPage } from './mark-layer.js'
import { notesPanel } from './panels/notes.js'
import { outlinePanel } from './panels/outline.js'
import { shelfPanel } from './panels/shelf.js'
import { vocabPanel } from './panels/vocab.js'
import { zhPanel } from './panels/zh.js'
import { createPopup } from './popup.js'
import { attachReading } from './reading.js'
import { browseView } from './lesson/browse-view.js'
import { lessonView } from './lesson/lesson-view.js'
import { makeWordLookup } from './word-lookup.js'
import { errorText, fill, T } from './text.js'
import { createViewer, FIT } from './viewer.js'
import { createZhFollower } from './zh-follow.js'

const $ = (id) => document.getElementById(id)
const el = { main: $('main'), title: $('book-title'), pageBox: $('page-box'), pageInput: $('page-input'), pageTotal: $('page-total'), zoomBox: $('zoom-box'), zoomLevel: $('zoom-level'), leftTabs: $('left-tabs'), leftBody: $('left-body'), rightTabs: $('right-tabs'), rightBody: $('right-body'), scroll: $('pages-scroll'), pages: $('pages'), lessonStage: $('lesson-stage'), empty: $('empty'), toast: $('toast') }

const DEFAULT_LAYOUT = { left: true, right: true, leftTab: 'shelf', rightTab: 'notes', scale: FIT }
// `view` says what the stage shows: 'pdf' (a book or the empty desk), 'lesson', or 'browse'.
let state = { view: 'pdf', books: [], book: null, lessons: [], lesson: null, lessonTab: 'read', browse: null, pages: 0, page: 1, marks: [], words: [], outline: [], layout: { ...DEFAULT_LAYOUT, ...api.layout }, scale: 1, fits: true, zh: { status: 'idle', page: 1, paragraphs: [], message: '' } }
const set = (patch) => { state = { ...state, ...patch } }

function later(fn, ms) {
  let timer = null
  return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), ms) }
}

let toastTimer = null
function toast(message) {
  el.toast.textContent = message
  el.toast.hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { el.toast.hidden = true }, 4000)
}
const complain = (err) => toast(errorText(err))

// ---- drawing ---------------------------------------------------------------------------------

function drawBar() {
  const source = state.book ?? state.lesson
  el.title.textContent = source?.title ?? T.appName
  document.title = source ? `${source.title} — ${T.appName}` : T.appName
  // Page number and zoom only mean something for a PDF.
  const pdf = state.view === 'pdf' && state.book !== null
  el.pageBox.hidden = !pdf
  el.zoomBox.hidden = !pdf
  if (pdf) {
    if (document.activeElement !== el.pageInput) el.pageInput.value = String(state.page)
    el.pageTotal.textContent = fill(T.bar.pageOf, { pages: state.pages })
    el.zoomLevel.textContent = `${Math.round(state.scale * 100)}%`
  }
  el.main.classList.toggle('no-left', !state.layout.left)
  el.main.classList.toggle('no-right', !state.layout.right)
}

function drawStage() {
  const reading = state.view === 'lesson' || state.view === 'browse'
  el.lessonStage.hidden = !reading
  el.scroll.hidden = reading
  el.empty.hidden = reading || state.book !== null
  if (!reading) { setChildren(el.lessonStage); return }
  const body = state.view === 'browse'
    ? browseView({ view: state.browse, onOpen: openLesson, onBack: backToReading })
    : lessonView({ lesson: state.lesson, tab: state.lessonTab, onTab: setLessonTab, onWord: lessonWord })
  setChildren(el.lessonStage, body)
}

function tabs(names, labels, current, onPick) {
  return names.map((name) => h('button', { class: name === current ? 'tab on' : 'tab', onclick: () => onPick(name) }, labels[name]))
}

function drawLeft() {
  setChildren(el.leftTabs, tabs(['shelf', 'outline'], T.left, state.layout.leftTab, (name) => setLayout({ leftTab: name })))
  const body = state.layout.leftTab === 'outline'
    ? outlinePanel({ hasBook: state.book !== null, outline: state.outline, onGo: (dest) => viewer.goToDest(dest) })
    : shelfPanel({ books: state.books, lessons: state.lessons, currentId: state.book?.id ?? state.lesson?.id, onOpen: (book) => openBook(book), onRemove: removeBook, onPick: pickBooks, onImport: importYoutube, onBrowse: browseLessons, onOpenLesson: openLesson, onRemoveLesson: removeLesson })
  setChildren(el.leftBody, body)
}

function drawRight() {
  setChildren(el.rightTabs, tabs(['notes', 'vocab', 'zh'], T.right, state.layout.rightTab, (name) => setLayout({ rightTab: name })))
  const hasBook = state.book !== null
  const tab = state.layout.rightTab
  const body = tab === 'vocab'
    ? vocabPanel({ words: state.words, onGo: goToWord, onRemove: (entry) => unstar(entry.word) })
    : tab === 'zh'
      ? zhPanel({ hasBook, view: state.zh, onRetry: () => zh.now() })
      : notesPanel({ hasBook, marks: state.marks, onGo: goToMark, onNote: saveNote, onRemove: removeMark })
  setChildren(el.rightBody, body)
}

const drawAll = () => { drawBar(); drawLeft(); drawRight(); drawStage() }

// ---- layout ----------------------------------------------------------------------------------

const saveLayout = later(() => api.setLayout(state.layout).catch(() => {}), 400)
function setLayout(patch) {
  set({ layout: { ...state.layout, ...patch } })
  saveLayout()
  drawAll()
  zh.follow()
}

// ---- the pages -------------------------------------------------------------------------------

const saveProgress = later(() => {
  if (!state.book) return
  api.saveProgress(state.book.id, { lastPage: state.page, pages: state.pages }).catch(() => {})
}, 800)

const viewer = createViewer({
  container: el.scroll,
  pagesEl: el.pages,
  onPage: (page) => {
    if (!state.book || page === state.page) return
    set({ page, books: state.books.map((book) => (book.id === state.book.id ? { ...book, lastPage: page } : book)) })
    drawBar()
    if (state.layout.leftTab === 'shelf') drawLeft()
    saveProgress()
    zh.follow()
  },
  onScale: (scale, fits) => {
    set({ scale, fits, layout: { ...state.layout, scale: fits ? FIT : Math.round(scale * 100) / 100 } })
    saveLayout()
    drawBar()
  },
  onDrawn: (page, div) => paintPage(div, state.marks.filter((mark) => mark.page === page)),
})
const popup = createPopup({ root: $('popup'), scroller: el.scroll })
const lookInto = makeWordLookup(popup)
const zh = createZhFollower({
  viewer,
  wanted: () => (state.book && state.layout.right && state.layout.rightTab === 'zh' ? { bookId: state.book.id, page: state.page } : null),
  show: (view) => { set({ zh: view }); if (state.layout.rightTab === 'zh') drawRight() },
})

async function openBook(book, page) {
  popup.hide()
  try {
    const [bytes, marks] = await Promise.all([api.bookBytes(book.id), api.listMarks(book.id)])
    set({ view: 'pdf', lesson: null, browse: null, book, marks, page: page ?? book.lastPage, pages: 0, outline: [], zh: { status: 'idle', page: page ?? book.lastPage, paragraphs: [], message: '' } })
    const pages = await viewer.open(bytes, { page: state.page, scale: state.layout.scale })
    set({ pages, outline: await viewer.outline(), books: state.books.map((other) => (other.id === book.id ? { ...other, pages } : other)) })
    saveProgress()
  } catch (err) {
    await viewer.close()
    set({ book: null, marks: [], outline: [], pages: 0 })
    complain(err.code ? err : { code: 'open_failed' })
  }
  drawAll()
  zh.follow()
}

async function refreshBooks() {
  set({ books: await api.listBooks() })
}

/** Paths from a drop, the file picker, or the command line: all go on the shelf; the last one is opened. */
async function takeFiles(add) {
  try {
    const added = await add()
    if (added.length === 0) return
    await refreshBooks()
    await openBook(added[added.length - 1])
  } catch (err) {
    complain(err)
  }
}
const pickBooks = () => takeFiles(() => api.pickBooks())
const addPaths = (paths) => takeFiles(async () => {
  const books = []
  for (const path of paths) books.push(await api.addBook(path))
  return books
})

// ---- import from YouTube ---------------------------------------------------------------------

function ytProgressText(ev) {
  if (ev.stage === 'done') return null
  const base = T.shelf.ytStage[ev.stage] ?? T.shelf.ytStart
  const pct = typeof ev.percent === 'number' ? ` ${Math.round(ev.percent)}%` : ''
  return `${base}${pct}`
}

let importing = false
async function importYoutube(url) {
  if (importing) return
  importing = true
  toast(T.shelf.ytStart)
  try {
    const book = await api.importYoutube(url, { showTimestamps: false })
    await refreshBooks()
    await openBook(book)
  } catch (err) {
    complain(err)
  } finally {
    importing = false
  }
}

async function removeBook(book) {
  await api.removeBook(book.id).catch(complain)
  if (state.book?.id === book.id) {
    await viewer.close()
    set({ book: null, marks: [], outline: [], pages: 0 })
  }
  await refreshBooks()
  drawAll()
}

// ---- reelscript lessons ----------------------------------------------------------------------

const refreshLessons = async () => set({ lessons: await api.reelscriptList() })
const setLessonTab = (tab) => { set({ lessonTab: tab }); drawStage() }

/** The dictionary popup for a word clicked inside a lesson. */
function lessonWord(word, rect, sentence) {
  lookInto({ word, rect, sentence, page: 0 }, { isStarred, toggleStar })
}

async function browseLessons() {
  popup.hide()
  await viewer.close()
  set({ view: 'browse', book: null, marks: [], outline: [], pages: 0, browse: { status: 'loading', videos: [] } })
  drawAll()
  try {
    const { videos } = await api.reelscriptBrowse({ limit: 40 })
    set({ browse: { status: 'ready', videos } })
  } catch (err) {
    set({ browse: { status: 'error', videos: [], message: errorText(err) } })
  }
  if (state.view === 'browse') drawStage()
}

async function openLesson(id) {
  popup.hide()
  try {
    const lesson = await api.reelscriptOpen(id)
    await viewer.close()
    set({ view: 'lesson', lesson, lessonTab: 'read', book: null, browse: null, marks: [], outline: [], pages: 0 })
    await refreshLessons()
  } catch (err) {
    complain(err)
  }
  drawAll()
}

function backToReading() {
  set({ view: state.lesson ? 'lesson' : 'pdf', browse: null })
  drawAll()
}

async function removeLesson(id) {
  await api.reelscriptRemove(id).catch(complain)
  if (state.lesson?.id === id) set({ view: 'pdf', lesson: null })
  await refreshLessons()
  drawAll()
}

// ---- marks and notes -------------------------------------------------------------------------

const repaint = () => paintAll(el.pages, state.marks, (page) => viewer.pageDiv(page))

async function addMark(lines) {
  const mark = await api.addMark(state.book.id, { page: lines.page, rects: lines.rects, text: lines.text })
  set({ marks: await api.listMarks(state.book.id) })
  repaint()
  drawRight()
  return mark
}

function writeNote(mark) {
  setLayout({ right: true, rightTab: 'notes' })
  const box = el.rightBody.querySelector(`textarea[data-mark="${CSS.escape(mark.id)}"]`)
  box?.scrollIntoView({ block: 'center' })
  box?.focus()
}

async function saveNote(mark, note) {
  await api.setNote(state.book.id, mark.id, note).catch(complain)
  set({ marks: state.marks.map((other) => (other.id === mark.id ? { ...other, note } : other)) })
  repaint()
}

async function removeMark(mark) {
  await api.removeMark(state.book.id, mark.id).catch(complain)
  set({ marks: state.marks.filter((other) => other.id !== mark.id) })
  repaint()
  drawRight()
}

function goToMark(mark) {
  viewer.goToSpot(mark.page, mark.rects[0].y)
  setTimeout(() => flash(el.pages, mark.id), 250)
}

// ---- words -----------------------------------------------------------------------------------

const isStarred = (word) => state.words.some((entry) => entry.word === word)
// Where a starred word came from — a PDF or a lesson. Both carry an id and a title.
const currentSource = () => state.book ?? state.lesson

async function unstar(word) {
  await api.removeWord(word).catch(complain)
  set({ words: state.words.filter((entry) => entry.word !== word) })
  if (state.layout.rightTab === 'vocab') drawRight()
}

async function toggleStar(entry, picked) {
  if (isStarred(entry.word)) return unstar(entry.word)
  const source = currentSource()
  if (!source) return
  try {
    await api.addWord({ word: entry.word, phonetic: entry.phonetic, translation: entry.translation, sentence: picked.sentence, bookId: source.id, bookTitle: source.title, page: picked.page })
    set({ words: await api.listWords() })
    if (state.layout.rightTab === 'vocab') drawRight()
  } catch (err) {
    complain(err)
  }
}

async function goToWord(entry) {
  if (state.book?.id === entry.bookId) { viewer.goTo(entry.page); return }
  if (state.lesson?.id === entry.bookId) return
  const book = state.books.find((other) => other.id === entry.bookId)
  if (book && !book.missing) { await openBook(book, entry.page); return }
  if (book) { complain({ code: 'file_missing' }); return }
  // Not a PDF on the shelf — try it as a reelscript lesson (openLesson reports its own failure).
  await openLesson(entry.bookId)
}

// ---- controls --------------------------------------------------------------------------------

function wire() {
  const button = (id, name, title, onclick) => {
    const node = $(id)
    if (name) node.append(icon(name))
    node.title = title
    node.addEventListener('click', onclick)
  }
  button('toggle-left', 'left', T.bar.toggleLeft, () => setLayout({ left: !state.layout.left }))
  button('toggle-right', 'right', T.bar.toggleRight, () => setLayout({ right: !state.layout.right }))
  button('zoom-out', 'minus', T.bar.zoomOut, () => viewer.zoomBy(1 / 1.1))
  button('zoom-in', 'plus', T.bar.zoomIn, () => viewer.zoomBy(1.1))
  button('zoom-level', null, T.bar.fit, () => viewer.fit())
  setChildren(el.empty, h('div', { class: 'empty-title' }, T.empty.title), h('div', { class: 'quiet' }, T.empty.hint), h('button', { class: 'primary', onclick: pickBooks }, T.empty.open))

  el.pageInput.addEventListener('keydown', (event) => { if (event.key === 'Enter') event.target.blur() })
  el.pageInput.addEventListener('focus', (event) => event.target.select())
  el.pageInput.addEventListener('blur', (event) => {
    const page = Number.parseInt(event.target.value, 10)
    if (Number.isInteger(page)) viewer.goTo(page)
    drawBar()
  })

  el.scroll.addEventListener('wheel', (event) => {
    if (!event.ctrlKey) return
    event.preventDefault()
    viewer.zoomBy(event.deltaY < 0 ? 1.1 : 1 / 1.1)
  }, { passive: false })

  document.addEventListener('keydown', (event) => {
    const typing = event.target.matches('input, textarea')
    if (event.ctrlKey && event.key.toLowerCase() === 'o') { event.preventDefault(); pickBooks() }
    else if (event.ctrlKey && (event.key === '=' || event.key === '+')) { event.preventDefault(); viewer.zoomBy(1.1) }
    else if (event.ctrlKey && event.key === '-') { event.preventDefault(); viewer.zoomBy(1 / 1.1) }
    else if (event.ctrlKey && event.key === '0') { event.preventDefault(); viewer.fit() }
    else if (!typing && event.key === 'ArrowRight') viewer.goTo(state.page + 1)
    else if (!typing && event.key === 'ArrowLeft') viewer.goTo(state.page - 1)
  })

  // A PDF dropped anywhere on the window is opened.
  window.addEventListener('dragover', (event) => event.preventDefault())
  window.addEventListener('drop', (event) => {
    event.preventDefault()
    const paths = [...(event.dataTransfer?.files ?? [])].map((file) => api.pathOf(file)).filter((path) => /\.pdf$/i.test(path))
    if (paths.length > 0) addPaths(paths)
  })
  api.onOpen((paths) => addPaths(paths))
  api.onYoutubeProgress((ev) => { const text = ytProgressText(ev); if (text) toast(text) })
  attachReading({ container: el.scroll, popup, actions: { isStarred, toggleStar, addMark, writeNote } })
}

async function start() {
  wire()
  drawAll()
  const [books, words, lessons] = await Promise.all([api.listBooks(), api.listWords(), api.reelscriptList().catch(() => [])])
  set({ books, words, lessons })
  drawAll()
  // A PDF the app was started with comes first; otherwise pick up where the reading stopped.
  const handed = await api.waitingFiles()
  const last = books.find((book) => !book.missing)
  if (handed.length > 0) await addPaths(handed)
  else if (last) await openBook(last)
  document.documentElement.dataset.ready = 'true'
}

start().catch(complain)
