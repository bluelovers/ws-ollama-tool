import {
	BarController,
	BarElement,
	CategoryScale,
	Chart,
	Filler,
	Legend,
	LineController,
	LineElement,
	LinearScale,
	PointElement,
	Tooltip,
} from 'chart.js';
import type { ChartDataset } from 'chart.js';

/**
 * 系列配色 (Series Palette)：深色面板下可辨識的高對比系列色，
 * 名稱即用途，各圖表取用對應色以避免彼此混淆
 */
export const CHART_SERIES_COLORS = {
	/** 提問處理速率 (Prompt Processing Rate) */
	promptRate: '#38bdf8',
	/** 請求延遲 (Request Latency) */
	latency: '#fbbf24',
	/** 請求狀態碼 (Request Status) */
	status: '#4ade80',
} as const;

/**
 * 系列色附加透明度 (With Alpha)：面積填色沿用系列色，避免填色與線條色系不一致
 *
 * @param hex - 十六進位色碼 (Hex Color)
 * @param alpha - 透明度 (Alpha)，0 至 1
 * @returns rgba() 色串
 */
function withAlpha(hex: string, alpha: number): string
{
	const value = hex.replace('#', '');
	const r = Number.parseInt(value.slice(0, 2), 16);
	const g = Number.parseInt(value.slice(2, 4), 16);
	const b = Number.parseInt(value.slice(4, 6), 16);
	return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * 建立線條資料集 (Line Dataset)：系列色、半透明面積填色與資料點樣式皆取自單一設定
 *
 * @param label - 系列標籤 (Series Label)
 * @param data - 量測值序列 (Values)
 * @param color - 系列色 (Series Color)，取自 CHART_SERIES_COLORS
 * @returns 線條資料集 (Line Dataset)
 */
export function createLineDataset(
	label: string,
	data: number[],
	color: string,
): ChartDataset<'line', number[]>
{
	return {
		label,
		data,
		borderColor: color,
		backgroundColor: withAlpha(color, 0.15),
		fill: true,
		tension: 0.25,
		/** 高頻即時資料隱藏資料點，避免點位重疊干擾判讀 */
		pointRadius: 0,
	};
}

/**
 * 建立長條資料集 (Bar Dataset)：系列色的填色與外框取自單一設定
 *
 * @param label - 系列標籤 (Series Label)
 * @param data - 量測值序列 (Values)
 * @param color - 系列色 (Series Color)，取自 CHART_SERIES_COLORS
 * @returns 長條資料集 (Bar Dataset)
 */
export function createBarDataset(
	label: string,
	data: number[],
	color: string,
): ChartDataset<'bar', number[]>
{
	return {
		label,
		data,
		backgroundColor: withAlpha(color, 0.7),
		borderColor: color,
		borderWidth: 1,
	};
}

/**
 * 註冊儀表板用到的 Chart.js 元件 (Register)：
 * 僅註冊必要控制器、刻度與互動元件，避免全量載入拖慢打包體積
 */
Chart.register(
	LineController,
	BarController,
	LineElement,
	BarElement,
	PointElement,
	LinearScale,
	CategoryScale,
	Tooltip,
	Legend,
	Filler,
);

/**
 * 深色主題預設 (Dark Theme Defaults)：刻度、格線與圖例統一取自單一配色來源，
 * 個別圖表不再各自指定顏色，避免與面板背景同色而無法辨識
 */
Chart.defaults.color = '#cbd5e1';
Chart.defaults.borderColor = 'rgba(148, 163, 184, 0.15)';
Chart.defaults.font.family = "system-ui, -apple-system, 'Segoe UI', sans-serif";
