import {
	EnumOllamaLogKind,
	EnumOllamaLogLlamaPayloadKind,
	EnumOllamaLogMsgKind,
	IOllamaLogGinRow,
	IOllamaLogLlamaComponent,
	IOllamaLogLlamaPayload,
	IOllamaLogLlamaRow,
	IOllamaLogLlamaSlot,
	IOllamaLogParamsRow,
	IOllamaLogRow,
	IOllamaLogSlogMsgState,
	IOllamaLogSlogRow,
} from './log-row';
import { IValueOfSet, newReadonlySet } from '../types/types-helper';

/** slog 行開頭 (Head)：固定順序的 time= level= source= msg= 四個鍵 */
const SLOG_HEAD_PATTERN = /^time=(?<time>\S+)\s+level=(?<level>\S+)\s+source=(?<source>\S+)\s+msg=(?<msgToken>"(?:[^"\\]|\\.)*"|\S+)/;

/** slog 屬性 (Attribute)：key=value，value 可為引號包裹（內含空白）或連續非空白 */
const SLOG_ATTR_PATTERN = /(?<key>\w+)=(?<value>"(?:[^"\\]|\\.)*"|[^\s"]+)/g;

/** 狀態型的唯一骨架 (State)：僅 `鍵: 值` 形態，以第一個 `: ` 分隔 */
const SLOG_MSG_STATE_PATTERN = /^(?<key>.+?): (?<value>.+)$/;

/**
 * 訊息骨架 (Msg Skeleton)：依序比對，命中者產出訊息種類與狀態拆解——
 * 具名群組 key 為骨架固定文字（狀態型 `鍵: 值` 的 key 即訊息中的實際鍵）、
 * value 為可替換槽位；樣式型與狀態型皆產出 { key, value }，事件型與訊息型無拆解
 */
const SLOG_MSG_SKELETONS: ReadonlyArray<{
	/** 該骨架所屬的訊息種類 (Msg Kind) */
	kind: EnumOllamaLogMsgKind;
	/** 骨架模式：具名群組 key / value 分別擷取固定文字與可替換槽位 */
	pattern: RegExp;
}> = [
	/** 樣式型：`<模型> tool call parsing failed`，如 qwen / qwen3.5 */
	{ kind: EnumOllamaLogMsgKind.PATTERN, pattern: /^(?<value>.+) (?<key>tool call parsing failed)$/ },
	/** 樣式型：`waiting for llama-server to <動作>`，如 become available / start responding */
	{ kind: EnumOllamaLogMsgKind.PATTERN, pattern: /^(?<key>waiting for llama-server to) (?<value>.+)$/ },
	/** 樣式型：`discovering available <對象>...` */
	{ kind: EnumOllamaLogMsgKind.PATTERN, pattern: /^(?<key>discovering available) (?<value>.+)\.\.\.$/ },
	/** 樣式型：`<事件> in <時長> <單位>`，如 llama-server started in 21.37 seconds */
	{ kind: EnumOllamaLogMsgKind.PATTERN, pattern: /^(?<key>llama-server started in) (?<value>\d+(?:\.\d+)? \w+)$/ },
	/** 樣式型：`Listening on <位址> (version <版本>)`，位址與版本為槽位 */
	{ kind: EnumOllamaLogMsgKind.PATTERN, pattern: /^(?<key>Listening on) (?<value>.+)$/ },
	/** 狀態型：僅 `鍵: 值` 形態，key 即訊息中的實際鍵，值可為布林、數值或狀態描述 */
	{ kind: EnumOllamaLogMsgKind.STATE, pattern: SLOG_MSG_STATE_PATTERN },
];

/** 監聽事件型 subject 的已知訊息 (Subject Msgs)：事件主題為固定名稱、本身不含可替換字詞 */
const SLOG_SUBJECT_MSGS = newReadonlySet([
	'gpu memory',
	'inference compute',
	'loaded runners',
	'loading model via llama-server',
	'model recommendations cache sleep scheduled',
	'server config',
	'starting llama-server',
	'system memory',
	'template selection',
	'using llama-server for model',
	'vram-based default context',
] as const);

export type ISlogSubjectMsg = IValueOfSet<typeof SLOG_SUBJECT_MSGS>;

