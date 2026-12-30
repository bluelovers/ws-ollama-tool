/// <reference types="node" />
import TailFile from '@logdna/tail-file';
import { IOllamaLogRow } from 'ollama-log-parser/lib/log-row';
import { ollamaLogLoader } from 'ollama-log-parser/lib/loader';

/**
 * 逐列串流 Ollama 伺服器日誌 (Server Log)
 *
 * 以 tail-file 追蹤日誌並餵入日誌載入器 (Log Loader)：
 * `startPos: 0` 自檔首讀取既有內容，其內部輪詢 (Polling) 負責處理檔案重建與截斷 (Truncation)。
 * 消耗端中止迭代時於 finally 釋放檔案資源。
 *
 * @param logFilePath - 目標日誌路徑 (Target Log Path)
 * @returns 逐列的日誌列 (Log Row) 產生器 (Async Generator)
 */
export async function* streamOllamaLog(logFilePath: string): AsyncGenerator<IOllamaLogRow>
{
	/**
	 * 以 tail-file 追蹤日誌：`startPos: 0` 自檔首讀取既有內容（預設自檔案結尾 (EOF) 開始，
	 * 閒置檔案將等不到列）；其本身即為可讀串流 (Readable)，可直接作為載入來源
	 */
	const tailFile = new TailFile(logFilePath, { encoding: 'utf8', startPos: 0 });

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
			yield row;
		}
	}
	finally
	{
		/** 收尾：quit() 優雅關閉並釋放檔案資源 */
		await tailFile.quit();
	}
}
