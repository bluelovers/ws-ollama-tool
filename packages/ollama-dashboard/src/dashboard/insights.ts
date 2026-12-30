import {
	EnumOllamaLogKind,
	EnumOllamaLogLlamaPayloadKind,
	type IOllamaLogLlamaBuildInfoPayload,
	type IOllamaLogLlamaDevice,
	type IOllamaLogLlamaRow,
	type IOllamaLogLlamaSystemInfoPayload,
	type IOllamaLogRow,
} from 'ollama-log-parser/lib/log-row';
import { parseLatencyMs } from '../utils/latency';

/** 計數表 (Count Map)：鍵 (Key) → 出現次數 (Count) */
export type ICountMap = Record<string, number>;

/** 計數項目 (Count Entry)：計數表排序後的單筆鍵值 */
export interface ICountEntry
{
	/** 計數鍵 (Key)，如狀態碼、端點或來源 */
	key: string;
	/** 出現次數 (Count) */
	count: number;
}

/** 日誌洞察 (Log Insights)：由串流日誌列累積的結構化統計 */
export interface ILogInsights
{
	/** slog 層級分佈 (Level Counts)，如 INFO / WARN */
	levels: ICountMap;
	/** slog 來源熱點 (Source Counts)，如 routes.go:2533 */
	sources: ICountMap;
	/** slog 訊息彙總 (Message Counts) */
	messages: ICountMap;
	/** slog 屬性鍵頻率 (Attribute Key Counts)：僅計鍵不計值，避免高基數失控 */
	attrKeys: ICountMap;
	/** 請求端點計數 (Endpoint Counts)，key 為 "METHOD /path" */
	endpoints: ICountMap;
	/** 用戶端位址計數 (Client Counts) */
	clients: ICountMap;
	/** 延遲樣本數 (Latency Samples)：格式可解析者才計入 */
	latencyCount: number;
	/** 延遲總和 (Latency Total)，單位毫秒 (ms) */
	latencyTotalMs: number;
	/** 最大延遲 (Latency Max)，單位毫秒 (ms) */
	latencyMaxMs: number;
	/** llama.cpp 元件前綴計數 (Component Counts) */
	components: ICountMap;
	/** slot 活動計數 (Slot Counts)，key 為槽位編號 (Slot Id) */
	slots: ICountMap;
	/** 提問處理批數 (Prompt Batches) */
	promptBatches: number;
	/** 提問處理 token 總計 (Prompt Tokens Total) */
	promptTokens: number;
	/** 提問處理耗時總計 (Prompt Seconds Total)，單位秒 (s) */
	promptSeconds: number;
	/** 最近一批提問速率 (Latest Prompt Rate)，單位 tokens per second */
	promptRateLatest: number;
	/** 快取命中事件數 (Cached Events) */
	cachedEvents: number;
	/** 最近記憶體序列移除起點 (Latest Memory Seq Rm From) */
	memorySeqFrom?: number;
	/** 最近記憶體序列移除終點 (Latest Memory Seq Rm To)：end 或數值 */
	memorySeqTo?: number | 'end';
	/** 最近圖重配置節點數 (Latest Graph Realloc Nodes) */
	graphNodes?: number;
	/** 最近圖重配置分割數 (Latest Graph Realloc Splits) */
	graphSplits?: number;
	/** 採樣參數 (Sampling Params)：最近一次參數區塊的合併結果，後寫入者覆蓋 */
	params: Record<string, number>;
	/** 建置資訊 (Build Info)：伺服器建置時寫入一次 */
	build?: Omit<IOllamaLogLlamaBuildInfoPayload, 'kind'>;
	/** 裝置容量 (Devices)：裝置 id → 識別與記憶體，於啟動時逐列併入 */
	devices: Record<string, IOllamaLogLlamaDevice>;
	/** 系統與指令集資訊 (System Info)：啟動時寫入一次 */
	system?: Omit<IOllamaLogLlamaSystemInfoPayload, 'kind'>;
	/** 監聽位址 (Listening Url)：server 監聽就緒時寫入 */
	listeningUrl?: string;
	/** 日誌冗長度 (Verbosity)：對應 -lv CLI 參數 */
	verbosity?: number;
	/** Chat template thinking 標記 (Thinking Flag)，0 或 1 */
	thinking?: number;
	/** Template kwarg 支援狀態 (Template Kwarg Support)：名稱 → 是否受支援 */
	templateKwargs: Record<string, boolean>;
	/** 模型載入事件數 (Model Loaded Events) */
	modelLoaded: number;
	/** slots 全數閒置事件數 (Slots Idle Events) */
	slotsIdle: number;
	/** 最新 indexer KV cache 大小 (Latest Indexer KV Size)，單位 cells */
	indexerKvCells?: number;
	/** 未支援列計數 (Unsupported Rows) */
	unsupported: number;
	/** 參數續行列計數 (Params Rows) */
	paramsRows: number;
}

