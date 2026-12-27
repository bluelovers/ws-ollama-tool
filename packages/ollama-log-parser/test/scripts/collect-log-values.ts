/// <reference types="node" />
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'path';
import { globStream, Options } from 'fast-glob';
import { __ROOT_WS_TEST } from '../../../../__root_ws';
import { __TEST_CACHE, __TEST_TEMP } from '../__root';
import { EnumOllamaLogKind, IOllamaLogRow } from '../../lib/log-row';
import { ollamaLogLoader } from '../../lib/loader';

/** 收集來源目錄 (Source Dir)：workspace 測試目錄下的 temp，*.log 所在處 */
const __LOG_DIR = join(__ROOT_WS_TEST, 'temp');

/** 快取檔路徑 (Cache File)：持久性增量快取，僅聯集追加、不刪除既有值 */
const __CACHE_FILE = join(__TEST_CACHE, 'ollama-log-values.json');

/** 樣本輸出目錄 (Sample Dir)：temp 下的子資料夾，各 kind 各別儲存 */
const __SAMPLE_DIR = join(__TEST_TEMP, 'log-rows');

/** 每種 kind 保留的樣本行數上限 (Sample Limit) */
const __SAMPLE_LIMIT = 50;

function globAsyncGenerator(pattern: readonly string[], options: Options): AsyncGenerator<string>
{
	return globStream(pattern as string[], {
		...options,
		objectMode: false,
	}) as any
}

/**
 * 日誌值收集快取 (Log Value Cache)
 *
 * 以 kind 分類儲存，各類僅含自身欄位的去重排序值，避免跨格式混雜
 */
interface ILogValueCache {
	/** slog 結構化日誌 (Structured Log) 收集 */
	slog: {
		/** level 值集合，如 INFO */
		levels: string[];
		/** attrs 的鍵 (Attr Key) 集合 */
		attrKeys: string[];
	};
	/** GIN 存取日誌 (Access Log) 收集 */
	gin: {
		/** HTTP 方法 (Method) 集合 */
		methods: string[];
		/** 請求路徑 (Path) 集合 */
		paths: string[];
	};
	/** llama.cpp 伺服器輸出 (Server Output) 收集 */
	llama: {
		/** 元件前綴 (Prefix) 集合 */
		prefixes: string[];
	};
}

/**
 * 取聯集並排序 (Union & Sort)：新值僅追加，既有值永不移除，
 * 使快取內容具決定性 (Deterministic) 且跨執行保留
 *
 * @param collections - 既有快取值與本次收集值
 * @returns 排序後的聯集陣列
 */
function unionSorted(...collections: Array<Iterable<string> | undefined>): string[]
{
	const merged = new Set<string>();

	for (const collection of collections)
	{
		if (!collection)
		{
			continue;
		}

		for (const value of collection)
		{
			merged.add(value);
		}
	}

	return [...merged].sort();
}

/**
 * 收錄樣本列：每種僅保留前 {@link __SAMPLE_LIMIT} 行，
 * 同時留存原始列與分析後結果 (Parsed Row)，未見過的 kind 惰性建倉 (Lazy-init)，
 * 未來新增格式別亦會納入樣本
 *
 * @param samples - 各 kind 樣本倉
 * @param kind - 格式別或 unsupported
 * @param row - 分析後的日誌列（內含原始列 raw）
 */
function pushSample(samples: Record<string, IOllamaLogRow[]>, kind: string, row: IOllamaLogRow): void
{
	const bucket = samples[kind] ??= [];

	if (bucket.length < __SAMPLE_LIMIT)
	{
		bucket.push(row);
	}
}

