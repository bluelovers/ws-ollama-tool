import { createStore } from 'solid-js';
import {
	EnumOllamaLogKind,
	EnumOllamaLogLlamaPayloadKind,
	IOllamaLogGinRow,
	IOllamaLogLlamaRow,
	IOllamaLogRow,
} from '../../../ollama-log-parser/lib/log/log-row';
import type { IOllamaStreamEvent, IOllamaStreamMeta } from '../../shared/protocol';
import { parseLatencyMs } from '../utils/latency';
import { formatTime } from '../utils/time-format';
import { accumulateInsights, createEmptyInsights, type ILogInsights } from './insights';
import { extractRowTimestampMs, formatRowTime, isInferenceEndpoint } from './log-extractors';

/** 量測資料點 (Metric Point)：圖表單筆量測與其時間標籤 */
export interface IMetricPoint
{
	/** 顯示標籤 (Label)，如本地時區時分秒或任務進度 */
	label: string;
	/** 量測值 (Value) */
	value: number;
}

/** 請求延遲資料點 (Latency Point)：區分推論請求與一般 API 輪詢 */
export interface ILatencyPoint extends IMetricPoint
{
	/** 是否為推論端點 */
	isInference: boolean;
	/** 請求端點 */
	endpoint: string;
	/** HTTP 狀態碼 */
	status: number;
}

/** 最新日誌條目 (Latest Log Entry)：最近一列日誌與其時間 */
export interface ILatestLogEntry
{
	/** 接收或日誌時間 (Timestamp)，epoch 毫秒 */
	at: number;
	/** 顯示時間標籤 (優先採用日誌自帶時間戳) */
	timeLabel: string;
	/** 日誌列 (Log Row) */
	row: IOllamaLogRow;
}

/** 儀表板狀態 (Dashboard State)：由串流事件累積而成的顯示資料 */
export interface IDashboardState
{
	/** 已接收事件數 (Received Events) */
	received: number;
	/** 連線狀態 (Connected) */
	connected: boolean;
	/** 來源中繼資訊 (目前追蹤的日誌檔路徑) */
	logFile?: string;
	/** 提問處理速率序列 (Prompt Processing Series)，單位 tokens per second */
	tokenRates: IMetricPoint[];
	/** 請求延遲序列 (Request Latency Series)，單位毫秒 */
	latencies: ILatencyPoint[];
	/** 請求狀態碼計數 (Status Counts)，key 為狀態碼字串 */
	statusCounts: Record<string, number>;
	/** 最近日誌列 (Recent Log Rows)，新列在前 */
	rows: IOllamaLogRow[];
	/** 最新日誌 (Latest Log)：最近一列日誌與其接收時間 */
	latest?: ILatestLogEntry;
	/** 日誌洞察 (Log Insights)：由日誌列累積的結構化統計 */
	insights: ILogInsights;
}

/** 圖表序列上限 (Series Limit)：僅保留最近量測，避免長跑程序的記憶體持續成長 */
const __METRIC_SERIES_LIMIT = 120;

/** 日誌清單上限 (Log List Limit)：保留較多列以便篩選檢視完整工作階段 */
const __LOG_LIST_LIMIT = 200;

/**
 * 建立初始儀表板狀態 (Initial State)
 *
 * @returns 空白狀態 (Empty State)
 */
function createInitialState(): IDashboardState
{
	return {
		received: 0,
		connected: false,
		tokenRates: [],
		latencies: [],
		statusCounts: {},
		rows: [],
		insights: createEmptyInsights(),
	};
}

/**
 * 附加資料點並裁剪至序列上限 (Append & Trim)
 *
 * @param items - 既有序列 (Series)
 * @param item - 新資料點 (Point)
 * @param limit - 保留上限 (Limit)
 * @returns 附加後的序列，超出上限時僅保留最近資料
 */
function appendBounded<T>(items: T[], item: T, limit: number): T[]
{
	const next = [...items, item];
	return next.length > limit ? next.slice(next.length - limit) : next;
}

/**
 * 建立儀表板狀態容器 (Dashboard Store)
 *
 * 串流事件經 ingest 累積為圖表序列與即時資訊；所有量測皆源自單一事件流，
 * 圖表與卡片顯示同一份狀態。
 *
 * @returns 狀態 (State)、事件累積 (Ingest)、中繼更新 (Set Meta) 與連線狀態設定 (Set Connected)
 */