/** 參數建議嚴重度 (Rule Severity)：info 為提示、warn 為需留意 */
export enum EnumRuleSeverity
{
	info = 'info',
	warn = 'warn',
}

/** 參數建議規則 (Param Rule)：僅列可由採樣參數 (Sampling Params) 推導者 */
export enum EnumParamRule
{
	/** 貪婪採樣 (Greedy Sampling)：temperature 為 0 */
	tempZero = 'tempZero',
	/** 溫度過高 (High Temperature)：分布過度平坦 */
	tempHigh = 'tempHigh',
	/** 重複懲罰過強 (Aggressive Repeat Penalty)：易破壞結構化輸出 */
	repeatHigh = 'repeatHigh',
	/** Mirostat 採樣器生效 (Mirostat Active)：top_p / top_k 被忽略 */
	mirostat = 'mirostat',
	/** DRY 反重複生效 (DRY Active)：dry_multiplier 大於 0 */
	dry = 'dry',
}

/** 參數建議 (Param Rule)：規則識別、嚴重度與觸發值 */
export interface IParamRule
{
	/** 規則 (Rule) */
	rule: EnumParamRule;
	/** 嚴重度 (Severity) */
	severity: EnumRuleSeverity;
	/** 觸發值 (Trigger Value)：觸發該規則的參數值 */
	value: number;
}

/** 貪婪採樣溫度 (Greedy Temperature)：等於此值時每步僅取最高機率 token */
const __TEMP_GREEDY = 0;
/** 過高溫度門檻 (High Temperature Threshold)：超過此值分布過度平坦 */
const __TEMP_HIGH = 1.5;
/** 過強重複懲罰門檻 (Repeat Penalty Threshold)：超過此值易破壞結構化輸出 */
const __REPEAT_PENALTY_HIGH = 1.3;
/** Mirostat 關閉值 (Mirostat Off)：等於此值表示未啟用 Mirostat 採樣器 */
const __MIROSTAT_OFF = 0;
/** DRY 關閉值 (DRY Off)：等於此值表示未啟用 DRY 反重複 */
const __DRY_OFF = 0;

/**
 * 建立空白日誌洞察 (Empty Insights)：所有計數歸零、計數表為空
 *
 * @returns 空白洞察 (Empty Insights)
 */
export function createEmptyInsights(): ILogInsights
{
	return {
		levels: {},
		sources: {},
		messages: {},
		attrKeys: {},
		endpoints: {},
		clients: {},
		latencyCount: 0,
		latencyTotalMs: 0,
		latencyMaxMs: 0,
		components: {},
		slots: {},
		promptBatches: 0,
		promptTokens: 0,
		promptSeconds: 0,
		promptRateLatest: 0,
		cachedEvents: 0,
		params: {},
		devices: {},
		templateKwargs: {},
		modelLoaded: 0,
		slotsIdle: 0,
		unsupported: 0,
		paramsRows: 0,
	};
}

/**
 * 計數加一 (Bump Count)
 *
 * @param map - 計數表 (Count Map)
 * @param key - 計數鍵 (Key)
 */
function bump(map: ICountMap, key: string): void
{
	map[key] = (map[key] ?? 0) + 1;
}

/**
 * 併入參數鍵值 (Merge Params)：後寫入者覆蓋，
 * 使參數表反映最近一次參數區塊的值
 *
 * @param target - 目標參數表 (Target Params)
 * @param source - 來源參數表 (Source Params)
 */