/**
 * 解析訊息種類與狀態拆解 (Msg Kind & State)：依骨架順序比對，
 * 命中者回傳種類與 key/value；無骨架命中時以已知事件主題集合判定，
 * 皆不符者為訊息型且無拆解
 *
 * @param msg - 跳脫已還原的訊息原文
 * @returns 訊息種類與可選的狀態拆解
 */
function resolveSlogMsg(msg: string): { kind: EnumOllamaLogMsgKind, msgState?: IOllamaLogSlogMsgState }
{
	for (const skeleton of SLOG_MSG_SKELETONS)
	{
		const groups = skeleton.pattern.exec(msg)?.groups;
		if (groups)
		{
			return {
				kind: skeleton.kind,
				msgState: {
					key: groups['key'],
					value: groups['value'],
				},
			};
		}
	}

	if (SLOG_SUBJECT_MSGS.has(msg as any))
	{
		return { kind: EnumOllamaLogMsgKind.SUBJECT };
	}

	return { kind: EnumOllamaLogMsgKind.MESSAGE };
}

/** GIN 存取日誌 (Access Log)：[GIN] 日期 - 時間 | 狀態碼 | 延遲 | 用戶端 | 方法 路徑 */
const GIN_PATTERN = /^\[GIN\]\s+(?<date>\S+)\s+-\s+(?<time>\S+)\s+\|\s+(?<status>\d+)\s+\|\s+(?<latency>\S+)\s+\|\s+(?<client>\S+)\s+\|\s+(?<method>\S+)\s+"(?<path>[^"]*)"\s*$/;

/** llama.cpp 輸出行：小寫開頭的元件前綴 (Prefix，如 operator() 這類函式名可帶尾隨括號) + 冒號 + 訊息 */
const LLAMA_PATTERN = /^(?<prefix>[a-z][a-z0-9_]*(?:\(\))?(?:[ \t]+[a-z_][\w()]*)*)\s*:\s?(?<message>.*)$/;

/** slot 列訊息表頭 (Header)：id N | task M | 訊息本文 */
const LLAMA_SLOT_HEADER_PATTERN = /^\s*id\s+(?<slotId>\d+)\s+\|\s*task\s+(?<taskId>-?\d+)\s+\|/;

/** print_timing 的 prompt processing 進度訊息 (Prompt Processing) */
const LLAMA_PROMPT_PROCESSING_PATTERN = /^prompt processing, n_tokens =\s*(?<nTokens>\d+), progress = (?<progress>\d+(?:\.\d+)?), t =\s*(?<seconds>\d+(?:\.\d+)?) s \/ (?<tokensPerSecond>\d+(?:\.\d+)?) tokens per second$/;

/** operator() 的快取命中訊息 (Cached Tokens) */
const LLAMA_CACHED_TOKENS_PATTERN = /^cached n_tokens = (?<cachedTokens>\d+), memory_seq_rm \[(?<from>\d+), (?<to>end|\d+)\)$/;

/** graph reallocation 重配置訊息 (Graph Realloc) */
const LLAMA_GRAPH_REALLOC_PATTERN = /^graph reallocation: nodes = (?<nodes>\d+) \(changed = (?<changed>\d+)\), splits = (?<splits>\d+), n_same = (?<nSame>\d+), n_diff = (?<nDiff>\d+)$/;

/** operator() 建立 indexer KV cache 的大小訊息 (Indexer KV Cache) */
const LLAMA_INDEXER_KV_CACHE_PATTERN = /^creating indexer KV cache, size = (?<size>\d+) cells$/;

/** common_params_print_info 的建置資訊 (Build Info) */
const LLAMA_BUILD_INFO_PATTERN = /^common_params_print_info: build (?<build>\d+) \((?<commit>[0-9a-fA-F]+)\) with (?<compiler>.+?) for (?<platform>.+)$/;

/** common_params_print_info 的日誌冗長度 (Verbosity)：行尾的 CLI 提示不屬結構化欄位 */
const LLAMA_VERBOSITY_PATTERN = /^common_params_print_info: verbosity = (?<verbosity>\d+)/;

/** device_info 區塊表頭 (Device Info)：裝置不在本列，由後續續行併入 */
const LLAMA_DEVICE_INFO_HEADER_PATTERN = /^device_info:$/;

