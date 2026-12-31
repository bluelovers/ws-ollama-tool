import { IOllamaLogRow } from 'ollama-log-parser/lib/log/log-row';

/** SSE 端點路徑 (Endpoint Path)：前端 EventSource 與 Node 服務共用的位址 */
export const OLLAMA_STREAM_PATH = '/api/stream';

/** SSE 來源中繼事件名稱 (Meta Event)：連線建立時送出目前追蹤的日誌檔資訊 */
export const OLLAMA_STREAM_META_EVENT = 'meta';

/** 串流中繼資訊 (Stream Meta)：目前追蹤的目標日誌檔資訊 */
export interface IOllamaStreamMeta
{
	/** 目標日誌檔路徑 (Log File Path) */
	logFile: string;
}

/** 串流事件 (Stream Event)：伺服器逐列推送的日誌與其接收時間 */
export interface IOllamaStreamEvent
{
	/** 伺服器接收時間 (Received At)，epoch 毫秒 */
	at: number;
	/** 日誌列 (Log Row)，結構與 stream-server-log-tail-file.ts 的 NDJSON 輸出一致 */
	row: IOllamaLogRow;
}
