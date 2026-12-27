import {
	EnumOllamaLogKind,
	IOllamaLogGinRow,
	IOllamaLogLlamaRow,
	IOllamaLogRow,
	IOllamaLogSlogRow,
} from './log-row';

/** slog 行開頭 (Head)：固定順序的 time= level= source= msg= 四個鍵 */
const SLOG_HEAD_PATTERN = /^time=(?<time>\S+)\s+level=(?<level>\S+)\s+source=(?<source>\S+)\s+msg=(?<msgToken>"(?:[^"\\]|\\.)*"|\S+)/;

/** slog 屬性 (Attribute)：key=value，value 可為引號包裹（內含空白）或連續非空白 */
const SLOG_ATTR_PATTERN = /(?<key>\w+)=(?<value>"(?:[^"\\]|\\.)*"|[^\s"]+)/g;

/** GIN 存取日誌 (Access Log)：[GIN] 日期 - 時間 | 狀態碼 | 延遲 | 用戶端 | 方法 路徑 */
const GIN_PATTERN = /^\[GIN\]\s+(?<date>\S+)\s+-\s+(?<time>\S+)\s+\|\s+(?<status>\d+)\s+\|\s+(?<latency>\S+)\s+\|\s+(?<client>\S+)\s+\|\s+(?<method>\S+)\s+"(?<path>[^"]*)"\s*$/;

/** llama.cpp 輸出行：小寫開頭的元件前綴 (Prefix) + 冒號 + 訊息 */
const LLAMA_PATTERN = /^(?<prefix>[a-z][a-z0-9_]*(?:[ \t]+[a-z_][\w()]*)*)\s*:\s?(?<message>.*)$/;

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
 * @param value - 引號包裹或裸寫的屬性值 / quoted or bare attribute value
 * @returns 還原後的值 / unescaped value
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
 * @param input - 單行日誌文字 / single log line
 * @returns slog 列；開頭不符時回傳 undefined / slog row or undefined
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
		attrs[groups.key] = unquoteSlogValue(groups.value);
	}

	return {
		supported: true,
		kind: EnumOllamaLogKind.SLOG,
		raw: input,
		time,
		level,
		source,
		msg: unquoteSlogValue(msgToken),
		attrs,
	};
}

/**
 * 解析 GIN 存取日誌行 (Access Log Line)
 *
 * @param input - 單行日誌文字 / single log line
 * @returns GIN 列；開頭不符時回傳 undefined / GIN row or undefined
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
 * 解析 llama.cpp 伺服器輸出行 (Server Output Line)
 *
 * @param input - 單行日誌文字 / single log line
 * @returns llama 列；不符前綴格式時回傳 undefined / llama row or undefined
 */
function parseLlamaRow(input: string): IOllamaLogLlamaRow | undefined
{
	const matched = LLAMA_PATTERN.exec(input);
	if (!matched?.groups)
	{
		return undefined;
	}

	const { prefix, message } = matched.groups;

	return {
		supported: true,
		kind: EnumOllamaLogKind.LLAMA,
		raw: input,
		/** 前綴內連續空白為對齊排版，正規化為單空格作為分組鍵 */
		prefix: prefix.replace(/[ \t]+/g, ' '),
		message,
	};
}

/**
 * 解析單行 Ollama 日誌為日誌列 (Log Row)
 *
 * 依序嘗試三種已支援格式（slog → GIN → llama.cpp），皆不符者保留原始行並標記尚未支援，
 * 使未解析內容可被辨識且不遺失原文
 *
 * @param input - 單行日誌文字 / single log line
 * @returns 已支援的結構化列，或尚未支援的原始列 / parsed or unsupported row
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

	return { supported: false, raw: input };
}
