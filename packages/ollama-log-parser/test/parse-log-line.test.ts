/// <reference types="node" />
import { describe, test } from 'node:test';
import { EnumOllamaLogKind } from '../lib/log-row';
import { parseOllamaLogLine } from '../lib/parse-log-line';

/** 測試用 slog 行：含引號跳脫值 (Escape) 與裸屬性值 */
const __SLOG_LINE = 'time=2026-12-23T22:40:00.014+08:00 level=INFO source=llama_server.go:580 msg="starting llama-server" cmd="C:\\\\Users\\\\user\\\\AppData" model=C:\\Users\\user\\.ollama reason=windows_cuda';

/** 測試用 GIN 存取日誌行 (Access Log)：狀態碼、延遲與方法皆含對齊空白 */
const __GIN_LINE = '[GIN] 2026/12/24 - 00:25:49 | 200 |    1m10s |       127.0.0.1 | POST     "/v1/chat/completions"';

/** 測試用 llama.cpp 輸出行：前綴含對齊用連續空白與括號 */
const __LLAMA_LINE = 'slot   operator(): id  0 | task 0 | new prompt';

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
				cmd: 'C:\\Users\\user\\AppData',
				model: 'C:\\Users\\user\\.ollama',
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

	test('llama 行正規化前綴空白並保留訊息原文', (t: test.TestContext) =>
	{
		const row = parseOllamaLogLine(__LLAMA_LINE);

		/**
		 * 鎖定核心契約：前綴連續空白收斂為單空格作為分組鍵，
		 * 冒號後訊息的內部空白原樣保留
		 */
		t.assert.partialDeepStrictEqual(row, {
			supported: true,
			kind: EnumOllamaLogKind.LLAMA,
			prefix: 'slot operator()',
			message: 'id  0 | task 0 | new prompt',
		});

		t.assert.snapshot({
			explain: 'llama.cpp 輸出解析：前綴 (Prefix) 空白正規化、訊息 (Message) 保留原文',
			tags: 'llama, server-output',
			input: { input: __LLAMA_LINE },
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
