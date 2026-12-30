import { IOllamaLogRow } from 'ollama-log-parser/lib/log-row';

/** SSE 端點路徑 (Endpoint Path)：前端 EventSource 與 Node 服務共用的位址 */
export const OLLAMA_STREAM_PATH = '/api/stream';

/** 串流事件 (Stream Event)：伺服器逐列推送的日誌與其接收時間 */
export interface IOllamaStreamEvent
{
	/** 伺服器接收時間 (Received At)，epoch 毫秒 */
	at: number;
	/** 日誌列 (Log Row)，結構與 stream-server-log-tail-file.ts 的 NDJSON 輸出一致 */
	row: IOllamaLogRow;
}
