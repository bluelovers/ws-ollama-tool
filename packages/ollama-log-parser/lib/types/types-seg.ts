/**
 * Ollama 日誌語意化型別 (Semantic Types)
 *
 * 以 ISeg 為前綴的原始型別 (Primitive) 別名，為具格式或單位的欄位保留語意錨點；
 * 別名編譯後即原始型別，指派時與 string / number 完全相容
 */

/** RFC3339 時間戳 (Timestamp)，如 2026-12-26T08:31:53.398+08:00 */
export type ISegTimestampRFC3339 = string;

/** 來源位置 (Source Location)，格式為 檔案:行號，如 routes.go:2533 */
export type ISegSourceLocation = string;

/** 斜線日期 (Slash Date)，格式為 YYYY/MM/DD，如 2026/12/23 */
export type ISegDateSlash = string;

/** 當日時間 (Time of Day)，格式為 HH:MM:SS，如 22:39:52 */
export type ISegTimeOfDay = string;

/** HTTP 狀態碼 (Status Code)，如 200、404 */
export type ISegHttpStatusCode = number;

/** 回應延遲 (Latency)，時間量字串，如 48.38ms、1m10s */
export type ISegLatency = string;

/** 用戶端位址 (Client Address)，格式為 位址:埠號，如 127.0.0.1:52341 */
export type ISegClientAddress = string;

/** 建置雜湊 (Commit Hash)，十六進位字串，如 868803eb5 */
export type ISegCommitHash = string;

/** 網址 (Url)，如 http://localhost:61070 */
export type ISegUrl = string;

/** token 數 (Token Count)，單位為 token */
export type ISegTokenCount = number;

/** 進度比 (Progress Ratio)，範圍 0 至 1 */
export type ISegProgressRatio = number;

/** 秒數 (Seconds)，單位為秒 */
export type ISegSeconds = number;

/** token 處理速率 (Tokens per Second)，單位為 token/秒 */
export type ISegTokensPerSecond = number;

/** 記憶體容量 (Memory)，單位為 MiB */
export type ISegMemoryMiB = number;

/** 格數 (Cell Count)，單位為 cells */
export type ISegCellCount = number;

/** 執行緒數 (Thread Count)，單位為執行緒 */
export type ISegThreadCount = number;
