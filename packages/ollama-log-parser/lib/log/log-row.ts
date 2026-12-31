/**
 * Ollama 日誌列 (Log Row) 型別
 *
 * 每一列以 supported 標示是否為已支援分析的內容：
 * 已支援者附帶格式別 (Kind) 與解析後欄位，尚未支援者僅保留原始行 (raw)。
 */

import {
	EnumOllamaLogGinMethod,
	EnumOllamaLogGinPath,
	EnumOllamaLogLlamaPrefix,
	EnumOllamaLogParamsKey,
	EnumOllamaLogSlogAttrKey,
	EnumOllamaLogSlogLevel,
} from './log-values';
import {
	ISegCellCount,
	ISegClientAddress,
	ISegCommitHash,
	ISegDateSlash,
	ISegHttpStatusCode,
	ISegLatency,
	ISegMemoryMiB,
	ISegProgressRatio,
	ISegSeconds,
	ISegSourceLocation,
	ISegThreadCount,
	ISegTimeOfDay,
	ISegTimestampRFC3339,
	ISegTokenCount,
	ISegTokensPerSecond,
	ISegUrl,
} from '../types/types-seg';
import { ISlogSubjectMsg } from './parse-log-line';

/** 日誌格式 (Log Kind)：已支援分析的行所屬格式 */
export enum EnumOllamaLogKind
{
	/** Ollama slog 結構化日誌：time= / level= / source= / msg= 與 key=value 屬性 */
	SLOG = 'slog',
	/** GIN 存取日誌 (Access Log)：[GIN] 日期 時間 | 狀態碼 | 延遲 | 用戶端 | 方法 路徑 */
	GIN = 'gin',
	/** llama.cpp 伺服器輸出：元件前綴 (Prefix) + 冒號 + 訊息 */
	LLAMA = 'llama',
	/** 縮排的 key = value 數值續行 (Params)，如 sampler params 區塊 */
	PARAMS = 'params',

	/** 未支援分析的日誌列 */
	UNSUPPORTED = 'unsupported',
}

/** 所有日誌列的共用欄位 */
export interface IOllamaLogRowBase
{
	/** 格式別 (Kind) */
	kind: EnumOllamaLogKind;
	/** 原始行文字（sampler params 區塊的表頭列含併入的續行） */
	raw: string;
}

/** 已支援分析的日誌列共用欄位 */
export interface IOllamaLogSupportedRow extends IOllamaLogRowBase
{
	/** 該列屬於已支援分析的內容 */
	supported: true;
}

/** slog 訊息種類 (Msg Kind)：依已知訊息對照表分類的訊息結構類別 */
export enum EnumOllamaLogMsgKind
{
	/** 監聽事件型 (Subject)：事件主題，值由 attrs 承載 */
	SUBJECT = 'subject',
	/** 狀態值型 (State)：僅 `鍵: 值` 形態，key 為訊息中的實際鍵 */
	STATE = 'state',
	/** 樣式型 (Pattern)：樣式固定、部分字詞可替換（模型名、動作、時長、位址版本等） */
	PATTERN = 'pattern',
	/** 訊息型 (Message)：一般敘述訊息 */
	MESSAGE = 'message',
}

/** slog 訊息拆解 (Msg State)：狀態型與樣式型的 key/value 結構化結果 */
export interface IOllamaLogSlogMsgState
{
	/** 固定文字鍵 (Key)：狀態型為訊息中的實際鍵（如 total blobs），樣式型為骨架固定文字（如 llama-server started in） */
	key: (string & {});
	/** 可替換槽位 (Value)：狀態型為狀態值（如 11、timed out waiting for server startup），樣式型為槽位（如 21.37 seconds、qwen、GPUs） */
	value: string;
}

export type IOllamaLogSlogRowMsg = ISlogSubjectMsg | (string & {});

