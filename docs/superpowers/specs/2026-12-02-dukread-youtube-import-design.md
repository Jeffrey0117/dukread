# DukRead「從 YouTube 匯入」設計

2026-12-02。Jeff 核准(「快幹」+ 選「併進既有 dukRead」)。

## 意圖與 why

DukRead 現在讀**硬碟上的 PDF**(查字、畫線、筆記、中英對照)。Jeff 想要「貼一支 YouTube → 變成一份可讀的 PDF 來讀」。
這剛好是 DukRead 的上游:把 YouTube 的字幕(沒有就語音辨識)做成一份有文字層的 PDF,進書櫃後就是一本普通的書,
既有的查字/畫線/中英對照全部自動適用。所以做成 DukRead 的一個**匯入入口**,不是另開 app。

## 目標

- 書櫃面板貼 YouTube 網址 → 自動抓字幕(有字幕一秒就好、不下載影片)→ 排成段落 → 產 PDF → 進書櫃 → 自動開。
- 沒字幕的影片 → 下載音訊 → 本機 whisper 聽寫 → 一樣出 PDF。
- 產出的 PDF 有文字層(printToPDF),所以點字/選字/翻譯照常能用。

## 非目標

- 不做翻譯/中英對照的「匯入時先翻」——DukRead 本來就有逐頁中文對照,匯進去直接用。
- 不改既有閱讀器的任何行為。
- 不內建 AI。字幕/辨識都是本機工具。

## 約束 / 已知限制

- 抓字幕要 **yt-dlp**(新版);沒字幕要辨識還要 **Python + faster-whisper**。這台機器有;打包給一般使用者時這兩個沒附,
  匯入會回明確錯誤(no_ytdlp / no_whisper),不會崩。之後要給一般人用再考慮隨附 yt-dlp。
- Electron 主行程的 `process.execPath` 是 electron.exe,不是 node → yt-dlp 的 `--js-runtimes` 從 PATH 找真 node(見 tools.ytArgs)。
- 這個 repo 是 ESM;whisper-kit 是 CommonJS → 用 `createRequire` 載入 vendor 那份。

## 設計

### 一條線(主行程)

`src/main/youtube/`:
```
tools.js       找 yt-dlp/ffmpeg/node、跑指令(搬自 dukReel)
captions.js    yt-dlp 抓字幕 + json3 轉句(搬自 dukReel youtube.js);錯誤丟 AppError
audio.js       沒字幕時只下載音訊
readable.js    ★新★ 字幕句 → 好讀段落(純函式,test/ 有測)
reader.js      段落 → 可列印 HTML
transcript.js  串:有字幕抓字幕,沒有才下載音訊跑 whisper(createRequire 載 vendor whisper-kit)
importer.js    總指揮:transcript → paragraphs → HTML → printToPDF(隱藏視窗)→ 存 PDF → library.add
vendor/whisper-kit/  whisper-kit 0.4.0 的複製(改上游再同步)
```

### 接線

- `main.js`:`createLibrary` 提出來共用,建 `createImporter({ library, dataDir, send })`,`send` 把進度送到視窗 `dukread:youtube-progress`。
- `ipc.js`:加 handler `youtube:import`(回 { ok, data: book } 或 { ok:false, code })。
- `preload.cjs`:暴露 `importYoutube(url, opts)` 與 `onYoutubeProgress`。
- `bridge.js`:`importYoutube` 進 ASKS;`onYoutubeProgress` 直通。
- `panels/shelf.js`:「開書」下面加一列「貼網址 + 匯入」。
- `app.js`:`importYoutube()` → 進度上 toast → 完成 refreshBooks + openBook;錯誤走既有 toast。
- `text.js`:shelf.yt* 文案 + 匯入相關錯誤碼。

### 產出的 PDF 放哪

`%APPDATA%\DukRead\youtube\<影片標題>.pdf`。書櫃只記路徑(跟拖進來的 PDF 一樣),不另外複製。

## 測試

- `test/readable.test.js`:字幕句 → 段落的斷段邏輯(短 cue 合併、長停頓斷、句尾斷、空輸入)。純邏輯。
- 手動實測:貼有字幕的 YT → 進書櫃、能點字查/畫線;沒字幕的走 whisper。

## 留給之後

- 打包時隨附 yt-dlp,讓一般使用者也能用匯入。
- 匯入時可選「要不要時間戳」。
- 本機影片/音檔也能匯入(whisper 本來就吃檔案)。
