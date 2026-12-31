/// <reference types="node" />
import { describe, test } from 'node:test';
import { EnumOllamaLogKind } from '../lib/log/log-row';
import { parseOllamaLogLine } from '../lib/log/parse-log-line';

/** 測試用 slog 行：含引號跳脫值 (Escape) 與裸屬性值 */
const __SLOG_LINE = 'time=2026-12-23T22:40:00.014+08:00 level=INFO source=llama_server.go:580 msg="starting llama-server" cmd="<user_home>\\\\AppData" model=<user_home>\\.ollama reason=windows_cuda';

/** 測試用 GIN 存取日誌行 (Access Log)：狀態碼、延遲與方法皆含對齊空白 */
const __GIN_LINE = '[GIN] 2026/12/24 - 00:25:49 | 200 |    1m10s |       127.0.0.1 | POST     "/v1/chat/completions"';

/** 測試用 llama.cpp 輸出行：前綴含對齊用連續空白與括號，訊息含 slot 表頭 */
const __LLAMA_LINE = 'slot   operator(): id  0 | task 0 | new prompt';

/** 測試用 llama.cpp 單段前綴行：無 slot 表頭 */
const __LLAMA_SINGLE_PREFIX_LINE = 'load_backend: loaded CPU backend from <user_home>\\AppData\\ggml-cpu-haswell.dll';

/** 測試用 print_timing 進度行：prompt processing 負載 */
const __LLAMA_PROMPT_PROCESSING_LINE = 'slot print_timing: id  0 | task 10131 | prompt processing, n_tokens =   3584, progress = 0.02, t =   6.82 s / 525.50 tokens per second';

/** 測試用 operator() 快取命中行：cached n_tokens 負載，區間尾為 end */
const __LLAMA_CACHED_TOKENS_LINE = 'slot   operator(): id  0 | task 10131 | cached n_tokens = 3584, memory_seq_rm [3584, end)';

/** 測試用 sched_graph_realloc 行：重配置數值負載 */
const __LLAMA_GRAPH_REALLOC_LINE = 'sched_graph_realloc: graph reallocation: nodes = 5956 (changed = 0), splits = 82, n_same = 1385, n_diff = 0';

/** 測試用 sampler params 續行：tab 縮排的 key = value 數值對 */
const __PARAMS_LINE = '\ttop_k = 20, top_p = 0.950, min_p = 0.000, top_n_sigma = -1.000, temp = 1.000';

/** 測試用 sampler params 區塊表頭行：負載為空參數表，待續行併入 */
const __SAMPLER_PARAMS_HEADER_LINE = 'slot launch_slot_: id  0 | task -1 | sampler params: ';

