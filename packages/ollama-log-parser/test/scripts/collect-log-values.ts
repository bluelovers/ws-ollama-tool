/// <reference types="node" />
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'path';
import { globStream, Options } from 'fast-glob';
import { __ROOT_WS_TEST } from '../../../../__root_ws';
import { __TEST_CACHE, __TEST_TEMP } from '../__root';
import { EnumOllamaLogKind, EnumOllamaLogLlamaPayloadKind, IOllamaLogLlamaRow, IOllamaLogRow } from '../../lib/log-row';
import {
	EnumOllamaLogDeviceId,
	EnumOllamaLogGinMethod,
	EnumOllamaLogGinPath,
	EnumOllamaLogLlamaPrefix,
	EnumOllamaLogParamsKey,
	EnumOllamaLogSlogAttrKey,
	EnumOllamaLogSlogLevel,
	EnumOllamaLogSystemInfoFlag,
	EnumOllamaLogSystemInfoGroup,
	EnumOllamaLogTemplateKwarg,
} from '../../lib/log-values';
import { ollamaLogLoader } from '../../lib/loader';

/** 收集來源目錄 (Source Dir)：workspace 測試目錄下的 temp，*.log 所在處 */
const __LOG_DIR = join(__ROOT_WS_TEST, 'temp');

/** 快取檔路徑 (Cache File)：持久性增量快取，僅聯集追加、不刪除既有值 */
const __CACHE_FILE = join(__TEST_CACHE, 'ollama-log-values.json');

/** 樣本輸出目錄 (Sample Dir)：temp 下的子資料夾，各 kind 各別儲存 */
const __SAMPLE_DIR = join(__TEST_TEMP, 'log-rows');

/** 每種 kind 保留的樣本行數上限 (Sample Limit) */
const __SAMPLE_LIMIT = 50;

