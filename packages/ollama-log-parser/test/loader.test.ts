/// <reference types="node" />
import { before, describe, test } from 'node:test';
import { join } from 'path';
import { __ROOT_WS_TEST } from '../../../__root_ws';
import { EnumOllamaLogKind, EnumOllamaLogLlamaPayloadKind, IOllamaLogLlamaSamplerParamsPayload, IOllamaLogRow } from '../lib/log/log-row';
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
		t.assert.deepStrictEqual(stats, { slog: 25, gin: 472, llama: 2318, unsupported: 17 });

		t.assert.snapshot({
			explain: 'server-5.log 載入後的列數分佈：已支援格式與尚未支援列的數量（續行併入表頭，無獨立 params 列）',
			tags: 'loader, integration, stats',
			input: { file: 'server-5.log' },
			result: { total: rows.length, stats },
		});
	});

	test('sampler params 區塊併入表頭列', (t: test.TestContext) =>
	{
		/** 表頭列的 samplerParams 負載：續行已併入其中 */
		const samplerPayloads: IOllamaLogLlamaSamplerParamsPayload[] = [];
		for (const row of rows)
		{
			if (row.supported && row.kind === EnumOllamaLogKind.LLAMA && row.payload?.kind === EnumOllamaLogLlamaPayloadKind.SAMPLER_PARAMS)
			{
				samplerPayloads.push(row.payload);
			}
		}

		/** server-5.log 共32 個 sampler params 區塊，全部辨識為表頭列 */
		t.assert.strictEqual(samplerPayloads.length, 32);

		for (const payload of samplerPayloads)
		{
			/** 每區塊4 行續行全數併入：21 個參數鍵 */
			t.assert.strictEqual(Object.keys(payload.params).length, 21);
		}

		/** 抽樣驗證併入值為數值且跨行齊全 */
		t.assert.partialDeepStrictEqual(samplerPayloads[0].params, {
			repeat_last_n: 64,
			top_k: 20,
			temp: 1,
			mirostat: 0,
			adaptive_decay: 0.9,
		});

		/** 續行不再獨立成列：整塊僅表頭一列 */
		t.assert.strictEqual(
			rows.filter(row => row.supported && row.kind === EnumOllamaLogKind.PARAMS).length,
			0,
		);

		/** 表頭列 raw 含併入的續行原文，整塊原文不遺失 */
		const firstHeader = rows.find(row =>
			row.supported && row.kind === EnumOllamaLogKind.LLAMA && row.payload?.kind === EnumOllamaLogLlamaPayloadKind.SAMPLER_PARAMS);

		t.assert.ok(firstHeader?.raw.includes('repeat_last_n'), '表頭列 raw 應含續行原文');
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
			EnumOllamaLogKind.PARAMS,
		]);

		t.assert.ok(
			rows.every(row => !row.supported || knownKinds.has(row.kind)),
			'已支援列的 kind 必為已知格式別',
		);
	});

	test('async 串流載入與 sync 載入結果一致', async (t: test.TestContext) =>
	{
		/** 串流逐列產出與 loadSync 最終結果應一致：續行併入不因載入模式而異 */
		const streamed: IOllamaLogRow[] = [];
		for await (const row of ollamaLogLoader.loadStream(__SERVER_LOG) as any as AsyncGenerator<IOllamaLogRow>)
		{
			streamed.push(row);
		}

		t.assert.deepStrictEqual(streamed, rows);
	});
});
