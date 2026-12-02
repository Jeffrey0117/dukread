// Browsing reelscript's public videos. Pick one and it opens as a lesson. This fills the reading area,
// not the narrow shelf, so the covers have room to breathe.
import { h } from '../dom.js'
import { T } from '../text.js'

function card(video, onOpen) {
  return h('div', { class: 'vcard', title: video.title, onclick: () => onOpen(video.id) },
    video.thumbnail
      ? h('img', { class: 'vthumb', src: video.thumbnail, loading: 'lazy', referrerpolicy: 'no-referrer' })
      : h('div', { class: 'vthumb vthumb-blank' }),
    h('div', { class: 'vmeta' },
      h('div', { class: 'vtitle' }, video.title),
      video.channel ? h('div', { class: 'vchannel' }, video.channel) : null,
    ),
  )
}

/** `view` = { status: 'loading'|'ready'|'error', videos, message }. */
export function browseView({ view, onOpen, onBack }) {
  const head = h('div', { class: 'browse-head' },
    h('button', { class: 'browse-back', onclick: onBack }, T.browse.back),
    h('span', { class: 'browse-title' }, T.browse.title),
  )
  let body
  if (view.status === 'loading') body = h('div', { class: 'quiet' }, T.browse.loading)
  else if (view.status === 'error') body = h('div', { class: 'quiet' }, view.message || T.browse.error)
  else if (view.videos.length === 0) body = h('div', { class: 'quiet' }, T.browse.empty)
  else body = h('div', { class: 'browse-grid' }, view.videos.map((video) => card(video, onOpen)))
  return h('div', { class: 'browse' }, head, body)
}
