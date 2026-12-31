import {
	IOllamaStreamEvent,
	IOllamaStreamMeta,
	OLLAMA_STREAM_META_EVENT,
	OLLAMA_STREAM_PATH,
} from '../../shared/protocol';

/** 串流連線回調 (Stream Handlers)：前端以回調接收連線生命週期與事件 */
export interface IOllamaStreamHandlers
{
	/** 收到串流事件 (Event) */
	onEvent: (event: IOllamaStreamEvent) => void;
	/** 收到來源中繼資訊 (Meta)：伺服器於補發歷史事件前送出 */
	onMeta?: (meta: IOllamaStreamMeta) => void;
	/** 連線建立 (Open) */
	onOpen: () => void;
	/** 連線中斷 (Error)：EventSource 斷線後會自動重連，此回調僅用於狀態提示 */
	onError: () => void;
}

/**
 * 連線 SSE 串流 (Connect Stream)
 *
 * @param handlers - 串流回調 (Stream Handlers)
 * @returns 中斷連線的清理函式 (Disconnect)
 */
export function connectOllamaStream(handlers: IOllamaStreamHandlers): () => void
{
	const source = new EventSource(OLLAMA_STREAM_PATH);

	source.onmessage = (message) =>
	{
		handlers.onEvent(JSON.parse(message.data) as IOllamaStreamEvent);
	};
	source.addEventListener(OLLAMA_STREAM_META_EVENT, (message) =>
	{
		handlers.onMeta?.(JSON.parse((message as MessageEvent<string>).data) as IOllamaStreamMeta);
	});
	source.onopen = handlers.onOpen;
	source.onerror = handlers.onError;

	return () => source.close();
}
