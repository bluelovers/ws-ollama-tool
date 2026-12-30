/**
 * Ollama 日誌列 (Log Row) 型別
 *
 * 每一列以 supported 標示是否為已支援分析的內容：
 * 已支援者附帶格式別 (Kind) 與解析後欄位，尚未支援者僅保留原始行 (raw)。
 */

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

/** Ollama slog 結構化日誌列 */
export interface IOllamaLogSlogRow extends IOllamaLogSupportedRow
{
	/** 格式別 (Kind) */
	kind: EnumOllamaLogKind.SLOG;
	/** 時間戳 (Timestamp)，RFC3339 格式 */
	time: string;
	/** 日誌層級 (Level)，如 INFO */
	level: string;
	/** 來源位置 (Source)，如 routes.go:2533 */
	source: string;
	/** 訊息 (Message)，跳脫已還原 */
	msg: string;
	/** msg 之後的 key=value 屬性，引號已剝除、跳脫已還原 */
	attrs: Record<string, string>;
}

/** GIN 存取日誌列 */
export interface IOllamaLogGinRow extends IOllamaLogSupportedRow
{
	/** 格式別 (Kind) */
	kind: EnumOllamaLogKind.GIN;
	/** 請求日期 (Date)，如 2026/12/23 */
	date: string;
	/** 請求時間 (Time)，如 22:39:52 */
	time: string;
	/** HTTP 狀態碼 (Status Code) */
	status: number;
	/** 回應延遲 (Latency) 原始字串，如 48.38ms、1m10s */
	latency: string;
	/** 用戶端位址 (Client Address) */
	client: string;
	/** HTTP 方法 (Method)，如 GET */
	method: string;
	/** 請求路徑 (Path) */
	path: string;
}

/** llama.cpp 元件前綴拆解 (Component)：前綴正規化空白後的分類結果 */
export interface IOllamaLogLlamaComponent
{
	/** 完整前綴 (Prefix)，內部空白已正規化為單空格，如 slot print_timing */
	prefix: string;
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
	/** sampler 參數區塊表頭 (Sampler Params)：參數由後續續行併入 */
	SAMPLER_PARAMS = 'samplerParams',
}

/** print_timing 的 prompt processing 進度 (Prompt Processing) */
export interface IOllamaLogLlamaPromptProcessingPayload
{
	/** 負載型別 (Payload Kind) */
	kind: EnumOllamaLogLlamaPayloadKind.PROMPT_PROCESSING;
	/** 本批已處理 token 數 (Tokens) */
	nTokens: number;
	/** 進度 (Progress)，0 至 1 */
	progress: number;
	/** 已耗時 (Elapsed)，秒 */
	seconds: number;
	/** 處理速率 (Tokens per Second) */
	tokensPerSecond: number;
}

/** operator() 的快取命中 (Cached Tokens) */
export interface IOllamaLogLlamaCachedTokensPayload
{
	/** 負載型別 (Payload Kind) */
	kind: EnumOllamaLogLlamaPayloadKind.CACHED_TOKENS;
	/** 快取命中 token 數 (Cached Tokens) */
	cachedTokens: number;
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
	size: number;
}

/** sampler 參數區塊表頭 (Sampler Params)：僅表頭列，參數由後續續行併入 */
export interface IOllamaLogLlamaSamplerParamsPayload
{
	/** 負載型別 (Payload Kind) */
	kind: EnumOllamaLogLlamaPayloadKind.SAMPLER_PARAMS;
	/** 參數鍵值 (Params)：key → 數值，表頭解析時為空、由續行併入補齊 */
	params: Record<string, number>;
}

/** llama.cpp 訊息負載 (Payload)：已辨識訊息的結構化欄位，未辨識時省略 */
export type IOllamaLogLlamaPayload =
	| IOllamaLogLlamaPromptProcessingPayload
	| IOllamaLogLlamaCachedTokensPayload
	| IOllamaLogLlamaGraphReallocPayload
	| IOllamaLogLlamaIndexerKvCachePayload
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
	params: Record<string, number>;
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