/** 每滿此觸發次數即重啟 50 筆窗口 (Window)：不清除已收錄內容，使樣本分布於各區段、提升採樣多樣性 (Sampling Diversity) */
const __SAMPLE_RESET_INTERVAL = 10000;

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
		levels: EnumOllamaLogSlogLevel[];
		/** attrs 的鍵 (Attr Key) 集合 */
		attrKeys: EnumOllamaLogSlogAttrKey[];
		/** source 來源位置 (Source) 集合，如 routes.go:2533 */
		sources: string[];
		/** 訊息 (Msg) 集合 */
		msgs: string[];
		/** 各訊息攜帶的屬性鍵 (Msg Attr Keys)：msg → 該 msg 出現的 attrKey 集合 */
		msgAttrKeys: Record<string, EnumOllamaLogSlogAttrKey[]>;
	};
	/** GIN 存取日誌 (Access Log) 收集 */
	gin: {
		/** HTTP 方法 (Method) 集合 */
		methods: EnumOllamaLogGinMethod[];
		/** 請求路徑 (Path) 集合 */
		paths: EnumOllamaLogGinPath[];
		/** HTTP 狀態碼 (Status Code) 集合 */
		statuses: string[];
	};
	/** llama.cpp 伺服器輸出 (Server Output) 收集 */
	llama: {
		/** 元件前綴 (Prefix) 集合 */
		prefixes: EnumOllamaLogLlamaPrefix[];
		/** 負載型別 (Payload Kind) 集合 */
		payloadKinds: EnumOllamaLogLlamaPayloadKind[];
		/** system_info 旗標群組 (Group) 集合，如 CUDA */
		groups: EnumOllamaLogSystemInfoGroup[];
		/** system_info 指令集與後端旗標 (Flag) 名稱集合，如 AVX2 */
		flags: EnumOllamaLogSystemInfoFlag[];
		/** template kwarg 名稱集合，如 preserve_reasoning */
		kwargs: EnumOllamaLogTemplateKwarg[];
		/** 建置雜湊 (Commit Hash) 集合 */
		commits: string[];
		/** 編譯器 (Compiler) 集合，如 Clang 18.1.8 */
		compilers: string[];
		/** 目標平台 (Platform) 集合，如 Windows AMD64 */
		platforms: string[];
		/** 監聽位址 (Url) 集合：不紀錄——埠號為隨機開啟的臨時埠 (Ephemeral Port)，每次執行皆不同，收錄僅產生雜訊、不具斷言意義 */
		// urls: string[];
		/** 裝置識別 (Device Id) 集合，如 CPU / CUDA0 */
		deviceIds: EnumOllamaLogDeviceId[];
		/** 裝置名稱 (Device Name) 集合 */
		deviceNames: string[];
	};
	/** 縮排數值參數 (Params) 收集 */
	params: {
		/** 參數鍵 (Param Key) 集合 */
		keys: EnumOllamaLogParamsKey[];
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
 * 合併各 msg 的屬性鍵 (Msg Attr Keys)：鍵取既有與本次的聯集並排序，
 * 值逐鍵取聯集排序，使既有快取不因本次未出現而流失
 *
 * @param existing - 既有快取的 msg → attrKey 集合
 * @param collected - 本次收集的 msg → attrKey 集合
 * @returns 合併後的 msg → attrKey 集合
 */
function mergeMsgAttrKeys(
	existing: Record<string, EnumOllamaLogSlogAttrKey[]> | undefined,
	collected: Map<string, Set<string>>,
): Record<string, EnumOllamaLogSlogAttrKey[]>
{
	const merged: Record<string, EnumOllamaLogSlogAttrKey[]> = {};

	for (const msg of [...new Set([...Object.keys(existing ?? {}), ...collected.keys()])].sort())
	{
		merged[msg] = unionSorted(existing?.[msg], collected.get(msg)) as EnumOllamaLogSlogAttrKey[];
	}

	return merged;
}

/**
 * 將樣本中的使用者環境路徑與機密值替換為佔位符 (Placeholder)：
 * 路徑先匹配較長的 AppData\\Local 前綴再匹配使用者目錄（[\\]+ 涵蓋單／雙反斜線）；
 * hash 與 token 以特徵模式取代，防止意外洩漏
 *
 * @param text - 樣本文本（原始列或序列化後的 JSON）
 * @returns 已標準化的文本
 */
function normalizeSampleText(text: string): string
{
	return text
		.replace(/[a-z]:[\\]+Users[\\]+[^\\"]+[\\]+AppData[\\]+Local(?=[\\/"]|$)/igm, '<local_appdata>')
		.replace(/[a-z]:[\\]+Users[\\]+[^\\"]+/ig, '<user_home>')
		.replace(/\b(?:sha256-)?[0-9a-f]{64}\b/g, '<hash>')
		.replace(/\b(?:sk|pk)-(?:live|test)?[A-Za-z0-9_-]{16,}\b/g, '<token>')
		.replace(/\bBearer\s+[A-Za-z0-9._~+/=-]{16,}/g, 'Bearer <token>');
}

/** 樣本收集狀態 (Sample State)：各 kind 的樣本列、觸發次數與窗口進度 */
interface ISampleState {
	/** 各 kind 樣本列：原始列與分析結果並存，累積不清除 */
	rows: Record<EnumOllamaLogKind, IOllamaLogRow[]>;
	/** 各 kind 觸發次數 (Trigger Count)：串流期間累計的列數 */
	counts: Record<EnumOllamaLogKind, number>;
	/** 各 kind 本窗口已收錄數 (Window Added)：每滿一輪觸發次數歸零重數 */
	windowAdded: Record<EnumOllamaLogKind, number>;
}

/**
 * 收錄樣本列並計算觸發次數：每種每窗口保留前 {@link __SAMPLE_LIMIT} 行；
 * 該 kind 每滿 {@link __SAMPLE_RESET_INTERVAL} 次觸發即重啟窗口（已收錄的樣本保留、不清除），
 * 使後續窗口的列得以加入，樣本分布於各區段、提升採樣多樣性 (Sampling Diversity)
 *
 * @param state - 各 kind 樣本收集狀態
 * @param kind - 格式別或 unsupported
 * @param row - 分析後的日誌列（內含原始列 raw）
 */
function pushSample(state: ISampleState, kind: EnumOllamaLogKind, row: IOllamaLogRow): void
{
	const bucket = state.rows[kind] ??= [];
	const count = (state.counts[kind] ?? 0) + 1;
	state.counts[kind] = count;

	/** 每滿一輪觸發次數即重啟窗口重數 50 筆，已加入的樣本不清除 */
	if (count % __SAMPLE_RESET_INTERVAL === 0)
	{
		state.windowAdded[kind] = 0;
	}

	const added = state.windowAdded[kind] ?? 0;
	if (added < __SAMPLE_LIMIT)
	{
		bucket.push(row);
		state.windowAdded[kind] = added + 1;
	}
}

async function main(): Promise<void>
{
	/** 各 kind 獨立的暫存集合：收集時依格式分類填入，不互相混雜 */
	const levels = new Set<string>();
	const attrKeys = new Set<string>();
	const sources = new Set<string>();
	const msgs = new Set<string>();
	const msgAttrKeys = new Map<string, Set<string>>();
	const methods = new Set<string>();
	const paths = new Set<string>();
	const statuses = new Set<string>();
	const prefixes = new Set<string>();
	const payloadKinds = new Set<string>();
	const groups = new Set<string>();
	const flags = new Set<string>();
	const kwargs = new Set<string>();
	const commits = new Set<string>();
	const compilers = new Set<string>();
	const platforms = new Set<string>();
	// const urls = new Set<string>();
	const deviceIds = new Set<string>();
	const deviceNames = new Set<string>();
	const paramKeys = new Set<string>();

	/**
	 * 續行延遲併入的表頭列：sampler params 參數與 device_info 裝置
	 * 於表頭列產出後才由續行補齊，留存參照供串流結束後收集
	 */
	const deferredPayloads: IOllamaLogLlamaRow[] = [];

	/** 未知格式別 (Unknown Kind) 暫存：收集期間留存，結束後統一回報 */
	const unknownKinds = new Set<EnumOllamaLogKind>();

	/** 各 kind 樣本收集狀態 (Sample State)：樣本列、觸發次數與窗口進度並存，含 unsupported */
	const sampleState: ISampleState = { rows: {} as any, counts: {} as any, windowAdded: {} as any };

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
				pushSample(sampleState, EnumOllamaLogKind.UNSUPPORTED, row);
				continue;
			}

			/** 樣本收錄與欄位收集同輪進行，原始列與分析結果一併留存 */
			pushSample(sampleState, row.kind, row);

			switch (row.kind)
			{
				case EnumOllamaLogKind.SLOG:
				{
					levels.add(row.level);
					sources.add(row.source);
					msgs.add(row.msg);

					/** 各 msg 攜帶的屬性鍵以 msg 為鍵彙整，供逐訊息比對其屬性結構 */
					let msgKeys = msgAttrKeys.get(row.msg);
					if (!msgKeys)
					{
						msgKeys = new Set<string>();
						msgAttrKeys.set(row.msg, msgKeys);
					}

					for (const key of Object.keys(row.attrs))
					{
						attrKeys.add(key);
						msgKeys.add(key);
					}
					break;
				}
				case EnumOllamaLogKind.GIN:
				{
					methods.add(row.method);
					paths.add(row.path);
					statuses.add(String(row.status));
					break;
				}
				case EnumOllamaLogKind.LLAMA:
				{
					prefixes.add(row.component.prefix);

					const payload = row.payload;

					/** 負載型別於列產出即已確定，可與分類同輪收集 */
					if (payload)
					{
						payloadKinds.add(payload.kind);

						switch (payload.kind)
						{
							case EnumOllamaLogLlamaPayloadKind.SYSTEM_INFO:
							{
								if (payload.group)
								{
									groups.add(payload.group);
								}

								for (const flag of Object.keys(payload.flags))
								{
									flags.add(flag);
								}
								break;
							}
							case EnumOllamaLogLlamaPayloadKind.TEMPLATE_KWARG:
							{
								kwargs.add(payload.kwarg);
								break;
							}
							case EnumOllamaLogLlamaPayloadKind.BUILD_INFO:
							{
								commits.add(payload.commit);
								compilers.add(payload.compiler);
								platforms.add(payload.platform);
								break;
							}
							// 監聽位址不收錄，原因見 ILogValueCache.llama.urls
							// case EnumOllamaLogLlamaPayloadKind.LISTENING:
							// {
							// 	urls.add(payload.url);
							// 	break;
							// }
							default:
							{
								break;
							}
						}
					}

					/** 參數與裝置由續行延遲併入，留存表頭列供串流結束後收集 */
					if (payload?.kind === EnumOllamaLogLlamaPayloadKind.SAMPLER_PARAMS
						|| payload?.kind === EnumOllamaLogLlamaPayloadKind.DEVICE_INFO)
					{
						deferredPayloads.push(row);
					}
					break;
				}
				case EnumOllamaLogKind.PARAMS:
				{
					for (const key of Object.keys(row.params))
					{
						paramKeys.add(key);
					}
					break;
				}
				default:
				{
					/**
					 * 未來新增格式別 (Kind) 而本腳本未同步更新時先留存，
					 * 待收集結束後統一以單次警告回報，避免逐列輸出造成大量雜訊
					 */
					unknownKinds.add((row as any).kind as EnumOllamaLogKind);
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
	 * 表頭負載的參數與裝置由續行延遲併入，串流結束後才齊全，
	 * 故自留存的表頭列統一收集
	 */
	for (const header of deferredPayloads)
	{
		const payload = header.payload;

		if (payload?.kind === EnumOllamaLogLlamaPayloadKind.SAMPLER_PARAMS)
		{
			for (const key of Object.keys(payload.params))
			{
				paramKeys.add(key);
			}
		}
		else if (payload?.kind === EnumOllamaLogLlamaPayloadKind.DEVICE_INFO)
		{
			for (const device of payload.devices)
			{
				deviceIds.add(device.id);
				deviceNames.add(device.name);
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

	/**
	 * 組裝以 kind 為頂層分類的快取結構（既有值 ∪ 本次收集值）；
	 * 已有列舉的欄位於此邊界收窄為列舉型別——
	 * 日誌出現未收錄值時，須先補上對應列舉成員再重新收集
	 */
	const cache: ILogValueCache = {
		slog: {
			levels: unionSorted(existing?.slog?.levels, levels) as EnumOllamaLogSlogLevel[],
			attrKeys: unionSorted(existing?.slog?.attrKeys, attrKeys) as EnumOllamaLogSlogAttrKey[],
			sources: unionSorted(existing?.slog?.sources, sources),
			msgs: unionSorted(existing?.slog?.msgs, msgs),
			msgAttrKeys: mergeMsgAttrKeys(existing?.slog?.msgAttrKeys, msgAttrKeys),
		},
		gin: {
			methods: unionSorted(existing?.gin?.methods, methods) as EnumOllamaLogGinMethod[],
			paths: unionSorted(existing?.gin?.paths, paths) as EnumOllamaLogGinPath[],
			statuses: unionSorted(existing?.gin?.statuses, statuses),
		},
		llama: {
			prefixes: unionSorted(existing?.llama?.prefixes, prefixes) as EnumOllamaLogLlamaPrefix[],
			payloadKinds: unionSorted(existing?.llama?.payloadKinds, payloadKinds) as EnumOllamaLogLlamaPayloadKind[],
			groups: unionSorted(existing?.llama?.groups, groups) as EnumOllamaLogSystemInfoGroup[],
			flags: unionSorted(existing?.llama?.flags, flags) as EnumOllamaLogSystemInfoFlag[],
			kwargs: unionSorted(existing?.llama?.kwargs, kwargs) as EnumOllamaLogTemplateKwarg[],
			commits: unionSorted(existing?.llama?.commits, commits),
			compilers: unionSorted(existing?.llama?.compilers, compilers),
			platforms: unionSorted(existing?.llama?.platforms, platforms),
			// urls: unionSorted(existing?.llama?.urls, urls),
			deviceIds: unionSorted(existing?.llama?.deviceIds, deviceIds) as EnumOllamaLogDeviceId[],
			deviceNames: unionSorted(existing?.llama?.deviceNames, deviceNames),
		},
		params: {
			keys: unionSorted(existing?.params?.keys, paramKeys) as EnumOllamaLogParamsKey[],
		},
	};

	mkdirSync(__TEST_CACHE, { recursive: true });
	writeFileSync(__CACHE_FILE, `${JSON.stringify(cache, null, '\t')}\n`, 'utf8');

	/**
	 * 各 kind 樣本各別寫入 temp 子資料夾：每 kind 一組 .log（原始列）與 .json（分析後結果），
	 * 內容為該 kind 各窗口累積收錄的樣本（未出現的 kind 則不產出檔案），
	 * 輸出前將使用者環境路徑與機密值替換為佔位符 (Placeholder)，防止意外洩漏
	 */
	mkdirSync(__SAMPLE_DIR, { recursive: true });
	for (const [kind, rows] of Object.entries(sampleState.rows))
	{
		/** 寫出前統一標準化，原始列與 JSON 兩種輸出皆不含使用者目錄與機密值 */
		const logText = normalizeSampleText(rows.map(row => row.raw).join('\n'));
		const jsonText = normalizeSampleText(JSON.stringify(rows, null, '\t'));

		writeFileSync(join(__SAMPLE_DIR, `${kind}.log`), `${logText}\n`, 'utf8');
		writeFileSync(join(__SAMPLE_DIR, `${kind}.json`), `${jsonText}\n`, 'utf8');
	}

	console.log(`log files: ${fileCount}`);
	console.log(`cache written: ${__CACHE_FILE}`);
	console.log(`samples written: ${__SAMPLE_DIR} (${Object.entries(sampleState.rows).map(([kind, rows]) => `${kind}=${rows.length}`).join(', ')})`);
	console.log(`sample counts: ${Object.entries(sampleState.counts).map(([kind, count]) => `${kind}=${count}`).join(', ')}`);
	console.log(`slog: ${cache.slog.levels.length} levels, ${cache.slog.attrKeys.length} attrKeys, ${cache.slog.sources.length} sources, ${cache.slog.msgs.length} msgs, ${Object.keys(cache.slog.msgAttrKeys).length} msgAttrKeys`);
	console.log(`gin: ${cache.gin.methods.length} methods, ${cache.gin.paths.length} paths, ${cache.gin.statuses.length} statuses`);
	console.log(`llama: ${cache.llama.prefixes.length} prefixes, ${cache.llama.payloadKinds.length} payloadKinds`);
	console.log(`llama payload: ${cache.llama.groups.length} groups, ${cache.llama.flags.length} flags, ${cache.llama.kwargs.length} kwargs, ${cache.llama.deviceIds.length} deviceIds, ${cache.llama.deviceNames.length} deviceNames, ${cache.llama.commits.length} commits, ${cache.llama.compilers.length} compilers, ${cache.llama.platforms.length} platforms`);
	console.log(`params: ${cache.params.keys.length} keys`);
}

void main();
