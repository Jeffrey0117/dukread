# DukRead × reelscript — 桌面英文學習客戶端 設計

2026-12-03。Jeff 核准方向(多輪討論後定案)。

## 意圖與 why

需求本質只有一個:**理解英文**。來源有兩種——本機 **PDF**(文件)和 reelscript 把 **YouTube** 變成的**一整包教材**(影片)。
這兩種需求相同,就該在同一個地方讀。DukRead 當**桌面 Electron 客戶端**:把兩種來源收在一個離線的地方,
共用同一套學習工具(點字查、畫線、筆記、生詞、中英對照)。reelscript 是後端內容工廠,DukRead 是它本來就缺的那張本地桌面臉。

重點修正:reelscript 吃一支影片吐的不是一份逐字稿,是**一整包**——逐句雙語課、學習卡片、重點單字、賞析(主題/重點/金句)、
整篇文章、帶時間軸的音檔。先前把它壓成一份 PDF 等於把這包扔掉大半。DukRead 要能**玩這一整包**,不是只讀一份文字。

## 目標

- 一個書櫃,同時放:**本機 PDF** + reelscript 的**教材包**。
- PDF → 現有 pdf.js 原版閱讀器(不動)。
- 教材包 → 原生「教材」閱讀頁,多玩法分頁:**讀**(雙語課 / 文章)、**聽**(音檔 + 跟讀)、**卡片**、**單字**、**金句**。
- 共用學習層:點字查(離線詞典)、畫線、筆記、生詞——不管來源,學習記錄是**同一份**。
- 離線:教材包下載到本機(文字一定存;音檔可選)。

## 非目標 / anti-goals

- v1 不做「登入 + 處理你自己的新 YouTube」——那要 reelscript 帳號 + 吃額度(`process_video` 是 write)。先用 reelscript 的**公開內容**。
- 不把教材壓成 PDF(會丟掉聽 / 卡片 / 單字 / 金句)。
- 不重寫 PDF 閱讀器,也不砍它(讀本機 PDF 是真實、獨立的需求)。
- DukRead 本身**零 AI、不轉檔、不下載影片**;那些都是 reelscript 的事,DukRead 只消費成果。

## 約束

- reelscript 的 `/api/public/*` 端點多半是 read、且不吃 LLM(`get_lesson` 明示 no LLM cost);`process_video` 是 write + 吃額度 → **延到 v2,要 Jeff 點頭**。
- v1 只打公開端點,不需要登入。
- reelscript 對外 base URL 與各端點實際 JSON 形狀 → 實作時打一次公開端點錄成 fixture。
- 桌面客戶端維持現有 Electron 設定(contextIsolation、sandbox preload)。

## approaches(考慮過的)

1. **把教材硬塞成 PDF**(今天做的匯入)— 否決:丟掉聽 / 卡片 / 單字 / 金句,退化成純文字,還不如看網頁。
2. **DukRead 轉成純 reelscript 客戶端,砍掉 PDF** — 否決:浪費已上線的閱讀器;「理解英文」兩種來源需求相同,PDF 該留。
3. **混合:一個書櫃、兩種來源、兩種閱讀畫面、一套學習層(採用)** — 唯一同時滿足「玩整包教材」「留住 PDF」「共用學習記錄」的做法。

採用 #3。

## 設計

### 書櫃(擴充現有 shelf)

- 項目分兩類:**書**(本機 PDF,現狀)、**教材包**(reelscript video)。頂部可切「全部 / 書 / 教材」。
- 逛 reelscript 公開內容加進書櫃:`list_packs` / `get_pack`(材料包)、`list_videos`、`search`、`daily_snippet`。
- 教材包項目顯示縮圖、標題、來源頻道、時長。

### 教材包閱讀頁(新,原生)

打開一包 = 一組分頁,對到 reelscript 的能力:

| 分頁 | 資料來源 | 玩法 |
|---|---|---|
| 讀 | `get_lesson`(逐句 EN/ZH + 時間 + 單字)或 `get_article` | 逐句英中可切、點字查、畫線、筆記 |
| 聽 | `get_audio`(MP3 + 雙語時間軸) | 逐句播、跟讀、單句循環 |
| 卡片 | `get_learning_cards` | 一句一張,翻面看中文 / 單字 |
| 單字 | `analyze_vocabulary` / `list_vocabulary` | 這支的片語 / 慣用語 / 搭配 → 收生詞 |
| 金句 | `appreciate_video`(主題 / 重點 / golden quotes en+zh) | 讀、收藏 |

### PDF 閱讀頁

- 現有 pdf.js 閱讀器完全不動。

### 共用學習層

- **生詞本**:PDF 標的字 + 教材包收的字 = 同一本(現有 vocab 擴充來源欄位)。離線詞典可用 `dict_lookup` 線上補。
- **筆記 / 畫線**:各自綁來源項目,但列在同一個右欄(沿用現有 notes)。
- (v3)生詞 / deck 雙向同步 reelscript(`list_decks` / `get_deck`)。

### reelscript 客戶端模組

- `src/main/reelscript/`:API client(base URL 設定、公開端點、把回傳正規化成 DukRead 的資料結構)。
- 離線快取:下載過的教材包存 `%APPDATA%\DukRead\reelscript\<video_id>\`(`lesson.json`、`cards.json`、`vocab.json`、`quotes.json`、`audio.mp3`)。書櫃離線也看得到、讀得到。

## 分期

- **v1(先做,無登入、無額度)**:逛 + 讀 reelscript 公開教材包(讀 / 聽 / 卡片 / 單字 / 金句)+ 本機 PDF,同一書櫃與學習層,離線快取。做完出 **v0.2.0**,官網加一段介紹。
- **v2(要 Jeff 點頭,會吃額度)**:登入 reelscript(LetMeUse)+ 貼 YouTube → `process_video` 生你自己的教材包。登入後也能看自己的私有內容。
- **v3**:生詞 / 筆記雙向同步 reelscript 的 deck。

今天做的本機 YouTube→字幕匯入:當 v2 的**離線退路**(reelscript 連不上時,本機 yt-dlp/whisper 仍能生一份陽春逐字稿)。先留著不出公開版。

## 測試

- reelscript API client 正規化:用錄下來的真實回應當 fixture,不打線上。
- 教材包閱讀頁各分頁的純邏輯(資料 → 畫面結構)。
- 既有 ~39 支測試全綠不變。

## 留給實作

- reelscript 公開 API 的對外 base URL;各端點實際 JSON 形狀(實作時打一次公開端點錄 fixture)。
- 音檔離線大小策略(要不要預設不抓音檔、點了聽才抓)。
- 定位:DukRead 是否對外當「reelscript 的官方桌面版」(給 reelscript 使用者),還是先你自己用——影響官網文案與是否要簽章,不影響 v1 程式。
