import { LoaderClass } from '@novel-segment/dict-loader-core';
import { IOllamaLogRow } from './log-row';
import { parseOllamaLogLine } from './parse-log-line';

/**
 * Ollama 日誌載入器 (Log Loader)
 *
 * 逐行過濈空白後解析為日誌列 (Log Row)：
 * 已支援格式取得結構化欄位，其餘保留原始行並標記尚未支援
 */
export const ollamaLogLoader = new LoaderClass<IOllamaLogRow[], IOllamaLogRow>({
	/**
	 * 丟棄空白行：空白不承載日誌內容，避免產生無意義的尚未支援列
	 */
	filter(line: string)
	{
		if (line.trim().length)
		{
			return line;
		}
	},
	/**
	 * 解析單行，回傳可辨識支援狀態的日誌列
	 */
	parseLine: parseOllamaLogLine,
});