export function createDashboard()
{
	const [state, setState] = createStore<IDashboardState>(createInitialState());

	/** 最後已知的日誌真實時間戳：llama.cpp 無自帶時間戳時沿用最近 slog / gin 時間 */
	let lastLogTimestampMs: number | undefined;

	/**
	 * 設定連線狀態 (Set Connected)
	 *
	 * @param connected - 是否已連線
	 */
	function setConnected(connected: boolean): void
	{
		setState((draft) =>
		{
			draft.connected = connected;
		});
	}

	/**
	 * 更新來源中繼資訊 (Set Meta)
	 *
	 * @param meta - 串流中繼資訊
	 */
	function setMeta(meta: IOllamaStreamMeta): void
	{
		setState((draft) =>
		{
			draft.logFile = meta.logFile;
		});
	}

	/**
	 * 累積單一串流事件 (Ingest)：更新最新日誌後依格式 (Kind) 分流至對應量測
	 *
	 * 最新日誌不限格式——SLOG 於啟動後即不再出現，僅記錄 SLOG 會使卡片停滯在啟動訊息
	 *
	 * @param event - 串流事件 (Stream Event)
	 */
	function ingest(event: IOllamaStreamEvent): void
	{
		const { row } = event;
		const rowTs = extractRowTimestampMs(row);
		if (rowTs !== undefined)
		{
			lastLogTimestampMs = rowTs;
		}
		const effectiveAt = rowTs ?? lastLogTimestampMs ?? event.at;
		const timeLabel = rowTs !== undefined
			? formatRowTime(row, effectiveAt)
			: formatTime(effectiveAt);

		setState((draft) =>
		{
			draft.received += 1;
			draft.latest = { at: effectiveAt, timeLabel, row };
		});

		switch (row.kind)
		{
			case EnumOllamaLogKind.GIN:
				ingestGin(row, timeLabel);
				break;
			case EnumOllamaLogKind.LLAMA:
				ingestLlama(row, timeLabel);
				break;
			default:
				/** SLOG、PARAMS 與未支援列 (Unsupported) 由下方洞察累積器處理 */
				break;
		}

		setState((draft) =>
		{
			draft.rows = [row, ...draft.rows].slice(0, __LOG_LIST_LIMIT);
			accumulateInsights(draft.insights, row, timeLabel);
		});
	}

	/**
	 * 累積 GIN 存取日誌量測 (Ingest Gin)：狀態碼計數與請求延遲
	 *
	 * @param row - GIN 日誌列 (Gin Row)
	 * @param timeLabel - 實際請求時間標籤
	 */
	function ingestGin(row: IOllamaLogGinRow, timeLabel: string): void
	{
		setState((draft) =>
		{
			const key = String(row.status);
			draft.statusCounts[key] = (draft.statusCounts[key] ?? 0) + 1;
		});

		const latencyMs = parseLatencyMs(row.latency);
		/** 延遲格式無法解析時略過該點，避免以 0 值誤導圖表 */
		if (latencyMs !== null)
		{
			setState((draft) =>
			{
				draft.latencies = appendBounded(draft.latencies, {
					label: timeLabel,
					value: latencyMs,
					isInference: isInferenceEndpoint(row.path),
					endpoint: `${row.method} ${row.path}`,
					status: row.status,
				}, __METRIC_SERIES_LIMIT);
			});
		}
	}

	/**
	 * 累積 llama.cpp 效能量測 (Ingest Llama)：提問處理速率曲線
	 *
	 * @param row - llama.cpp 日誌列 (Llama Row)
	 * @param timeLabel - 關聯時間標籤
	 */
	function ingestLlama(row: IOllamaLogLlamaRow, timeLabel: string): void
	{
		const payload = row.payload;

		if (payload?.kind === EnumOllamaLogLlamaPayloadKind.PROMPT_PROCESSING)
		{
			const pct = Math.round(payload.progress * 100);
			const label = row.slot
				? `#${row.slot.task} ${pct}%`
				: `${timeLabel} ${pct}%`;

			setState((draft) =>
			{
				draft.tokenRates = appendBounded(draft.tokenRates, {
					label,
					value: payload.tokensPerSecond,
				}, __METRIC_SERIES_LIMIT);
			});
		}
	}

	/**
	 * 重置儀表板狀態 (Reset)：於 SSE 斷線重連補發前清空，避免重複累加歷史事件
	 */
	function reset(): void
	{
		lastLogTimestampMs = undefined;
		setState(() => createInitialState());
	}

	return { state, ingest, setConnected, setMeta, reset };
}
