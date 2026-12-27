/// <reference types="node" />
import { before, describe, test } from 'node:test';
import { join } from 'path';
import { __ROOT_WS_TEST } from '../../../__root_ws';
import { EnumOllamaLogKind, IOllamaLogRow } from '../lib/log-row';
import { ollamaLogLoader } from '../lib/loader';

/** 整合測試用的日誌檔 (Fixture)：workspace 測試目錄下的 server-5.log */
const __SERVER_LOG = join(__ROOT_WS_TEST, 'temp', 'server-5.log');

describe('ollamaLogLoader', () =>
{
	/** 載入結果供多個測試案例共用，避免重複讀檔 */
	let rows: IOllamaLogRow[];

	before(() =>
	{
		rows = ollamaLogLoader.loadSync(__SERVER_LOG);
	});

	test('server-5.log 的支援狀態分佈', (t: test.TestContext) =>
	{
		/** 依支援狀態與格式別 (Kind) 累計列數 */
		const stats: Record<string, number> = { slog: 0, gin: 0, llama: 0, unsupported: 0 };
		for (const row of rows)
		{
			const key = row.supported ? row.kind : 'unsupported';
			stats[key] = (stats[key] ?? 0) + 1;
		}

		/** 分佈數量為解析行為的回歸契約：任一格式解析破損都會改變分佈 */
		t.assert.deepStrictEqual(stats, { slog: 25, gin: 472, llama: 2319, unsupported: 146 });

		t.assert.snapshot({
			explain: 'server-5.log 載入後的列數分佈：三種已支援格式與尚未支援列的數量',
			tags: 'loader, integration, stats',
			input: { file: 'server-5.log' },
			result: { total: rows.length, stats },
		});
	});

	test('空白行由 filter 丟棄', (t: test.TestContext) =>
	{
		/** 空白行不承載日誌內容，不應產生任何列 */
		t.assert.ok(
			rows.every(row => row.raw.trim().length > 0),
			'不應存在 raw 為空白的列',
		);
	});

	test('每列皆具備支援狀態判別欄位', (t: test.TestContext) =>
	{
		/** supported 為判別值 (Discriminant)：呼叫端可據此分流已支援與尚未支援的內容 */
		t.assert.ok(
			rows.every(row => typeof row.supported === 'boolean'),
			'supported 必為布林判別值',
		);
	});

	test('已支援列的 kind 為已知格式別', (t: test.TestContext) =>
	{
		const knownKinds = new Set<string>([
			EnumOllamaLogKind.SLOG,
			EnumOllamaLogKind.GIN,
			EnumOllamaLogKind.LLAMA,
		]);

		t.assert.ok(
			rows.every(row => !row.supported || knownKinds.has(row.kind)),
			'已支援列的 kind 必為已知格式別',
		);
	});
});
