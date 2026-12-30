/// <reference types="node" />
import { createServer } from 'node:http';
import type { ServerResponse } from 'node:http';
import { IOllamaStreamEvent, OLLAMA_STREAM_PATH } from '../shared/protocol';
import { streamOllamaLog } from './log-source';

/** 連線埠 (Port)：SSE 服務監聽埠，可由環境變數 PORT 覆寫 */
const __PORT = Number(process.env.PORT ?? 8787);

/** 目標日誌 (Target Log)：Ollama 伺服器持續寫入的日誌路徑，可由環境變數 OLLAMA_SERVER_LOG 覆寫 */
const __LOG_FILE = process.env.OLLAMA_SERVER_LOG ?? 'C:/Users/User/AppData/Local/Ollama/server.log';

/** 重播上限 (Replay Limit)：新連線補發的歷史事件筆數，讓圖表不至於從空白開始 */
const __REPLAY_LIMIT = 500;

/** 心跳間隔 (Heartbeat Interval)：維持閑置連線存活，避免被中介層切斷 */
const __HEARTBEAT_INTERVAL_MS = 15_000;

/** 目前連線的 SSE 用戶端 (SSE Clients) */
const clients = new Set<ServerResponse>();

/** 事件重播緩衝 (Replay Buffer)：保留最近事件供新連線補發 */
const replayBuffer: IOllamaStreamEvent[] = [];

/**
 * 廣播事件 (Broadcast)：寫入重播緩衝後推送給所有已連線用戶端
 *
 * @param event - 串流事件 (Stream Event)
 */
function broadcast(event: IOllamaStreamEvent): void
{
	replayBuffer.push(event);
	if (replayBuffer.length > __REPLAY_LIMIT)
	{
		replayBuffer.shift();
	}

	const payload = `data: ${JSON.stringify(event)}\n\n`;
	for (const res of clients)
	{
		res.write(payload);
	}
}

const server = createServer((req, res) =>
{
	/** 僅服務串流端點，其餘請求由 Vite dev server 處理 */
	if (req.url?.split('?')[0] !== OLLAMA_STREAM_PATH)
	{
		res.writeHead(404).end();
		return;
	}

	res.writeHead(200, {
		'Content-Type': 'text/event-stream',
		'Cache-Control': 'no-cache',
		Connection: 'keep-alive',
	});

	/** retry 指定 EventSource 斷線後的自動重連延遲 */
	res.write(`retry: 3000\n\n`);

	/** 先補發歷史事件再掛入廣播清單，避免同一事件重複送達 */
	for (const event of replayBuffer)
	{
		res.write(`data: ${JSON.stringify(event)}\n\n`);
	}
	clients.add(res);

	req.on('close', () =>
	{
		clients.delete(res);
	});
});

/** 心跳 (Heartbeat)：SSE 註解行不會觸發前端 message 事件，僅用於保活 */
setInterval(() =>
{
	for (const res of clients)
	{
		res.write(`: heartbeat\n\n`);
	}
}, __HEARTBEAT_INTERVAL_MS).unref();

async function main(): Promise<void>
{
	server.listen(__PORT, () =>
	{
		console.error(`sse: http://127.0.0.1:${__PORT}${OLLAMA_STREAM_PATH}`);
	});

	/** 日誌串流逐列轉為事件廣播；中止迭代（如程序結束）時由產生器釋放檔案資源 */
	for await (const row of streamOllamaLog(__LOG_FILE))
	{
		broadcast({ at: Date.now(), row });
	}
}

void main();
