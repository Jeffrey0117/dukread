# vendored: whisper-kit

這是 `Jeffrey0117/whisper-kit`(本機 `Desktop\code\whisper-kit`)的複製,版本 0.4.0。

跟 dukReel 一樣用 vendor 的方式帶著走(離線、不用私有 repo 授權、PDF/封裝時路徑固定)。

**不要直接改這裡的檔案。** 要改語音辨識行為,改上游 `whisper-kit`,再把 `index.js` / `whisper_kit.py` / `requirements.txt` 複製回這個資料夾。

介面:`createWhisper({ python, model }).transcribe(file, { onProgress })` → `{ language, duration, segments:[{start,end,text}] }`。