/** Ollama slog 結構化日誌列 */
export interface IOllamaLogSlogRow extends IOllamaLogSupportedRow
{
	/** 格式別 (Kind) */
	kind: EnumOllamaLogKind.SLOG;
	/** 時間戳 (Timestamp)，RFC3339 格式 */
	time: ISegTimestampRFC3339;
	/** 日誌層級 (Level)，如 INFO；未收錄於列舉者以字串表示 */
	level: EnumOllamaLogSlogLevel | (string & {});
	/** 來源位置 (Source)，如 routes.go:2533 */
	source: ISegSourceLocation;
	/** 訊息 (Message)，跳脫已還原 */
	msg: IOllamaLogSlogRowMsg;
	/** 訊息種類 (Msg Kind)：樣式型與狀態型以骨架模式判定（涵蓋可替換字詞與變動值）、事件主題以已知集合列舉，其餘為訊息型 (Message) */
	msgKind: EnumOllamaLogMsgKind;
	/** 訊息拆解 (Msg State)：狀態型與樣式型才有（key/value）；事件型與訊息型省略此欄位 */
	msgState?: IOllamaLogSlogMsgState;
	/** msg 之後的 key=value 屬性，引號已剝除、跳脫已還原；未收錄鍵以開放索引表示 */
	attrs: Partial<Record<EnumOllamaLogSlogAttrKey, string>> & Record<(string & {}), string>;
}

/** GIN 存取日誌列 */
export interface IOllamaLogGinRow extends IOllamaLogSupportedRow
{
	/** 格式別 (Kind) */
	kind: EnumOllamaLogKind.GIN;
	/** 請求日期 (Date)，如 2026/12/23 */
	date: ISegDateSlash;
	/** 請求時間 (Time)，如 22:39:52 */
	time: ISegTimeOfDay;
	/** HTTP 狀態碼 (Status Code) */
	status: ISegHttpStatusCode;
	/** 回應延遲 (Latency) 原始字串，如 48.38ms、1m10s */
	latency: ISegLatency;
	/** 用戶端位址 (Client Address) */
	client: ISegClientAddress;
	/** HTTP 方法 (Method)，如 GET；未收錄方法以字串表示 */
	method: EnumOllamaLogGinMethod | (string & {});
	/** 請求路徑 (Path)；未收錄路徑以字串表示 */
	path: EnumOllamaLogGinPath | (string & {});
}

/** llama.cpp 元件前綴拆解 (Component)：前綴正規化空白後的分類結果 */
export interface IOllamaLogLlamaComponent
{
	/** 完整前綴 (Prefix)，內部空白已正規化為單空格，如 slot print_timing；未收錄前綴以字串表示 */
	prefix: EnumOllamaLogLlamaPrefix | (string & {});
	/** 首段類別 (Category)，如 slot / srv / cmn；單段前綴時省略 */
	category?: string;
	/** 次段函式 (Function)，如 print_timing / load_backend */
	function: string;
}

/** slot 列表頭 (Slot Header)：訊息開頭的 id / task 結構化欄位 */
export interface IOllamaLogLlamaSlot
{
	/** 槽位編號 (Slot Id)：表頭 id 欄位 */
	id: number;
	/** 任務編號 (Task Id)：表頭 task 欄位 */
	task: number;
}