async function main(): Promise<void>
{
	/** 各 kind 獨立的暫存集合：收集時依格式分類填入，不互相混雜 */
	const levels = new Set<string>();
	const attrKeys = new Set<string>();
	const methods = new Set<string>();
	const paths = new Set<string>();
	const prefixes = new Set<string>();

	/** 未知格式別 (Unknown Kind) 暫存：收集期間留存，結束後統一回報 */
	const unknownKinds = new Set<EnumOllamaLogKind>();

	/** 各 kind 樣本倉 (Sample Buckets)：每種僅留前 50 行，原始列與分析結果並存，含 unsupported */
	const samples: Record<string, IOllamaLogRow[]> = {};

	/** 已處理的 log 檔數 (File Count)：串流過程中累計 */
	let fileCount = 0;

	/**
	 * 串流管線 (Streaming Pipeline)：glob 逐檔產出、loadStream 逐列產出，
	 * 邊讀取邊依 kind 分類收集，不將整批列物化後才遍歷
	 */
	for await (const file of globAsyncGenerator(['*.log'], {
		cwd: __LOG_DIR,
		absolute: true,
	}))
	{
		fileCount++;

		for await (const row of ollamaLogLoader.loadStream(file) as any as AsyncGenerator<IOllamaLogRow>)
		{
			/** 未支援列 (supported: false) 不具備可收集欄位，僅收錄樣本後略過 */
			if (!row.supported)
			{
				pushSample(samples, 'unsupported', row);
				continue;
			}

			/**
			 * 收集前先留存實際 kind：default 分支中 TypeScript 依窮盡性 (Exhaustiveness)
			 * 將 row 收窄為 never，屆時無法再取出執行期的真實值
			 */
			const kind = String(row.kind);

			/** 樣本收錄與欄位收集同輪進行，原始列與分析結果一併留存 */
			pushSample(samples, kind, row);

			switch (row.kind)
			{
				case EnumOllamaLogKind.SLOG:
				{
					levels.add(row.level);
					for (const key of Object.keys(row.attrs))
					{
						attrKeys.add(key);
					}
					break;
				}
				case EnumOllamaLogKind.GIN:
				{
					methods.add(row.method);
					paths.add(row.path);
					break;
				}
				case EnumOllamaLogKind.LLAMA:
				{
					prefixes.add(row.prefix);
					break;
				}
				default:
				{
					/**
					 * 未來新增格式別 (Kind) 而本腳本未同步更新時先留存，
					 * 待收集結束後統一以單次警告回報，避免逐列輸出造成大量雜訊
					 */
					unknownKinds.add(kind as EnumOllamaLogKind);
					break;
				}
			}
		}
	}

	/**
	 * 未知格式別統一回報：收集完成後僅輸出單次警告 (Warning)，
	 * 提醒補上對應收集分支，避免逐列警告造成大量雜訊
	 */
	if (unknownKinds.size)
	{
		console.warn(`[collect-log-values] unknown kind(s): ${[...unknownKinds].sort().join(', ')} — add collection cases for them`);
	}

	/**
	 * 讀取既有快取：檔案不存在時視為空；
	 * 本次收集僅與既有值取聯集，log 內資料減少或檔案不存在皆不會刪除既有快取內容
	 */
	const existing = existsSync(__CACHE_FILE)
		? JSON.parse(readFileSync(__CACHE_FILE, 'utf8')) as Partial<ILogValueCache>
		: undefined;

	/** 組裝以 kind 為頂層分類的快取結構（既有值 ∪ 本次收集值） */
	const cache: ILogValueCache = {
		slog: {
			levels: unionSorted(existing?.slog?.levels, levels),
			attrKeys: unionSorted(existing?.slog?.attrKeys, attrKeys),
		},
		gin: {
			methods: unionSorted(existing?.gin?.methods, methods),
			paths: unionSorted(existing?.gin?.paths, paths),
		},
		llama: {
			prefixes: unionSorted(existing?.llama?.prefixes, prefixes),
		},
	};

	mkdirSync(__TEST_CACHE, { recursive: true });
	writeFileSync(__CACHE_FILE, `${JSON.stringify(cache, null, '\t')}\n`, 'utf8');

	/**
	 * 各 kind 樣本各別寫入 temp 子資料夾：每 kind 一組 .log（原始列）與 .json（分析後結果），
	 * 內容為該 kind 收集過程中前 50 行（未出現的 kind 則不產出檔案）
	 */
	mkdirSync(__SAMPLE_DIR, { recursive: true });
	for (const [kind, rows] of Object.entries(samples))
	{
		writeFileSync(join(__SAMPLE_DIR, `${kind}.log`), `${rows.map(row => row.raw).join('\n')}\n`, 'utf8');
		writeFileSync(join(__SAMPLE_DIR, `${kind}.json`), `${JSON.stringify(rows, null, '\t')}\n`, 'utf8');
	}

	console.log(`log files: ${fileCount}`);
	console.log(`cache written: ${__CACHE_FILE}`);
	console.log(`samples written: ${__SAMPLE_DIR} (${Object.entries(samples).map(([kind, rows]) => `${kind}=${rows.length}`).join(', ')})`);
	console.log(`slog: ${cache.slog.levels.length} levels, ${cache.slog.attrKeys.length} attrKeys`);
	console.log(`gin: ${cache.gin.methods.length} methods, ${cache.gin.paths.length} paths`);
	console.log(`llama: ${cache.llama.prefixes.length} prefixes`);
}

void main();
