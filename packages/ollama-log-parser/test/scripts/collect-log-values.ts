/// <reference types="node" />
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'path';
import { globStream, Options } from 'fast-glob';
import { __ROOT_WS_TEST } from '../../../../__root_ws';
import { __TEST_CACHE } from '../__root';
import { EnumOllamaLogKind } from '../../lib/log-row';
import { ollamaLogLoader } from '../../lib/loader';

/** 收集來源目錄 (Source Dir)：workspace 測試目錄下的 temp，*.log 所在處 */
const __LOG_DIR = join(__ROOT_WS_TEST, 'temp');

/** 快取檔路徑 (Cache File)：持久性增量快取，僅聯集追加、不刪除既有值 */
const __CACHE_FILE = join(__TEST_CACHE, 'ollama-log-values.json');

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
 * @param collections - 既有快取值與本次收集值 / existing cache values and newly collected values
 * @returns 排序後的聯集陣列 / sorted union values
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

async function main(): Promise<void>
{
	/** 以 globAsyncGenerator 收集來源目錄下的所有 *.log */
	const logFiles: string[] = [];
	for await (const file of globAsyncGenerator(['*.log'], {
		cwd: __LOG_DIR,
		absolute: true,
	}))
	{
		logFiles.push(file);
	}

	/** 各 kind 獨立的暫存集合：收集時依格式分類填入，不互相混雜 */
	const levels = new Set<string>();
	const attrKeys = new Set<string>();
	const methods = new Set<string>();
	const paths = new Set<string>();
	const prefixes = new Set<string>();

	/**
	 * 依 kind 分類收集：
	 * 未支援列 (supported: false) 不具備可收集欄位，直接略過
	 */
	for (const file of logFiles)
	{
		const rows = ollamaLogLoader.loadSync(file);

		for (const row of rows)
		{
			if (!row.supported)
			{
				continue;
			}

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
			}
		}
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

	console.log(`log files: ${logFiles.length}`);
	console.log(`cache written: ${__CACHE_FILE}`);
	console.log(`slog: ${cache.slog.levels.length} levels, ${cache.slog.attrKeys.length} attrKeys`);
	console.log(`gin: ${cache.gin.methods.length} methods, ${cache.gin.paths.length} paths`);
	console.log(`llama: ${cache.llama.prefixes.length} prefixes`);
}

void main();