/** slot 列訊息負載型別 (Payload Kind)：依訊息格式辨識的結構化負載 */
export enum EnumOllamaLogLlamaPayloadKind
{
	/** print_timing 的 prompt processing 進度 */
	PROMPT_PROCESSING = 'promptProcessing',
	/** operator() 的快取命中 */
	CACHED_TOKENS = 'cachedTokens',
	/** graph reallocation 重配置 */
	GRAPH_REALLOC = 'graphRealloc',
	/** operator() 建立 indexer KV cache 的大小 */
	INDEXER_KV_CACHE = 'indexerKvCache',
	/** common_params_print_info 的建置資訊 */
	BUILD_INFO = 'buildInfo',
	/** common_params_print_info 的日誌冗長度 */
	VERBOSITY = 'verbosity',
	/** device_info 區塊：表頭與裝置續行 */
	DEVICE_INFO = 'deviceInfo',
	/** system_info 的系統與指令集資訊 */
	SYSTEM_INFO = 'systemInfo',
	/** init 的 chat template thinking 標記 */
	CHAT_TEMPLATE = 'chatTemplate',
	/** kwarg 是否受 template 支援 */
	TEMPLATE_KWARG = 'templateKwarg',
	/** server 模型載入完成 */
	MODEL_LOADED = 'modelLoaded',
	/** server 監聽位址 */
	LISTENING = 'listening',
	/** slots 全數閒置 */
	SLOTS_IDLE = 'slotsIdle',
	/** sampler 參數區塊表頭 (Sampler Params)：參數由後續續行併入 */
	SAMPLER_PARAMS = 'samplerParams',
}

/** print_timing 的 prompt processing 進度 (Prompt Processing) */
export interface IOllamaLogLlamaPromptProcessingPayload
{
	/** 負載型別 (Payload Kind) */
	kind: EnumOllamaLogLlamaPayloadKind.PROMPT_PROCESSING;
	/** 本批已處理 token 數 (Tokens) */
	nTokens: ISegTokenCount;
	/** 進度 (Progress)，0 至 1 */
	progress: ISegProgressRatio;
	/** 已耗時 (Elapsed)，秒 */
	seconds: ISegSeconds;
	/** 處理速率 (Tokens per Second) */
	tokensPerSecond: ISegTokensPerSecond;
}

/** operator() 的快取命中 (Cached Tokens) */
export interface IOllamaLogLlamaCachedTokensPayload
{
	/** 負載型別 (Payload Kind) */
	kind: EnumOllamaLogLlamaPayloadKind.CACHED_TOKENS;
	/** 快取命中 token 數 (Cached Tokens) */
	cachedTokens: ISegTokenCount;
	/** 記憶體序列移除區間 (Memory Seq Rm)：起訖位置，end 表示至序列尾 */
	memorySeqRm: {
		/** 起始位置 (From) */
		from: number;
		/** 結束位置 (To)：end 或數值，源自 llama.cpp 外部格式 */
		to: number | 'end';
	};
}

/** graph reallocation 重配置 (Graph Realloc) */
export interface IOllamaLogLlamaGraphReallocPayload
{
	/** 負載型別 (Payload Kind) */
	kind: EnumOllamaLogLlamaPayloadKind.GRAPH_REALLOC;
	/** 圖節點數 (Nodes) */
	nodes: number;
	/** 變更節點數 (Changed) */
	changed: number;
	/** 分割數 (Splits) */
	splits: number;
	/** 相同圖數 (Same) */
	nSame: number;
	/** 相異圖數 (Diff) */
	nDiff: number;
}

/** operator() 建立 indexer KV cache (Indexer KV Cache) 的大小 */
export interface IOllamaLogLlamaIndexerKvCachePayload
{
	/** 負載型別 (Payload Kind) */
	kind: EnumOllamaLogLlamaPayloadKind.INDEXER_KV_CACHE;
	/** 快取大小 (Size)，單位為 cells */
	size: ISegCellCount;
}

/** common_params_print_info 的建置資訊 (Build Info) */
export interface IOllamaLogLlamaBuildInfoPayload
{
	/** 負載型別 (Payload Kind) */
	kind: EnumOllamaLogLlamaPayloadKind.BUILD_INFO;
	/** 建置編號 (Build) */
	build: number;
	/** 建置雜湊 (Commit Hash)，如 868803eb5 */
	commit: ISegCommitHash;
	/** 編譯器 (Compiler)，如 Clang 18.1.8 */
	compiler: string;
	/** 目標平台 (Platform)，如 Windows AMD64 */
	platform: string;
}

