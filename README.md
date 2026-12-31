# 薪原客運官網（訪客版）

- `config.js`：Apps Script 的 `/exec` 網址，唯一需要修改的檔案
- `index.html`：網頁內容（搜尋引擎會直接讀到的文字在這裡）
- `app.js`、`style.css`：程式與樣式

公告、路線、行事曆、車輛、人事列表都從 Apps Script 讀取，主管照舊在員工系統編輯即可。
員工與主管功能不在這個網站，按「員工專區」會連到 Apps Script。
