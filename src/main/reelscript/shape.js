// reelscript 公開 API 的回傳 → DukRead 用的乾淨資料。純函式,好測(test/ 用真實 fixture)。

export function normalizeVideo(v = {}) {
  return {
    id: String(v.id || ''),
    title: v.title || '(無標題)',
    source: v.source || '',
    channel: v.channel || '',
    category: v.category || null,
    thumbnail: v.thumbnail || null,
    hasTranscript: !!v.hasTranscript,
    createdAt: v.createdAt || null,
  }
}

export function normalizeVideoList(d = {}) {
  return {
    total: +d.total || 0,
    offset: +d.offset || 0,
    limit: +d.limit || 0,
    videos: (Array.isArray(d.videos) ? d.videos : []).map(normalizeVideo).filter((v) => v.id),
  }
}

export function normalizeLesson(d = {}) {
  const segments = (Array.isArray(d.segments) ? d.segments : [])
    .map((s) => ({
      start: +s.start || 0,
      end: +s.end || 0,
      en: String(s.en || '').trim(),
      zh: String(s.zh || '').trim(),
      vocabulary: (Array.isArray(s.vocabulary) ? s.vocabulary : [])
        .map((w) => ({ word: String(w.word || '').trim(), translation: String(w.translation || '').trim() }))
        .filter((w) => w.word),
    }))
    .filter((s) => s.en || s.zh)

  return {
    id: String(d.id || ''),
    title: d.title || '(無標題)',
    source: d.source || '',
    channel: d.channel || '',
    thumbnail: d.thumbnail || null,
    theme: d.theme || '',
    keyPoints: (Array.isArray(d.keyPoints) ? d.keyPoints : []).filter(Boolean),
    goldenQuotes: (Array.isArray(d.goldenQuotes) ? d.goldenQuotes : [])
      .map((q) => ({ en: String(q.en || '').trim(), zh: String(q.zh || '').trim() }))
      .filter((q) => q.en || q.zh),
    segments,
    vocabulary: dedupeVocab(segments),
  }
}

// 把各句的重點單字去重,給「單字」分頁用。
function dedupeVocab(segments) {
  const seen = new Map()
  for (const s of segments) for (const w of s.vocabulary) if (w.word && !seen.has(w.word)) seen.set(w.word, w)
  return [...seen.values()]
}