/** common_params_print_info 的日誌冗長度 (Verbosity) */
export interface IOllamaLogLlamaVerbosityPayload
{
	/** 負載型別 (Payload Kind) */
	kind: EnumOllamaLogLlamaPayloadKind.VERBOSITY;
	/** 冗長度 (Verbosity)，對應 `-lv N` CLI 參數 */
	verbosity: number;
}

/** device_info 區塊的單一裝置 (Device)：裝置識別、名稱與記憶體容量 */
export interface IOllamaLogLlamaDevice
{
	/** 裝置識別 (Device Id)，如 CPU / CUDA0 */
	id: string;
	/** 裝置名稱 (Device Name)，如 NVIDIA GeForce RTX 3080 Ti Laptop GPU */
	name: string;
	/** 記憶體總量 (Memory Total)，單位 MiB */
	memoryTotal: ISegMemoryMiB;
	/** 記憶體可用量 (Memory Free)，單位 MiB */
	memoryFree: ISegMemoryMiB;
}

/** device_info 區塊 (Device Info)：表頭列不含裝置，由後續裝置續行併入 */
export interface IOllamaLogLlamaDeviceInfoPayload
{
	/** 負載型別 (Payload Kind) */
	kind: EnumOllamaLogLlamaPayloadKind.DEVICE_INFO;
	/** 裝置清單 (Devices)：表頭解析時為空，續行解析時為該行單一裝置 */
	devices: IOllamaLogLlamaDevice[];
}

/** system_info 的系統與指令集資訊 (System Info) */
export interface IOllamaLogLlamaSystemInfoPayload
{
	/** 負載型別 (Payload Kind) */
	kind: EnumOllamaLogLlamaPayloadKind.SYSTEM_INFO;
	/** 目前執行緒數 (Threads) */
	nThreads: ISegThreadCount;
	/** 批次處理執行緒數 (Threads Batch) */
	nThreadsBatch: ISegThreadCount;
	/** 斜線後的系統執行緒總數 (Total Threads) */
	nThreadsTotal: ISegThreadCount;
	/** 旗標群組 (Group)，如 CPU；來源日誌未標示群組前綴時省略 */
	group?: string;
	/** 指令集旗標 (Feature Flags)：名稱 → 是否啟用 */
	flags: Record<string, number>;
}

/** init 的 chat template 設定 (Chat Template) */
export interface IOllamaLogLlamaChatTemplatePayload
{
	/** 負載型別 (Payload Kind) */
	kind: EnumOllamaLogLlamaPayloadKind.CHAT_TEMPLATE;
	/** thinking 標記 (Thinking)，來源值 0 / 1 */
	thinking: number;
}

/** template 的 kwarg 支援狀態 (Template Kwarg) */
export interface IOllamaLogLlamaTemplateKwargPayload
{
	/** 負載型別 (Payload Kind) */
	kind: EnumOllamaLogLlamaPayloadKind.TEMPLATE_KWARG;
	/** kwarg 名稱 (Kwarg)，如 preserve_reasoning */
	kwarg: string;
	/** 該 kwarg 是否受 template 支援 (Supported) */
	supported: boolean;
}

/** server 模型載入完成 (Model Loaded)：無附加欄位，以負載型別標示事件 */
export interface IOllamaLogLlamaModelLoadedPayload
{
	/** 負載型別 (Payload Kind) */
	kind: EnumOllamaLogLlamaPayloadKind.MODEL_LOADED;
}

/** server 監聽位址 (Listening) */
export interface IOllamaLogLlamaListeningPayload
{
	/** 負載型別 (Payload Kind) */
	kind: EnumOllamaLogLlamaPayloadKind.LISTENING;
	/** 監聽位址 (Url)，如 http://localhost:61070 */
	url: ISegUrl;
}

/** slots 全數閒置 (Slots Idle)：無附加欄位，以負載型別標示事件 */
export interface IOllamaLogLlamaSlotsIdlePayload
{
	/** 負載型別 (Payload Kind) */
	kind: EnumOllamaLogLlamaPayloadKind.SLOTS_IDLE;
}

