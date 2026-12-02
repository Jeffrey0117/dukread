// Open the dictionary popup for one word, wherever it was clicked. The PDF reader (reading.js) has its
// own copy wired into selections; this is the standalone version the lesson reader uses.
import { api } from './bridge.js'
import { wordCard } from './word-card.js'

/**
 * Returns `show(picked, actions)`:
 *   `picked`  = { word, rect, sentence, page }
 *   `actions` = { isStarred(key), toggleStar(entry, picked) }
 */
export function makeWordLookup(popup) {
  let asked = 0
  return async function show(picked, actions) {
    const mine = (asked += 1)
    const stale = () => mine !== asked || !popup.isOpen()
    popup.show(picked.rect, wordCard({ word: picked.word, status: 'looking' }))
    let entry = await api.lookup(picked.word).catch(() => null)
    if (stale()) return
    if (!entry) {
      // Not in the dictionary (a name, a term of the trade): ask the translator instead.
      const zh = await api.translate(picked.word).catch(() => '')
      if (stale()) return
      if (zh && zh.toLowerCase() !== picked.word.toLowerCase()) entry = { word: picked.word.toLowerCase(), base: null, phonetic: '', translation: zh }
    }
    const draw = () => {
      if (stale()) return
      const key = entry ? entry.base ?? entry.word : picked.word
      popup.update(wordCard({
        word: picked.word,
        entry,
        status: entry ? 'found' : 'unknown',
        starred: actions.isStarred(key),
        onStar: async () => { await actions.toggleStar({ ...entry, word: key }, picked); draw() },
      }))
    }
    draw()
  }
}
