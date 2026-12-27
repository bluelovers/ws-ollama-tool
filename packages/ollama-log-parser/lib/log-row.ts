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

	/** 未支援分析的日誌列 */
	UNSUPPORTED = 'unsupported',
}

/** 所有日誌列的共用欄位 */
export interface IOllamaLogRowBase
{
	/** 格式別 (Kind) */
	kind: EnumOllamaLogKind;
	/** 原始行文字 */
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

/** llama.cpp 伺服器輸出列 */
export interface IOllamaLogLlamaRow extends IOllamaLogSupportedRow
{
	/** 格式別 (Kind) */
	kind: EnumOllamaLogKind.LLAMA;
	/** 元件前綴 (Prefix)，內部空白已正規化為單空格，如 slot print_timing */
	prefix: string;
	/** 冒號後的訊息 (Message) 原文 */
	message: string;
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
	| IOllamaLogLlamaRow;

/** parseLine 回傳的日誌列：以 supported 分流已支援與尚未支援的內容 */
export type IOllamaLogRow =
	| IOllamaLogRowSupported
	| IOllamaLogUnsupportedRow;
