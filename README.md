# GAME-003 緊急醫療站設置（舊編號 48）

## 遊戲：急救站佈局挑戰
- 主程式：`game/index.html`（單一檔案，HTML＋CSS＋JS 全部寫在裡面，用瀏覽器直接打開就能玩）
- 根目錄 `index.html` 只是轉址到 `game/`
- 公開網址（GitHub Pages）：https://u101001702.github.io/medical-station-game/game/
- 玩法：選地圖 → 擺必要功能區 → 選配（BORP、X 光室、發電機、帳篷、封鎖線、放射師）→ 軟體配置（治療車、監視器等器材）→ 加派人力 → 開始模擬 4 小時，看結算與回饋
- 存檔在瀏覽器 localStorage（`mrs-layout-v2`、`mrs-tut-v1`），**不要改這兩個名稱**，改了玩家的配置會消失

## 文件
- `docs/spec_v1.md`：早期規格（v1）＋歷次修改紀錄；細節以程式為準
- `docs/borp_requirements.md`：第三類急救站（BORP）需求
- `review/rules_review.html`：規則審核頁（artifact，回饋存在 db `reviews`）


## 素材
- `sources/*.pdf`：原始 PDF（衛福部急救站設置參考指引第二版、民防醫護教材 1 急救站設置、3 大傷應變）
- `sources/md/*.md`：轉好的 Markdown，**之後一律先讀這裡**，要看原圖才回去開 PDF
  - 每頁以 `## p.N` 標示（N = PDF 頁碼；指引的 PDF 頁碼 = 原文頁碼 + 1）
  - 表格以「｜」分欄（合併儲存格已去重）
  - 配置圖、流程圖等以【圖】補述

## 轉檔工具（tools/）
- `pdf2md.py`：純文字層抽取（投影片用）
- `guide2md.py` + `tables.py`：指引用，文字＋表格辨識
- 執行：`python3 -I tools/guide2md.py sources/<pdf> sources/md/<md> tools`
- 注意：重跑會覆蓋 md，手動補的【圖】說明會消失