/** device_info 區塊的裝置列 (Device)：`- 識別 : 名稱 (總量 MiB, 可用 MiB free)` */
const LLAMA_DEVICE_PATTERN = /^\s*-\s+(?<id>\S+)\s*:\s*(?<name>.+?)\s+\((?<memoryTotal>\d+) MiB, (?<memoryFree>\d+) MiB free\)$/;

/** system_info 的系統與指令集資訊 (System Info)：豎線前為執行緒數，其後為旗標區 */
const LLAMA_SYSTEM_INFO_PATTERN = /^system_info: n_threads = (?<nThreads>\d+) \(n_threads_batch = (?<nThreadsBatch>\d+)\) \/ (?<nThreadsTotal>\d+) \| (?<tail>.+)$/;

/** 旗標區首段的群組前綴 (Group Prefix)：`群組 : 旗標` 表示該旗標所屬群組 */
const SYSTEM_INFO_GROUP_PATTERN = /^(?<group>[^\s:]+)\s*:\s*(?<flag>\S+)$/;

/** init 的 chat template 設定 (Chat Template) */
const LLAMA_CHAT_TEMPLATE_PATTERN = /^init: chat template, thinking = (?<thinking>\d+)$/;

/** template 的 kwarg 支援狀態 (Template Kwarg)：`名稱 kwarg: [not ]supported by template` */
const LLAMA_TEMPLATE_KWARG_PATTERN = /^(?<kwarg>[a-z_][a-z0-9_]*) kwarg: (?<negated>not )?supported by template$/;

/** server 模型載入完成 (Model Loaded) */
const LLAMA_MODEL_LOADED_PATTERN = /^model loaded$/;

/** server 監聽位址 (Listening) */
const LLAMA_LISTENING_PATTERN = /^listening on (?<url>\S+)$/;

/** slots 全數閒置 (Slots Idle) */
const LLAMA_SLOTS_IDLE_PATTERN = /^all slots are idle$/;

/** 縮排數值參數續行 (Params)：縮排開頭，key = 數值以 ", " 相連 */
const PARAMS_LINE_PATTERN = /^[ \t]+(?<pairs>(?:[a-z_][a-z0-9_]* = -?\d+(?:\.\d+)?)(?:, [a-z_][a-z0-9_]* = -?\d+(?:\.\d+)?)*)\s*$/;

/** sampler 參數區塊表頭 (Sampler Params)：訊息本文僅此標題，參數由續行併入 */
const LLAMA_SAMPLER_PARAMS_PATTERN = /^sampler params:\s*$/;

/** slog 引號值的跳脫對照 (Escape Map)：還原 Go slog 輸出的轉義序列 */
const SLOG_UNESCAPE_MAP: Record<string, string> = {
	'"': '"',
	'\\': '\\',
	n: '\n',
	r: '\r',
	t: '\t',
};

/**
 * 剝除 slog 值的引號並還原跳脫 (Unescape)；裸值原樣回傳
 *
 * @param value - 引號包裹或裸寫的屬性值
 * @returns 還原後的值
 */
