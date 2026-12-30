import { createStore } from 'solid-js';
import {
	EnumOllamaLogKind,
	EnumOllamaLogLlamaPayloadKind,
	IOllamaLogGinRow,
	IOllamaLogLlamaRow,
	IOllamaLogRow,
} from '../../../ollama-log-parser/lib/log-row';
import type { IOllamaStreamEvent } from '../../shared/protocol';
import { parseLatencyMs } from '../utils/latency';
import { formatTime } from '../utils/time-format';
import { accumulateInsights, createEmptyInsights, type ILogInsights } from './insights';

/** 量測資料點 (Metric Point)：圖表單筆量測與其時間標籤 */
export interface IMetricPoint
{
	/** 時間標籤 (Time Label)，本地時區時分秒 */
	label: string;
	/** 量測值 (Value) */
	value: number;
}

/** 最新日誌條目 (Latest Log Entry)：最近一列日誌與其接收時間 */
export interface ILatestLogEntry
{
	/** 接收時間 (Received At)，epoch 毫秒 */
	at: number;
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
	/** 快取命中 token 總計 (Cached Tokens Total) */
	cachedTokens: number;
	/** 提問處理速率序列 (Prompt Processing Series)，單位 tokens per second */
	tokenRates: IMetricPoint[];
	/** 請求延遲序列 (Request Latency Series)，單位毫秒 */
	latencies: IMetricPoint[];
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

/** 日誌清單上限 (Log List Limit)：僅顯示最近日誌列 */
const __LOG_LIST_LIMIT = 50;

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
		cachedTokens: 0,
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
 * @returns 狀態 (State)、事件累積 (Ingest) 與連線狀態設定 (Set Connected)
 */
export function createDashboard()
{
	const [state, setState] = createStore<IDashboardState>(createInitialState());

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
	 * 累積單一串流事件 (Ingest)：更新最新日誌後依格式 (Kind) 分流至對應量測
	 *
	 * 最新日誌不限格式——SLOG 於啟動後即不再出現，僅記錄 SLOG 會使卡片停滯在啟動訊息
	 *
	 * @param event - 串流事件 (Stream Event)
	 */
	function ingest(event: IOllamaStreamEvent): void
	{
		setState((draft) =>
		{
			draft.received += 1;
		});
		const { row } = event;

		setState((draft) =>
		{
			draft.latest = { at: event.at, row };
		});

		switch (row.kind)
		{
			case EnumOllamaLogKind.GIN:
				ingestGin(row, event.at);
				break;
			case EnumOllamaLogKind.LLAMA:
				ingestLlama(row, event.at);
				break;
			default:
				/** SLOG、PARAMS 與未支援列 (Unsupported) 無效能量測，僅進入最近日誌清單 */
				break;
		}

		setState((draft) =>
		{
			draft.rows = [row, ...draft.rows].slice(0, __LOG_LIST_LIMIT);
			accumulateInsights(draft.insights, row);
		});
	}

	/**
	 * 累積 GIN 存取日誌量測 (Ingest Gin)：狀態碼計數與請求延遲
	 *
	 * @param row - GIN 日誌列 (Gin Row)
	 * @param at - 事件接收時間 (Received At)，epoch 毫秒
	 */
	function ingestGin(row: IOllamaLogGinRow, at: number): void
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
					label: formatTime(at),
					value: latencyMs,
				}, __METRIC_SERIES_LIMIT);
			});
		}
	}

	/**
	 * 累積 llama.cpp 效能量測 (Ingest Llama)：提問處理速率與快取命中 token
	 *
	 * @param row - llama.cpp 日誌列 (Llama Row)
	 * @param at - 事件接收時間 (Received At)，epoch 毫秒
	 */
	function ingestLlama(row: IOllamaLogLlamaRow, at: number): void
	{
		const payload = row.payload;

		switch (payload?.kind)
		{
			case EnumOllamaLogLlamaPayloadKind.PROMPT_PROCESSING:
				setState((draft) =>
				{
					draft.tokenRates = appendBounded(draft.tokenRates, {
						label: formatTime(at),
						value: payload.tokensPerSecond,
					}, __METRIC_SERIES_LIMIT);
				});
				break;
			case EnumOllamaLogLlamaPayloadKind.CACHED_TOKENS:
				setState((draft) =>
				{
					draft.cachedTokens += payload.cachedTokens;
				});
				break;
			default:
				/** 其餘負載 (Payload) 尚無效能圖表需求 */
				break;
		}
	}

	return { state, ingest, setConnected };
}
