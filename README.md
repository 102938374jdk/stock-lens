# 股票看板

在自己電腦上執行的台股＋美股看板，介面是繁體中文，寫給新手看。

## 使用

1. 安裝 [Node.js](https://nodejs.org/) 22 以上（沒有其他套件要裝）
2. Windows 雙擊 `啟動.bat`；其他系統執行 `node server.mjs`
3. 開啟 http://localhost:4321

在自己電腦執行時，「看圖」和「AI 總評」需要電腦上已安裝並登入 [Claude Code](https://claude.com/claude-code)，會使用你自己的額度；其他功能不需要。

## 放上網（Render 免費主機）

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/102938374jdk/stock-lens)

目前的公開網站：https://stock-lens-fvlb.onrender.com

在公開網站上，「看圖」和「AI 總評」由每位訪客連接自己的 AI（Gemini、Claude 或 ChatGPT 的 API 金鑰）。金鑰只存在訪客的瀏覽器，直接送到 AI 公司，不經過網站伺服器。沒有金鑰也能把整理好的資料複製到平常用的 AI。免費主機閒置後會休眠，下次開啟要等一下。

## 功能

- **大盤**：台美股指數、產業熱力圖、排行榜、恐慌指數、三大法人動向
- **選股**：找成長、找配息、找便宜、自訂條件
- **個股**：K 線與指標、走勢評分、財報體質、籌碼與新聞、回測、部位計算、AI 總評
- **比較**：最多 4 檔同圖比較
- **我的**：持股損益、到價提醒（只存在瀏覽器）
- **看圖**：判讀截圖，並和真實股價核對
- **名詞**：常見術語的白話解釋

## 檔案

- `server.mjs`：抓資料、快取、呼叫 Claude Code，只接受本機連線
- `public/analysis.mjs`：指標、評分、回測
- `public/` 其他檔案：介面

## 注意

資料來自證交所、櫃買中心、Nasdaq、Yahoo Finance、鉅亨網、StockAnalysis、Google 新聞，可能延遲，使用時請遵守各來源的條款。分數只整理過去的價量，不能預測未來，也不是投資建議。
