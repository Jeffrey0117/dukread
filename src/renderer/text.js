// Every word the window shows lives here. Change wording in this file, nowhere else.

export const T = {
  appName: 'DukRead',

  bar: {
    toggleLeft: '書櫃與目錄',
    toggleRight: '筆記、生詞與中文',
    pageOf: '/ {pages}',
    zoomOut: '縮小',
    zoomIn: '放大',
    fit: '符合寬度',
  },

  empty: {
    title: '拖一本 PDF 進來',
    hint: '點字就查，選一段就能畫線、寫筆記、翻成中文。',
    open: '開書',
  },

  left: { shelf: '書櫃', outline: '目錄' },
  shelf: {
    open: '開書',
    empty: '還沒有書，也還沒逛過教材。',
    progress: '{page} / {pages}',
    missing: '找不到檔案',
    remove: '從書櫃拿掉',
    browse: '逛 reelscript 教材',
    lessons: '教材',
    books: 'PDF',
    lessonMeta: '{n} 句',
    yt: '匯入',
    ytPlaceholder: '貼 YouTube 網址，變成一本書',
    ytHint: '抓字幕（沒有才本機語音辨識），做成 PDF 放進書櫃',
    ytStart: '開始匯入…',
    ytStage: {
      info: '讀取影片資訊…',
      captions: '抓字幕…',
      audio: '下載音訊…',
      transcribe: '語音辨識…',
      pdf: '產生 PDF…',
    },
  },
  outline: { none: '這本書沒有目錄。', noBook: '還沒開書。' },

  right: { notes: '筆記', vocab: '生詞', zh: '中文' },
  notes: {
    empty: '選一段字，按「畫線」或「筆記」。',
    noBook: '還沒開書。',
    page: 'p.{page}',
    placeholder: '寫點什麼…',
    remove: '刪掉',
  },
  vocab: {
    empty: '點一個字，按星號，就會收在這裡。',
    where: '{title} · p.{page}',
    remove: '刪掉',
  },
  zh: {
    page: '第 {page} 頁',
    noBook: '還沒開書。',
    loading: '翻譯中…',
    noText: '這一頁沒有可以翻的字。',
    retry: '再試一次',
  },

  lesson: {
    tabs: { read: '讀', vocab: '單字', quotes: '金句' },
    watch: '看原片 ↗',
    empty: '這堂課沒有句子。',
    noVocab: '這堂課沒有挑出重點單字。',
    noQuotes: '這堂課沒有金句。',
  },
  browse: {
    title: 'reelscript 教材',
    back: '← 回書櫃',
    loading: '抓教材清單中…',
    empty: '目前沒有公開教材。',
    error: '抓不到教材清單，等一下再試。',
  },

  word: {
    base: '原形 {base}',
    star: '收進生詞',
    unstar: '從生詞拿掉',
    looking: '查詢中…',
    unknown: '查不到這個字。',
  },
  selection: { mark: '畫線', note: '筆記', translate: '翻成中文', translating: '翻譯中…' },

  errors: {
    file_missing: '找不到這個檔案，可能被搬走或刪掉了。',
    not_pdf: '這不是 PDF。',
    no_book: '書櫃裡沒有這本書。',
    open_failed: '這個 PDF 打不開。',
    translate_busy: '翻譯暫時被擋，等一分鐘再試。',
    translate_offline: '連不上網路，沒辦法翻譯。',
    translate_failed: '翻譯失敗，等一下再試。',
    bad_url: '這不是一個網址。',
    no_ytdlp: '找不到 yt-dlp，沒辦法抓 YouTube（要先裝新版 yt-dlp）。',
    yt_info_failed: '讀不到這支影片，確認網址對不對。',
    yt_captions_failed: '抓不到這支的字幕。',
    yt_audio_failed: '下載音訊失敗。',
    no_whisper: '這支沒有字幕，要本機語音辨識，但找不到 Python／whisper。',
    whisper_failed: '語音辨識失敗，等一下再試。',
    yt_empty: '這支影片沒有可讀的內容。',
    reelscript_not_configured: '還沒設定 reelscript 的位址。',
    reelscript_offline: '連不上 reelscript，等一下再試（已存的課離線也能讀）。',
    reelscript_http: 'reelscript 回應異常，等一下再試。',
    reelscript_bad_response: 'reelscript 的回應讀不懂，等一下再試。',
    failed: '出了點問題，再試一次。',
  },
}

/** `fill('p.{page}', { page: 3 })` → 'p.3' */
export function fill(template, values) {
  return template.replace(/\{(\w+)\}/g, (whole, name) => (name in values ? String(values[name]) : whole))
}

export const errorText = (err) => T.errors[err?.code] ?? T.errors.failed
