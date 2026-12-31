/// <reference types="node" />
import TailFile from '@logdna/tail-file';
import { IOllamaLogRow } from '../../lib/log/log-row';
import { ollamaLogLoader } from '../../lib/loader';

/** 目標日誌 (Target Log)：Ollama 伺服器持續寫入的伺服器日誌路徑 */
const __LOG_FILE = 'C:/Users/User/AppData/Local/Ollama/server.log';

async function main(): Promise<void>
{
	/**
	 * 以 tail-file 追蹤日誌：`startPos: 0` 自檔首讀取既有內容（預設自檔案結尾 (EOF) 開始，
	 * 閒置檔案將等不到列）；其內部輪詢 (Polling) 負責處理檔案重建與截斷 (Truncation)，
	 * 本身即為可讀串流 (Readable)，可直接作為載入來源
	 */
	const tailFile = new TailFile(__LOG_FILE, { encoding: 'utf8', startPos: 0 });

	/** 狀態提示走 stderr，stdout 專供解析結果，便於管線 (Pipe) 下游過濾 */
	console.error(`streaming: ${__LOG_FILE}`);

	/**
	 * tail-file 串流餵入日誌載入器 (Log Loader)：整段串流共用同一 runtime，
	 * sampler params 續行得跨列正確併入目前表頭列
	 */
	const rows = ollamaLogLoader.loadStream(tailFile, {
		valueRetention: {
			limit: 100,
			buffer: 100,
		},
	}) as any as AsyncGenerator<IOllamaLogRow>;

	await tailFile.start();

	try
	{
		for await (const row of rows)
		{
			/** 逐列以 NDJSON 輸出：未支援列 (supported: false) 亦保留 raw 供觀察 */
			console.log(JSON.stringify(row));
		}
	}
	finally
	{
		/** 收尾：quit() 優雅關閉並釋放檔案資源 */
		await tailFile.quit();
	}
}

void main();