function mergeParams(target: Record<string, number>, source: Record<string, number>): void
{
	for (const [key, value] of Object.entries(source))
	{
		target[key] = value;
	}
}

/**
 * 累積 llama.cpp 訊息負載 (Payload)：僅已辨識負載更新對應統計
 *
 * @param insights - 洞察累積器 (Accumulator)，原地更新
 * @param payload - 訊息負載 (Payload)，未辨識時為 undefined
 */
function accumulateLlamaPayload(insights: ILogInsights, payload: IOllamaLogLlamaRow['payload']): void
{
	switch (payload?.kind)
	{
		case EnumOllamaLogLlamaPayloadKind.PROMPT_PROCESSING:
			insights.promptBatches += 1;
			insights.promptTokens += payload.nTokens;
			insights.promptSeconds += payload.seconds;
			insights.promptRateLatest = payload.tokensPerSecond;
			break;
		case EnumOllamaLogLlamaPayloadKind.CACHED_TOKENS:
			insights.cachedEvents += 1;
			/** 欄位逐一寫入標量，避免整件替換觸發 store 的不可變更新警告 */
			insights.memorySeqFrom = payload.memorySeqRm.from;
			insights.memorySeqTo = payload.memorySeqRm.to;
			break;
		case EnumOllamaLogLlamaPayloadKind.GRAPH_REALLOC:
			insights.graphNodes = payload.nodes;
			insights.graphSplits = payload.splits;
			break;
		case EnumOllamaLogLlamaPayloadKind.SAMPLER_PARAMS:
			/** 表頭列 (Header) 解析時參數為空，實際值由續行列併入 */
			mergeParams(insights.params, payload.params);
			break;
		case EnumOllamaLogLlamaPayloadKind.BUILD_INFO:
			/** 建置資訊 (Build Info) 於啟動時寫入一次，保留完整欄位供面板格式化 */
			insights.build = {
				build: payload.build,
				commit: payload.commit,
				compiler: payload.compiler,
				platform: payload.platform,
			};
			break;
		case EnumOllamaLogLlamaPayloadKind.DEVICE_INFO:
			/** 表頭列裝置為空，續行逐列帶入單一裝置，以 id 累加成裝置表 */
			for (const device of payload.devices)
			{
				insights.devices[device.id] = device;
			}
			break;
		case EnumOllamaLogLlamaPayloadKind.SYSTEM_INFO:
			insights.system = {
				nThreads: payload.nThreads,
				nThreadsBatch: payload.nThreadsBatch,
				nThreadsTotal: payload.nThreadsTotal,
				group: payload.group,
				flags: payload.flags,
			};
			break;
		case EnumOllamaLogLlamaPayloadKind.LISTENING:
			insights.listeningUrl = payload.url;
			break;
		case EnumOllamaLogLlamaPayloadKind.VERBOSITY:
			insights.verbosity = payload.verbosity;
			break;
		case EnumOllamaLogLlamaPayloadKind.CHAT_TEMPLATE:
			insights.thinking = payload.thinking;
			break;
		case EnumOllamaLogLlamaPayloadKind.TEMPLATE_KWARG:
			insights.templateKwargs[payload.kwarg] = payload.supported;
			break;
		case EnumOllamaLogLlamaPayloadKind.MODEL_LOADED:
			insights.modelLoaded += 1;
			break;
		case EnumOllamaLogLlamaPayloadKind.SLOTS_IDLE:
			insights.slotsIdle += 1;
			break;
		case EnumOllamaLogLlamaPayloadKind.INDEXER_KV_CACHE:
			insights.indexerKvCells = payload.size;
			break;
		default:
			/** 未辨識負載無對應統計 */
			break;
	}
}

/**
 * 累積單一日誌列至洞察 (Accumulate Insights)：依格式 (Kind) 分流統計，
 * PARAMS 續行列併入參數表、未支援列 (Unsupported) 僅計數
 *
 * @param insights - 洞察累積器 (Accumulator)，原地更新
 * @param row - 日誌列 (Log Row)
 */
