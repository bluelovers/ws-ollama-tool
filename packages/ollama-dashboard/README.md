# Ollama 即時儀表板 (Real-time Dashboard)

以 Solid 與 Chart.js 實作的測試儀表板：接收 Ollama 伺服器日誌串流，顯示即時資訊與效能圖表。

## 架構 (Architecture)

資料流：`server.log` → `@logdna/tail-file` → `ollamaLogLoader` → SSE (`/api/stream`) → `EventSource` → 儀表板狀態 → Chart.js

| 目錄 | 職責 |
| --- | --- |
| `server/` | Node (tsx) 程序：追蹤日誌、逐列解析後以 SSE 推送，並保留最近事件供新連線補發 (Replay) |
| `shared/` | 前後端共用的串流事件型別 (Protocol) |
| `src/` | Solid 前端：SSE 用戶端、狀態累積 (Dashboard Store)、Chart.js 圖表與 UI 元件 |

## 安裝 (Install)

本目錄為獨立子套件，依賴需自行安裝（版本可依專案調整）：

```bash
pnpm install
```

## 執行 (Run)

需開啟兩個終端機：

```bash
node --run dev:server    # SSE 服務，預設 http://127.0.0.1:8787/api/stream
node --run dev:client    # Vite dev server，預設 http://localhost:5173
```

開啟 `http://localhost:5173` 即可看到儀表板。

## 環境變數 (Environment Variables)

| 變數 | 預設值 | 說明 |
| --- | --- | --- |
| `PORT` | `8787` | SSE 服務監聽埠 |
| `OLLAMA_SERVER_LOG` | `C:/Users/User/AppData/Local/Ollama/server.log` | 目標日誌路徑 (Target Log)，亦可直接以 CLI 第一個參數傳入 |

範例（載入測試日誌）：

```bash
tsx server/index.ts "../../test/temp/server (3).log"
```

## 顯示內容

- 即時資訊：事件數、請求總數、快取命中 token、最新日誌摘要、連線狀態、最近日誌列
- 效能圖表：提問處理速率 (tokens/s)、請求延遲 (ms)、狀態碼分布

## 備註

- 若上層 `test/tsconfig.json` 的 `include` 掃入本目錄的 `.tsx` 檔，需於該檔排除本目錄，避免其以不同 `jsx` 設定進行型別檢查。