/** 參數鍵值 (Params Map)：已知參數鍵具屬性提示，未收錄鍵以開放索引表示 */
export type IOllamaLogParamsMap = Partial<Record<EnumOllamaLogParamsKey, number>> & Record<string & {}, number>;

/** sampler 參數區塊表頭 (Sampler Params)：僅表頭列，參數由後續續行併入 */
export interface IOllamaLogLlamaSamplerParamsPayload
{
	/** 負載型別 (Payload Kind) */
	kind: EnumOllamaLogLlamaPayloadKind.SAMPLER_PARAMS;
	/** 參數鍵值 (Params)：key → 數值，表頭解析時為空、由續行併入補齊 */
	params: IOllamaLogParamsMap;
}

/** llama.cpp 訊息負載 (Payload)：已辨識訊息的結構化欄位，未辨識時省略 */
export type IOllamaLogLlamaPayload =
	| IOllamaLogLlamaPromptProcessingPayload
	| IOllamaLogLlamaCachedTokensPayload
	| IOllamaLogLlamaGraphReallocPayload
	| IOllamaLogLlamaIndexerKvCachePayload
	| IOllamaLogLlamaBuildInfoPayload
	| IOllamaLogLlamaVerbosityPayload
	| IOllamaLogLlamaDeviceInfoPayload
	| IOllamaLogLlamaSystemInfoPayload
	| IOllamaLogLlamaChatTemplatePayload
	| IOllamaLogLlamaTemplateKwargPayload
	| IOllamaLogLlamaModelLoadedPayload
	| IOllamaLogLlamaListeningPayload
	| IOllamaLogLlamaSlotsIdlePayload
	| IOllamaLogLlamaSamplerParamsPayload;

/** llama.cpp 伺服器輸出列 */
export interface IOllamaLogLlamaRow extends IOllamaLogSupportedRow
{
	/** 格式別 (Kind) */
	kind: EnumOllamaLogKind.LLAMA;
	/** 元件前綴拆解 (Component) */
	component: IOllamaLogLlamaComponent;
	/** slot 表頭 (Slot Header)：僅具 id / task 表頭的列才有 */
	slot?: IOllamaLogLlamaSlot;
	/** 訊息負載 (Payload)：已辨識訊息型別的結構化欄位，未辨識時省略 */
	payload?: IOllamaLogLlamaPayload;
	/** 冒號後的訊息 (Message) 原文 */
	message: string;
}

/** 縮排數值參數續行 (Params Row)：tab 縮排的 key = value 數值對，如 sampler params 區塊 */
export interface IOllamaLogParamsRow extends IOllamaLogSupportedRow
{
	/** 格式別 (Kind) */
	kind: EnumOllamaLogKind.PARAMS;
	/** 參數鍵值 (Params)：key → 數值 */
	params: IOllamaLogParamsMap;
}

/** 尚未支援分析的日誌列：僅保留原始行，待後續補上解析規則 */
export interface IOllamaLogUnsupportedRow extends IOllamaLogRowBase
{
	/** 格式別 (Kind) */
	kind: EnumOllamaLogKind.UNSUPPORTED;
	/** 該列尚未支援分析 */
	supported: false;
}

/** 已支援分析的日誌列型別 */
export type IOllamaLogRowKindSupported = Exclude<EnumOllamaLogKind, EnumOllamaLogKind.UNSUPPORTED>;

/** parseLine 回傳的日誌列：以 supported 分流已支援 */
export type IOllamaLogRowSupported =
	| IOllamaLogSlogRow
	| IOllamaLogGinRow
	| IOllamaLogLlamaRow
	| IOllamaLogParamsRow;

/** parseLine 回傳的日誌列：以 supported 分流已支援與尚未支援的內容 */
export type IOllamaLogRow =
	| IOllamaLogRowSupported
	| IOllamaLogUnsupportedRow;