describe('parseOllamaLogLine', () =>
{
	test('slog 行拆出固定四鍵與屬性', (t: test.TestContext) =>
	{
		const row = parseOllamaLogLine(__SLOG_LINE);

		/**
		 * 鎖定核心契約：四鍵欄位值正確、屬性引號已剝除、
		 * 引號值的跳脫已還原、裸值保留原文
		 */
		t.assert.partialDeepStrictEqual(row, {
			supported: true,
			kind: EnumOllamaLogKind.SLOG,
			time: '2026-12-23T22:40:00.014+08:00',
			level: 'INFO',
			source: 'llama_server.go:580',
			msg: 'starting llama-server',
			attrs: {
				cmd: '<user_home>\\AppData',
				model: '<user_home>\\.ollama',
				reason: 'windows_cuda',
			},
		});

		t.assert.snapshot({
			explain: 'slog 結構化日誌解析：time/level/source/msg 拆欄，屬性引號剝除並還原跳脫 (Unescape)',
			tags: 'slog, structured-log',
			input: { input: __SLOG_LINE },
			result: row,
		});
	});

	test('GIN 行拆出請求欄位並轉換狀態碼型別', (t: test.TestContext) =>
	{
		const row = parseOllamaLogLine(__GIN_LINE);

		/** 鎖定核心契約：狀態碼為 number，其餘欄位於對齊空白剝除後正確 */
		t.assert.partialDeepStrictEqual(row, {
			supported: true,
			kind: EnumOllamaLogKind.GIN,
			date: '2026/12/24',
			time: '00:25:49',
			status: 200,
			latency: '1m10s',
			client: '127.0.0.1',
			method: 'POST',
			path: '/v1/chat/completions',
		});

		t.assert.snapshot({
			explain: 'GIN 存取日誌解析：以 | 分隔欄位，狀態碼轉為 number、延遲保留原始字串',
			tags: 'gin, access-log',
			input: { input: __GIN_LINE },
			result: row,
		});
	});

	test('llama 行拆出前綴兩段式與 slot 表頭子物件', (t: test.TestContext) =>
	{
		const row = parseOllamaLogLine(__LLAMA_LINE);

		/**
		 * 鎖定核心契約：前綴連續空白收斂為單空格後拆入 component 子物件，
		 * 表頭 id / task 建為 slot 子物件，冒號後訊息的內部空白原樣保留
		 */
		t.assert.partialDeepStrictEqual(row, {
			supported: true,
			kind: EnumOllamaLogKind.LLAMA,
			component: {
				prefix: 'slot operator()',
				category: 'slot',
				function: 'operator()',
			},
			slot: { id: 0, task: 0 },
			message: 'id  0 | task 0 | new prompt',
		});

		t.assert.snapshot({
			explain: 'llama.cpp 輸出解析：前綴 (Prefix) 拆入 component 子物件，slot 表頭建為 slot 子物件',
			tags: 'llama, server-output, slot-header',
			input: { input: __LLAMA_LINE },
			result: row,
		});
	});

	test('llama 單段前綴僅拆出 function 且無 slot 子物件', (t: test.TestContext) =>
	{
		const row = parseOllamaLogLine(__LLAMA_SINGLE_PREFIX_LINE);

		/** 鎖定核心契約：單段前綴無 category，無 id / task 表頭時 slot 與 payload 省略 */
		t.assert.partialDeepStrictEqual(row, {
			supported: true,
			kind: EnumOllamaLogKind.LLAMA,
			component: {
				prefix: 'load_backend',
				category: undefined,
				function: 'load_backend',
			},
			slot: undefined,
			payload: undefined,
			message: 'loaded CPU backend from <user_home>\\AppData\\ggml-cpu-haswell.dll',
		});

		t.assert.snapshot({
			explain: 'llama.cpp 輸出解析：單段前綴僅有 function，無表頭與可辨識負載時 slot / payload 省略',
			tags: 'llama, server-output, single-prefix',
			input: { input: __LLAMA_SINGLE_PREFIX_LINE },
			result: row,
		});
	});

	test('print_timing 行解析 prompt processing 進度負載', (t: test.TestContext) =>
	{
		const row = parseOllamaLogLine(__LLAMA_PROMPT_PROCESSING_LINE);

		/** 鎖定核心契約：進度負載數值化（nTokens / progress / seconds / tokensPerSecond），message 保留原文 */
		t.assert.partialDeepStrictEqual(row, {
			supported: true,
			kind: EnumOllamaLogKind.LLAMA,
			component: {
				prefix: 'slot print_timing',
				category: 'slot',
				function: 'print_timing',
			},
			slot: { id: 0, task: 10131 },
			payload: {
				kind: 'promptProcessing',
				nTokens: 3584,
				progress: 0.02,
				seconds: 6.82,
				tokensPerSecond: 525.5,
			},
			message: 'id  0 | task 10131 | prompt processing, n_tokens =   3584, progress = 0.02, t =   6.82 s / 525.50 tokens per second',
		});

		t.assert.snapshot({
			explain: 'llama.cpp 輸出解析：prompt processing 負載轉為 payload 子物件（數值化）',
			tags: 'llama, server-output, payload, prompt-processing',
			input: { input: __LLAMA_PROMPT_PROCESSING_LINE },
			result: row,
		});
	});

	test('operator() 行解析快取命中負載與 end 區間', (t: test.TestContext) =>
	{
		const row = parseOllamaLogLine(__LLAMA_CACHED_TOKENS_LINE);

		/** 鎖定核心契約：快取命中數值化，memory_seq_rm 區間尾保留 end 字面值 */
		t.assert.partialDeepStrictEqual(row, {
			supported: true,
			kind: EnumOllamaLogKind.LLAMA,
			component: {
				prefix: 'slot operator()',
				category: 'slot',
				function: 'operator()',
			},
			slot: { id: 0, task: 10131 },
			payload: {
				kind: 'cachedTokens',
				cachedTokens: 3584,
				memorySeqRm: { from: 3584, to: 'end' },
			},
			message: 'id  0 | task 10131 | cached n_tokens = 3584, memory_seq_rm [3584, end)',
		});

		t.assert.snapshot({
			explain: 'llama.cpp 輸出解析：cached n_tokens 負載轉為 payload 子物件，區間尾 end 保留字面值',
			tags: 'llama, server-output, payload, cached-tokens',
			input: { input: __LLAMA_CACHED_TOKENS_LINE },
			result: row,
		});
	});

	test('sched_graph_realloc 行解析重配置數值負載', (t: test.TestContext) =>
	{
		const row = parseOllamaLogLine(__LLAMA_GRAPH_REALLOC_LINE);

		/** 鎖定核心契約：單段前綴無 category，重配置五項數值全數轉入 payload */
		t.assert.partialDeepStrictEqual(row, {
			supported: true,
			kind: EnumOllamaLogKind.LLAMA,
			component: {
				prefix: 'sched_graph_realloc',
				category: undefined,
				function: 'sched_graph_realloc',
			},
			slot: undefined,
			payload: {
				kind: 'graphRealloc',
				nodes: 5956,
				changed: 0,
				splits: 82,
				nSame: 1385,
				nDiff: 0,
			},
			message: 'graph reallocation: nodes = 5956 (changed = 0), splits = 82, n_same = 1385, n_diff = 0',
		});

		t.assert.snapshot({
			explain: 'llama.cpp 輸出解析：graph reallocation 負載轉為 payload 子物件（五項數值）',
			tags: 'llama, server-output, payload, graph-realloc',
			input: { input: __LLAMA_GRAPH_REALLOC_LINE },
			result: row,
		});
	});

	test('sampler params 續行解析為數值參數表', (t: test.TestContext) =>
	{
		const row = parseOllamaLogLine(__PARAMS_LINE);

		/** 鎖定核心契約：tab 縮排的 key = value 全數轉為 number，含負值 */
		t.assert.partialDeepStrictEqual(row, {
			supported: true,
			kind: EnumOllamaLogKind.PARAMS,
			params: {
				top_k: 20,
				top_p: 0.95,
				min_p: 0,
				top_n_sigma: -1,
				temp: 1,
			},
		});

		t.assert.snapshot({
			explain: 'sampler params 續行解析：tab 縮排 key = value 轉為數值參數表 (Params)',
			tags: 'params, sampler, continuation',
			input: { input: __PARAMS_LINE },
			result: row,
		});
	});

	test('sampler params 表頭識別為空參數表負載', (t: test.TestContext) =>
	{
		const row = parseOllamaLogLine(__SAMPLER_PARAMS_HEADER_LINE);

		/**
		 * 鎖定核心契約：表頭為 llama 列且負載為 samplerParams 空參數表，
		 * 續行由載入器併入此表——單行解析不含跨行狀態
		 */
		t.assert.partialDeepStrictEqual(row, {
			supported: true,
			kind: EnumOllamaLogKind.LLAMA,
			component: {
				prefix: 'slot launch_slot_',
				category: 'slot',
				function: 'launch_slot_',
			},
			slot: { id: 0, task: -1 },
			payload: { kind: 'samplerParams', params: {} },
			message: 'id  0 | task -1 | sampler params: ',
		});

		t.assert.snapshot({
			explain: 'sampler params 表頭解析：識別為 samplerParams 負載，參數表為空待續行併入',
			tags: 'llama, server-output, payload, sampler-params',
			input: { input: __SAMPLER_PARAMS_HEADER_LINE },
			result: row,
		});
	});

	describe('尚未支援分析的列', () =>
	{
		test('空白行保留為未支援列', (t: test.TestContext) =>
		{
			const row = parseOllamaLogLine('');

			t.assert.partialDeepStrictEqual(row, { supported: false, raw: '' });
		});

		test('未完整的 slog 行保留為未支援列', (t: test.TestContext) =>
		{
			const malformed = 'time=2026-12-23T22:39:46.265+08:00 level=INFO';
			const row = parseOllamaLogLine(malformed);

			t.assert.partialDeepStrictEqual(row, { supported: false, raw: malformed });
		});

		test('範本續行保留為未支援列', (t: test.TestContext) =>
		{
			const templateLine = '<|im_start|>user';
			const row = parseOllamaLogLine(templateLine);

			t.assert.partialDeepStrictEqual(row, { supported: false, raw: templateLine });
		});
	});
});
