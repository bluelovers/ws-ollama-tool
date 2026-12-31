//@noUnusedParameters:false

import { LoaderClass } from '@novel-segment/dict-loader-core';
import {
	EnumOllamaLogKind,
	EnumOllamaLogLlamaPayloadKind,
	IOllamaLogRow,
} from './log/log-row';
import { parseOllamaLogLine, parseOllamaLogParams } from './log/parse-log-line';

/** 分析執行期狀態 (Runtime State)：記錄目前所屬列，供續行判斷與併入 */
type IAnalyzeRuntime = {
	current?: IOllamaLogRow,
};

/**
 * Ollama 日誌載入器 (Log Loader)
 *
 * 逐行解析為日誌列 (Log Row)：sampler params 區塊的續行併入目前的表頭列後
 * 回傳 undefined，整塊僅表頭一列進入輸出；
 * device_info 區塊的裝置續行以相同方式併入表頭列的裝置清單；
 * 續行狀態以 runtime 承載（同一次載入同一實例），不使用模組層全域變數
 */
export const ollamaLogLoader = LoaderClass.create<IOllamaLogRow[], IOllamaLogRow, IAnalyzeRuntime>({

	/**
	 * 丟棄空白行：空白不承載日誌內容，避免產生無意義的尚未支援列
	 */
	filter(line: string)
	{
		if (!line.trim().length)
		{
			return undefined;
		}

		return line;
	},

	/**
	 * 解析單行，回傳可辨識支援狀態的日誌列；
	 * 目前列記錄於 runtime，供同一次載入的後續續行併入
	 */
	parseLine(line, oldFn, self, runtime)
	{
		/**
		 * 空白行不建立新群組：丟棄且不動目前列，
		 * 避免空白中斷進行中的 sampler params 區塊
		 */
		if (!line.trim().length)
		{
			return undefined as any;
		}

		/**
		 * 續行：併入目前的 sampler params 表頭列後回傳 undefined，
		 * 使整塊僅表頭一列進入輸出；無表頭可依的孤行續行放行，保留為獨立 params 列
		 */
		const params = parseOllamaLogParams(line);
		const current = runtime!.current;

		if (params && current?.supported && current.kind === EnumOllamaLogKind.LLAMA)
		{
			const payload = current.payload;

			if (payload?.kind === EnumOllamaLogLlamaPayloadKind.SAMPLER_PARAMS)
			{
				Object.assign(payload.params, params);
				current.raw += `\n${line}`;
				return undefined as any;
			}
		}

		/**
		 * 非續行（或孤行續行）：解析並記錄為目前列，
		 * 既閉合前一個區塊、也供後續續行併入
		 */
		const row = parseOllamaLogLine(line);

		/**
		 * device 裝置續行：併入目前的 device_info 表頭列後回傳 undefined，
		 * 使整塊僅表頭一列進入輸出；無表頭可依的孤行列放行，保留為獨立列
		 */
		const devices = row.supported && row.kind === EnumOllamaLogKind.LLAMA
			&& row.payload?.kind === EnumOllamaLogLlamaPayloadKind.DEVICE_INFO
			? row.payload.devices
			: undefined;

		if (devices?.length && current?.supported && current.kind === EnumOllamaLogKind.LLAMA
			&& current.payload?.kind === EnumOllamaLogLlamaPayloadKind.DEVICE_INFO)
		{
			current.payload.devices.push(...devices);
			current.raw += `\n${line}`;
			return undefined as any;
		}

		runtime!.current = row;
		return row;
	},

});
