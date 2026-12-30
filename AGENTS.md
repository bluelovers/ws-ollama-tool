# AGENTS.md

## collect-log-values.ts 職責用途

路徑：`packages/ollama-log-parser/test/scripts/collect-log-values.ts`

測試輔助腳本：掃描測試目錄下的 log 檔，依日誌格式別 (kind) 分類收集欄位值，產出去重值快取 `ollama-log-values.json` 與各 kind 樣本檔案 `test/temp/log-rows/`，供測試使用。

## test/temp/log-rows 檔案列表與意義

`packages/ollama-log-parser/test/temp/log-rows/`，各 kind 的樣本；未出現的 kind 不產出檔案：

| 檔案 | 意義 |
| :--- | :--- |
| `slog.log` / `slog.json` | slog 結構化日誌 (Structured Log) 樣本：原始列 / 分析後結果 |
| `gin.log` / `gin.json` | GIN 存取日誌 (Access Log) 樣本：原始列 / 分析後結果 |
| `llama.log` / `llama.json` | llama.cpp 伺服器輸出 (Server Output) 樣本：原始列 / 分析後結果 |
| `unsupported.log` / `unsupported.json` | 未支援格式 (Unsupported) 樣本：解析器無法識別的列 |

## ollama-log-values.json

路徑：`packages/ollama-log-parser/test/cache/ollama-log-values.json`

去重值快取 (Cache)：以 kind 為頂層分類，儲存各格式別收集到的欄位值集合，供測試斷言使用。