export function accumulateInsights(insights: ILogInsights, row: IOllamaLogRow): void
{
	switch (row.kind)
	{
		case EnumOllamaLogKind.SLOG:
			bump(insights.levels, row.level);
			bump(insights.sources, row.source);
			bump(insights.messages, row.msg);
			/**
			 * 屬性 (Attrs) 僅統計鍵頻率：屬性值任意且可能含高基數，
			 * 逐值彙總會使計數表失控
			 */
			for (const key of Object.keys(row.attrs))
			{
				bump(insights.attrKeys, key);
			}
			break;
		case EnumOllamaLogKind.GIN:
		{
			bump(insights.endpoints, `${row.method} ${row.path}`);
			bump(insights.clients, row.client);
			const latencyMs = parseLatencyMs(row.latency);
			/** 延遲格式無法解析時略過，避免以 0 值拉低平均 */
			if (latencyMs !== null)
			{
				insights.latencyCount += 1;
				insights.latencyTotalMs += latencyMs;
				insights.latencyMaxMs = Math.max(insights.latencyMaxMs, latencyMs);
			}
			break;
		}
		case EnumOllamaLogKind.LLAMA:
			bump(insights.components, row.component.prefix);
			/** slot 表頭 (Slot Header) 僅部分列具備，缺省時不計入活動量 */
			if (row.slot)
			{
				bump(insights.slots, String(row.slot.id));
			}
			accumulateLlamaPayload(insights, row.payload);
			break;
		case EnumOllamaLogKind.PARAMS:
			mergeParams(insights.params, row.params);
			insights.paramsRows += 1;
			break;
		default:
			insights.unsupported += 1;
			break;
	}
}

/**
 * 取計數表前 N 項 (Top Entries)：依次數由高至低排序，
 * 同次數時依鍵名排序以保持顯示穩定
 *
 * @param map - 計數表 (Count Map)
 * @param limit - 保留上限 (Limit)
 * @returns 排序後的計數項目 (Count Entries)
 */
export function topEntries(map: ICountMap, limit: number): ICountEntry[]
{
	return Object.entries(map)
		.map(([key, count]) => ({ key, count }))
		.sort((a, b) => b.count - a.count || a.key.localeCompare(b.key))
		.slice(0, limit);
}

/**
 * 推導參數建議 (Derive Param Rules)：由目前採樣參數判定觸發的規則，
 * 參數變動時結果隨之更新
 *
 * @param params - 採樣參數 (Sampling Params)
 * @returns 觸發的建議清單 (Triggered Rules)，依固定順序排列
 */
export function deriveParamRules(params: Record<string, number>): IParamRule[]
{
	const rules: IParamRule[] = [];

	/** 溫度 (Temperature)：0 為確定性輸出、超過門檻則分布過度平坦；鍵名與日誌一致為 temp */
	const temperature = params.temp;
	if (temperature !== undefined)
	{
		if (temperature === __TEMP_GREEDY)
		{
			rules.push({ rule: EnumParamRule.tempZero, severity: EnumRuleSeverity.info, value: temperature });
		}
		else if (temperature > __TEMP_HIGH)
		{
			rules.push({ rule: EnumParamRule.tempHigh, severity: EnumRuleSeverity.warn, value: temperature });
		}
	}

	/** 重複懲罰 (Repeat Penalty)：過強會抑制 token 重用，破壞程式碼與 JSON 等結構化輸出 */
	const repeatPenalty = params.repeat_penalty;
	if (repeatPenalty !== undefined && repeatPenalty > __REPEAT_PENALTY_HIGH)
	{
		rules.push({ rule: EnumParamRule.repeatHigh, severity: EnumRuleSeverity.warn, value: repeatPenalty });
	}

	/** Mirostat：非關閉值即生效，此時 top_p / top_k 被忽略 */
	const mirostat = params.mirostat;
	if (mirostat !== undefined && mirostat !== __MIROSTAT_OFF)
	{
		rules.push({ rule: EnumParamRule.mirostat, severity: EnumRuleSeverity.info, value: mirostat });
	}

	/** DRY：係數大於 0 即啟用序列重複偵測 */
	const dryMultiplier = params.dry_multiplier;
	if (dryMultiplier !== undefined && dryMultiplier > __DRY_OFF)
	{
		rules.push({ rule: EnumParamRule.dry, severity: EnumRuleSeverity.info, value: dryMultiplier });
	}

	return rules;
}
