import { LoaderClass } from '@novel-segment/dict-loader-core';
import {
	EnumOllamaLogKind,
	EnumOllamaLogLlamaPayloadKind,
	IOllamaLogLlamaRow,
	IOllamaLogRow,
} from './log-row';
import { parseOllamaLogLine, parseOllamaLogParams } from './parse-log-line';

/**
 * sampler params 區塊的待併列表頭 (Pending Header)
 *
 * 續行以參照併入此列：payload.params 補上數值、raw 補上續行原文，
 * 整塊僅表頭一列進入輸出；置於模組層級是因載入 API 逐列推進、
 * 續行必在表頭之後抵達
 */
let pendingSamplerParamsRow: IOllamaLogLlamaRow | undefined;

/**
 * Ollama 日誌載入器 (Log Loader)
 *
 * 逐行過濾空白後解析為日誌列 (Log Row)：
 * 已支援格式取得結構化欄位，其餘保留原始行並標記尚未支援；
 * sampler params 區塊的續行併入表頭列後丟棄，使區塊成為單一列
 */
export const ollamaLogLoader = new LoaderClass<IOllamaLogRow[], IOllamaLogRow>({
	/**
	 * 丟棄空白行；sampler params 續行併入待併列表頭後丟棄——
	 * 併入在此進行是因 filter 必經每一原始列，與 parseLine 的呼叫順序無關；
	 * 無表頭可依的孤行續行放行，保留為獨立的 params 列
	 */
	filter(line: string)
	{
		if (!line.trim().length)
		{
			return undefined;
		}

		const pending = pendingSamplerParamsRow;
		const params = parseOllamaLogParams(line);

		if (pending && params)
		{
			const payload = pending.payload;

			/** 併入已產出的表頭列：消費者於全部讀畢後即見完整內容 */
			if (payload?.kind === EnumOllamaLogLlamaPayloadKind.SAMPLER_PARAMS)
			{
				Object.assign(payload.params, params);
				pending.raw += `\n${line}`;
				return undefined;
			}
		}

		return line;
	},
	/**
	 * 解析單行，回傳可辨識支援狀態的日誌列；
	 * 並追蹤 sampler params 表頭：表頭建立待併列參照，
	 * 續行與空白不中斷區塊，其餘列閉合區塊
	 */
	parseLine(input: string)
	{
		const row = parseOllamaLogLine(input);

		if (row.supported && row.kind === EnumOllamaLogKind.LLAMA && row.payload?.kind === EnumOllamaLogLlamaPayloadKind.SAMPLER_PARAMS)
		{
			pendingSamplerParamsRow = row;
		}
		else if (row.kind !== EnumOllamaLogKind.PARAMS && input.trim().length)
		{
			pendingSamplerParamsRow = undefined;
		}

		return row;
	},
});