function unquoteSlogValue(value: string): string
{
	/**
	 * 以成對引號判定引號值：開頭為引號但結尾缺引號者屬未完整輸出的行，
	 * 保留原樣避免誤刪尾字元
	 */
	if (value.length >= 2 && value.startsWith('"') && value.endsWith('"'))
	{
		return value.slice(1, -1).replace(/\\(["\\nrt])/g, (_, char: string) => SLOG_UNESCAPE_MAP[char]);
	}

	return value;
}

/**
 * 解析 Ollama slog 結構化日誌行 (Structured Log Line)
 *
 * @param input - 單行日誌文字
 * @returns slog 列；開頭不符時回傳 undefined
 */
function parseSlogRow(input: string): IOllamaLogSlogRow | undefined
{
	const head = SLOG_HEAD_PATTERN.exec(input);
	if (!head?.groups)
	{
		return undefined;
	}

	const { time, level, source, msgToken } = head.groups;

	/**
	 * 屬性位於 msg 之後：自開頭比對結束處向後掃描，
	 * 重複 key 以後出現者為準（與 slog 輸出順序一致）
	 */
	const attrs: Record<string, string> = {};
	for (const match of input.slice(head[0].length).matchAll(SLOG_ATTR_PATTERN))
	{
		const groups = match.groups!;
		attrs[groups['key']] = unquoteSlogValue(groups['value']);
	}

	const msg = unquoteSlogValue(msgToken);

	/** 樣式型與狀態型產出 key/value 拆解，事件型與訊息型僅有種類 */
	const { kind: msgKind, msgState } = resolveSlogMsg(msg);

	return {
		supported: true,
		kind: EnumOllamaLogKind.SLOG,
		raw: input,
		time,
		level,
		source,
		msg,
		msgKind,
		...(msgState && { msgState }),
		attrs,
	};
}

/**
 * 解析 GIN 存取日誌行 (Access Log Line)
 *
 * @param input - 單行日誌文字
 * @returns GIN 列；開頭不符時回傳 undefined
 */
function parseGinRow(input: string): IOllamaLogGinRow | undefined
{
	const matched = GIN_PATTERN.exec(input);
	if (!matched?.groups)
	{
		return undefined;
	}

	const { date, time, status, latency, client, method, path } = matched.groups;

	return {
		supported: true,
		kind: EnumOllamaLogKind.GIN,
		raw: input,
		date,
		time,
		status: Number(status),
		latency,
		client,
		method,
		path,
	};
}

/**
 * 解析 system_info 的旗標區段 (Feature Flags)
 *
 * 豎線分隔的段落形如 `旗標 = 值`，首段可帶 `群組 : ` 前綴標示所屬群組；
 * 末段豎線後為空字串，不含 ` = ` 者略過
 *
 * @param tail - 豎線後的旗標原文
 * @returns 群組名與旗標鍵值；未標示群組時 group 為 undefined
 */
function parseSystemInfoFlags(tail: string): { group?: string, flags: Record<string, number> }
{
	const flags: Record<string, number> = {};
	let group: string | undefined;

	for (const segment of tail.split('|'))
	{
		const pair = segment.trim();
		const separatorIndex = pair.lastIndexOf(' = ');
		if (separatorIndex === -1)
		{
			continue;
		}

		const value = Number(pair.slice(separatorIndex + 3));
		const key = pair.slice(0, separatorIndex);

		/** 首段的 `群組 : 旗標` 拆出群組名，其餘段落直接以旗標名為鍵 */
		const groupMatch = SYSTEM_INFO_GROUP_PATTERN.exec(key);
		if (groupMatch?.groups)
		{
			group = groupMatch.groups['group'];
			flags[groupMatch.groups['flag']] = value;
			continue;
		}

		flags[key] = value;
	}

	return { group, flags };
}

/**
 * 解析已知訊息型別的結構化負載 (Payload)
 *
 * 依訊息本文比對已知格式，皆不符者回傳 undefined，
 * 使未辨識的訊息仍完整保留於 message 原文
 *
 * @param body - 剝除 slot 表頭後的訊息本文
 * @returns 結構化負載；未辨識時 undefined
 */
function parseLlamaPayload(body: string): IOllamaLogLlamaPayload | undefined
{
	const promptProcessing = LLAMA_PROMPT_PROCESSING_PATTERN.exec(body)?.groups;
	if (promptProcessing)
	{
		return {
			kind: EnumOllamaLogLlamaPayloadKind.PROMPT_PROCESSING,
			nTokens: Number(promptProcessing['nTokens']),
			progress: Number(promptProcessing['progress']),
			seconds: Number(promptProcessing['seconds']),
			tokensPerSecond: Number(promptProcessing['tokensPerSecond']),
		};
	}

	const cachedTokens = LLAMA_CACHED_TOKENS_PATTERN.exec(body)?.groups;
	if (cachedTokens)
	{
		const to = cachedTokens['to'];

		return {
			kind: EnumOllamaLogLlamaPayloadKind.CACHED_TOKENS,
			cachedTokens: Number(cachedTokens['cachedTokens']),
			memorySeqRm: {
				from: Number(cachedTokens['from']),
				/** llama.cpp 以 end 表示至序列尾，其餘為數值位置 */
				to: to === 'end' ? to : Number(to),
			},
		};
	}

	const graphRealloc = LLAMA_GRAPH_REALLOC_PATTERN.exec(body)?.groups;
	if (graphRealloc)
	{
		return {
			kind: EnumOllamaLogLlamaPayloadKind.GRAPH_REALLOC,
			nodes: Number(graphRealloc['nodes']),
			changed: Number(graphRealloc['changed']),
			splits: Number(graphRealloc['splits']),
			nSame: Number(graphRealloc['nSame']),
			nDiff: Number(graphRealloc['nDiff']),
		};
	}

	const indexerKvCache = LLAMA_INDEXER_KV_CACHE_PATTERN.exec(body)?.groups;
	if (indexerKvCache)
	{
		return {
			kind: EnumOllamaLogLlamaPayloadKind.INDEXER_KV_CACHE,
			size: Number(indexerKvCache['size']),
		};
	}

	const buildInfo = LLAMA_BUILD_INFO_PATTERN.exec(body)?.groups;
	if (buildInfo)
	{
		return {
			kind: EnumOllamaLogLlamaPayloadKind.BUILD_INFO,
			build: Number(buildInfo['build']),
			commit: buildInfo['commit'],
			compiler: buildInfo['compiler'],
			platform: buildInfo['platform'],
		};
	}

	const verbosity = LLAMA_VERBOSITY_PATTERN.exec(body)?.groups;
	if (verbosity)
	{
		return {
			kind: EnumOllamaLogLlamaPayloadKind.VERBOSITY,
			verbosity: Number(verbosity['verbosity']),
		};
	}

	/** device_info 區塊表頭：裝置不在本列，由後續續行併入負載 */
	if (LLAMA_DEVICE_INFO_HEADER_PATTERN.test(body))
	{
		return {
			kind: EnumOllamaLogLlamaPayloadKind.DEVICE_INFO,
			devices: [],
		};
	}

	const device = LLAMA_DEVICE_PATTERN.exec(body)?.groups;
	if (device)
	{
		return {
			kind: EnumOllamaLogLlamaPayloadKind.DEVICE_INFO,
			devices: [{
				id: device['id'],
				name: device['name'],
				memoryTotal: Number(device['memoryTotal']),
				memoryFree: Number(device['memoryFree']),
			}],
		};
	}

	const systemInfo = LLAMA_SYSTEM_INFO_PATTERN.exec(body)?.groups;
	if (systemInfo)
	{
		const { group, flags } = parseSystemInfoFlags(systemInfo['tail']);

		return {
			kind: EnumOllamaLogLlamaPayloadKind.SYSTEM_INFO,
			nThreads: Number(systemInfo['nThreads']),
			nThreadsBatch: Number(systemInfo['nThreadsBatch']),
			nThreadsTotal: Number(systemInfo['nThreadsTotal']),
			/** 來源日誌未標示群組前綴時省略 group */
			...(group !== undefined && { group }),
			flags,
		};
	}

	const chatTemplate = LLAMA_CHAT_TEMPLATE_PATTERN.exec(body)?.groups;
	if (chatTemplate)
	{
		return {
			kind: EnumOllamaLogLlamaPayloadKind.CHAT_TEMPLATE,
			thinking: Number(chatTemplate['thinking']),
		};
	}

	const templateKwarg = LLAMA_TEMPLATE_KWARG_PATTERN.exec(body)?.groups;
	if (templateKwarg)
	{
		return {
			kind: EnumOllamaLogLlamaPayloadKind.TEMPLATE_KWARG,
			kwarg: templateKwarg['kwarg'],
			/** 缺 `not ` 前綴即為受 template 支援 */
			supported: templateKwarg['negated'] === undefined,
		};
	}

	/** 模型載入與 slots 閒置事件無附加欄位，以負載型別標示事件供分類統計 */
	if (LLAMA_MODEL_LOADED_PATTERN.test(body))
	{
		return {
			kind: EnumOllamaLogLlamaPayloadKind.MODEL_LOADED,
		};
	}

	const listening = LLAMA_LISTENING_PATTERN.exec(body)?.groups;
	if (listening)
	{
		return {
			kind: EnumOllamaLogLlamaPayloadKind.LISTENING,
			url: listening['url'],
		};
	}

	if (LLAMA_SLOTS_IDLE_PATTERN.test(body))
	{
		return {
			kind: EnumOllamaLogLlamaPayloadKind.SLOTS_IDLE,
		};
	}

	/** sampler 參數區塊表頭：參數不在本列，由後續續行併入負載 */
	if (LLAMA_SAMPLER_PARAMS_PATTERN.test(body))
	{
		return {
			kind: EnumOllamaLogLlamaPayloadKind.SAMPLER_PARAMS,
			params: {},
		};
	}

	return undefined;
}

/**
 * 解析 llama.cpp 伺服器輸出行 (Server Output Line)
 *
 * @param input - 單行日誌文字
 * @returns llama 列；不符前綴格式時回傳 undefined
 */
function parseLlamaRow(input: string): IOllamaLogLlamaRow | undefined
{
	const matched = LLAMA_PATTERN.exec(input);
	if (!matched?.groups)
	{
		return undefined;
	}

	const { prefix: rawPrefix, message } = matched.groups;

	/** 前綴內連續空白為對齊排版，正規化為單空格作為分組鍵 */
	const prefix = rawPrefix.replace(/[ \t]+/g, ' ');

	/** 兩段前綴為 category + function，單段前綴僅有 function */
	const categoryIndex = prefix.indexOf(' ');
	const component: IOllamaLogLlamaComponent = {
		prefix,
		category: categoryIndex === -1 ? undefined : prefix.slice(0, categoryIndex),
		function: categoryIndex === -1 ? prefix : prefix.slice(categoryIndex + 1),
	};

	/** slot 表頭的 id / task 建為子物件；無表頭時省略，message 保留原文不變 */
	const headerMatch = LLAMA_SLOT_HEADER_PATTERN.exec(message);
	const header = headerMatch?.groups;
	const slot: IOllamaLogLlamaSlot | undefined = header
		? { id: Number(header['slotId']), task: Number(header['taskId']) }
		: undefined;

	/** 負載以剝除表頭後的訊息本文辨識，message 仍保留含表頭的原文 */
	const body = headerMatch ? message.slice(headerMatch[0].length).trimStart() : message;

	return {
		supported: true,
		kind: EnumOllamaLogKind.LLAMA,
		raw: input,
		component,
		slot,
		payload: parseLlamaPayload(body),
		message,
	};
}

/**
 * 解析縮排 key = value 續行的參數表 (Params)
 *
 * 兼作續行判定：不符格式回傳 undefined；
 * 載入器 (Loader) 據此將續行併入所屬 sampler params 表頭列
 *
 * @param input - 單行日誌文字
 * @returns 參數鍵值；不符續行格式時 undefined
 */
export function parseOllamaLogParams(input: string): Record<string, number> | undefined
{
	const matched = PARAMS_LINE_PATTERN.exec(input);
	if (!matched?.groups)
	{
		return undefined;
	}

	/** 逐對拆解 key = value 並轉為數值，作為可分組分析的參數表 */
	const params: Record<string, number> = {};
	for (const pair of matched.groups['pairs'].split(', '))
	{
		const separatorIndex = pair.indexOf(' = ');
		params[pair.slice(0, separatorIndex)] = Number(pair.slice(separatorIndex + 3));
	}

	return params;
}

/**
 * 解析縮排數值參數續行 (Params Row)：僅脫離表頭的孤行才產出獨立列
 *
 * @param input - 單行日誌文字
 * @returns params 列；不符 key = 數值格式時回傳 undefined
 */
function parseParamsRow(input: string): IOllamaLogParamsRow | undefined
{
	const params = parseOllamaLogParams(input);
	if (!params)
	{
		return undefined;
	}

	return {
		supported: true,
		kind: EnumOllamaLogKind.PARAMS,
		raw: input,
		params,
	};
}

/**
 * 解析單行 Ollama 日誌為日誌列 (Log Row)
 *
 * 依序嘗試四種已支援格式（slog → GIN → llama.cpp → 縮排參數），皆不符者保留原始行並標記尚未支援，
 * 使未解析內容可被辨識且不遺失原文
 *
 * @param input - 單行日誌文字
 * @returns 已支援的結構化列，或尚未支援的原始列
 */
export function parseOllamaLogLine(input: string): IOllamaLogRow
{
	const slogRow = parseSlogRow(input);
	if (slogRow)
	{
		return slogRow;
	}

	const ginRow = parseGinRow(input);
	if (ginRow)
	{
		return ginRow;
	}

	const llamaRow = parseLlamaRow(input);
	if (llamaRow)
	{
		return llamaRow;
	}

	const paramsRow = parseParamsRow(input);
	if (paramsRow)
	{
		return paramsRow;
	}

	return {
		supported: false,
		kind: EnumOllamaLogKind.UNSUPPORTED,
		raw: input,
	};
}
