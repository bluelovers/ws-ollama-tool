/// <reference types="node" />
import { PassThrough } from 'node:stream';
import TailFile from '@logdna/tail-file';
import { IOllamaLogRow } from 'ollama-log-parser/lib/log/log-row';
import { ollamaLogLoader } from 'ollama-log-parser/lib/loader';

/**
 * 逐列串流 Ollama 伺服器日誌 (Server Log)
 *
 * 以 tail-file 追蹤日誌並餵入日誌載入器 (Log Loader)：
 * `startPos: 0` 自檔首讀取既有內容，其內部輪詢 (Polling) 負責處理檔案重建與截斷 (Truncation)。
 *
 * 注意：`loadStream` 內部會同步掛上 `ondata` 監聽器，使底層 `split2` 立即進入 flowing mode。
 * 因此必須在呼叫 `tailFile.start()` 之前先以 PassThrough 接住 `data` 事件，
 * 避免既有檔案內容在 `for await` 開始前就被全數排空遺失。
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
	 * sampler params 與 device_info 續行得跨列正確併入目前表頭列
	 */
	const rows = ollamaLogLoader.loadStream(tailFile, {
		valueRetention: {
			limit: 100,
			buffer: 100,
		},
	}) as any as NodeJS.ReadableStream;

	/**
	 * 同步橋接至 objectMode PassThrough：確保 `tailFile.start()` 期間立即讀取並送出的
	 * 既有日誌列全數緩衝，不會因 flowing mode 競態而遺失
	 */
	const output = new PassThrough({ objectMode: true });

	const onData = (row: IOllamaLogRow) =>
	{
		if (row !== undefined && !output.destroyed)
		{
			output.write(row);
		}
	};
	const onEnd = () =>
	{
		if (!output.destroyed && !output.writableEnded)
		{
			output.end();
		}
	};
	const onError = (err: unknown) =>
	{
		if (!output.destroyed)
		{
			output.destroy(err instanceof Error ? err : new Error(String(err)));
		}
	};

	rows.on('data', onData);
	rows.on('end', onEnd);
	rows.on('error', onError);
	tailFile.on('tail_error', onError);
	tailFile.on('error', onError);

	try
	{
		await tailFile.start();

		for await (const row of output)
		{
			yield row as IOllamaLogRow;
		}
	}
	finally
	{
		rows.removeListener('data', onData);
		rows.removeListener('end', onEnd);
		rows.removeListener('error', onError);
		tailFile.removeListener('tail_error', onError);
		tailFile.removeListener('error', onError);
		output.destroy();
		/** 收尾：quit() 優雅關閉並釋放檔案資源 */
		await tailFile.quit();
	}
}
