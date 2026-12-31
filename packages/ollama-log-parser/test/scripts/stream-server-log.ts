/// <reference types="node" />
import { closeSync, openSync, readSync, statSync } from 'node:fs';
import { IOllamaLogRow } from '../../lib/log/log-row';
import { ollamaLogLoader } from '../../lib/loader';

/** 目標日誌 (Target Log)：Ollama 伺服器持續寫入的伺服器日誌路徑 */
const __LOG_FILE = 'C:/Users/User/AppData/Local/Ollama/server.log';

/** 輪詢間隔 (Poll Interval)：檢查日誌新增內容的間隔毫秒數 */
const __POLL_INTERVAL = 500;

/** 讀取區塊上限 (Chunk Size)：單次自檔案讀入的最大位元組數 */
const __CHUNK_SIZE = 65536;

/** 暫停 (Sleep)：以毫秒等待，維持尾隨輪詢的節奏 */
function sleep(ms: number): Promise<void>
{
	return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * 尾隨日誌列 (Tail Log Lines)：自指定路徑持續讀取不斷增長的日誌，
 * 僅產出已完工的完整列，未滿一列的尾段留待後續讀取補齊
 *
 * 檔案尚未建立時等待其出現；檔案消失或被截斷 (Truncation) 時歸零重讀；
 * 遭遇短暫鎖定則稍候重試，串流不中斷
 *
 * @param path - 目標日誌路徑
 * @returns 逐列產出的非同步生成器 (Async Generator)
 */
async function* tailLogLines(path: string): AsyncGenerator<string>
{
	const decoder = new TextDecoder('utf8');
	let fd: number | undefined;
	let offset = 0;
	let buffer = '';

	for (;;)
	{
		/**
		 * 檔案尚未開啟時先開啟；尚未由 Ollama 建立 (ENOENT) 或正被鎖定
		 * （Windows 上其他行程短暫持有時可能發生）皆屬預期狀態，稍候後重試；
		 * 其餘錯誤代表路徑或權限異常，直接上拋中止串流
		 */
		if (fd === undefined)
		{
			try
			{
				fd = openSync(path, 'r');
			}
			catch (error)
			{
				const code = (error as NodeJS.ErrnoException).code;

				if (code === 'ENOENT' || code === 'EBUSY' || code === 'EPERM' || code === 'EACCES' || code === 'EAGAIN')
				{
					await sleep(__POLL_INTERVAL);
					continue;
				}

				throw error;
			}
		}

		/**
		 * 取得目前檔案尺寸：檔案短暫消失（輪替 (Rotation) 期間）時
		 * 關閉舊 handle 並等待重新出現，避免對已不存在的路徑持續讀取
		 */
		let size: number;

		try
		{
			size = statSync(path).size;
		}
		catch
		{
			closeSync(fd);
			fd = undefined;
			offset = 0;
			buffer = '';
			await sleep(__POLL_INTERVAL);
			continue;
		}

		/**
		 * 截斷偵測 (Truncation Detection)：新尺寸小於目前位置代表日誌已被
		 * 截斷或輪替為新檔，歸零重讀以免跳過新檔開頭或混入舊檔殘段
		 */
		if (size < offset)
		{
			offset = 0;
			buffer = '';
		}

		/** 尚無新增內容：稍候後重新檢查尺寸，維持輪詢節奏 */
		if (size === offset)
		{
			await sleep(__POLL_INTERVAL);
			continue;
		}

		/**
		 * 讀取新區塊並以串流解碼 (Stream Decode) 轉為文字，
		 * 跨讀取邊界的多位元組字元由 decoder 緩衝，避免截斷成亂碼
		 */
		let readBytes: number;

		try
		{
			const chunk = Buffer.allocUnsafe(Math.min(__CHUNK_SIZE, size - offset));
			readBytes = readSync(fd, chunk, 0, chunk.length, offset);

			if (readBytes <= 0)
			{
				await sleep(__POLL_INTERVAL);
				continue;
			}

			offset += readBytes;
			buffer += decoder.decode(chunk.subarray(0, readBytes), { stream: true });
		}
		catch
		{
			/** 讀取期間遭遇鎖定或檔案變動：關閉後稍候重試，保持串流不中斷 */
			closeSync(fd);
			fd = undefined;
			await sleep(__POLL_INTERVAL);
			continue;
		}

		/**
		 * 依換行切分完整列並產出，最後一段為未完工的尾段，
		 * 留存於 buffer 待下次讀取補齊；Windows 的 \r 於此一併剝除
		 */
		const lines = buffer.split('\n');
		buffer = lines.pop() ?? '';

		for (const line of lines)
		{
			yield line.replace(/\r$/, '');
		}
	}
}

async function main(): Promise<void>
{
	/** 狀態提示走 stderr，stdout 專供解析結果，便於管線 (Pipe) 下游過濾 */
	console.error(`streaming: ${__LOG_FILE}`);

	/**
	 * 尾隨列直接餵入日誌載入器 (Log Loader)：整段串流共用同一 runtime，
	 * sampler params 續行得跨列正確併入目前表頭列
	 */
	for await (const row of ollamaLogLoader.loadStream(tailLogLines(__LOG_FILE), {
		valueRetention: {
			limit: 100,
			buffer: 100,
		},
	}) as any as AsyncGenerator<IOllamaLogRow>)
	{
		/** 逐列以 NDJSON 輸出：未支援列 (supported: false) 亦保留 raw 供觀察 */
		console.log(JSON.stringify(row));
	}
}

void main();
