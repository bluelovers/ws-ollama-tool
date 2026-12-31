import { Show, createEffect, onSettled } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { Chart } from 'chart.js';
import type { ChartData, ChartType } from 'chart.js';
import '../charts/chart-setup';
import { t } from '../i18n';

/** 圖表面板 (Chart Panel) 型別：標題與資料以函式延遲求值以配合響應式更新 */
export interface IMetricChartProps
{
	/** 面板標題 (Title) */
	title: string;
	/** 圖表型別 (Chart Type)，取自 Chart.js 自身的型別契約 */
	type: ChartType;
	/** 圖表資料 (Data)，於響應式上下文中求值後同步至圖表 */
	data: () => ChartData<ChartType, number[]>;
	/** 標題列右側附加控制項 (如篩選切換按鈕) */
	headerExtra?: JSX.Element;
	/** 數值格式化函式 (用於 Y 軸刻度與 Tooltip) */
	formatValue?: (value: number) => string;
}

/**
 * 效能圖表面板 (Metric Chart)：以 Chart.js 繪製單一圖表
 *
 * @param props - 面板屬性 (Panel Props)
 */
export function MetricChart(props: IMetricChartProps)
{
	let canvas!: HTMLCanvasElement;
	let chart: Chart | undefined;

	const hasPoints = () =>
		props.data().datasets.some((dataset) => dataset.data.length > 0);

	onSettled(() =>
	{
		chart = new Chart(canvas, {
			type: props.type,
			data: props.data(),
			options: {
				responsive: true,
				maintainAspectRatio: false,
				/** 即時資料高頻更新，關閉進場動畫避免佇列堆疊造成畫面落後 */
				animation: false,
				interaction: {
					mode: 'index',
					intersect: false,
				},
				plugins: {
					tooltip: props.formatValue
						? {
							callbacks: {
								label: (ctx) =>
								{
									const raw = typeof ctx.parsed.y === 'number' ? ctx.parsed.y : 0;
									return `${ctx.dataset.label ?? ''}: ${props.formatValue!(raw)}`;
								},
							},
						}
						: undefined,
				},
				scales: {
					/** 顏色（刻度、格線、圖例）取自 chart-setup 的主題預設，此處僅保留版面設定 */
					x: {
						ticks: { maxTicksLimit: 8 },
					},
					y: {
						beginAtZero: true,
						ticks: props.formatValue
							? {
								callback: (value) => props.formatValue!(Number(value)),
							}
							: undefined,
					},
				},
			},
		});

		return () =>
		{
			chart?.destroy();
		};
	});

	createEffect(
		() => props.data(),
		(data) =>
		{
			/** 首輪效應可能早於圖表建立，此時初始資料已由建構參數帶入 */
			if (!chart)
			{
				return;
			}
			chart.data = data;
			chart.update();
		},
	);

	/**
	 * 資料摘要 (Data Summary)：供 canvas 的替代文字 (Alternative Text) 呈現圖表資料，
	 * 過長序列僅取最近 12 點並標示省略數量，避免無障礙樹被大量數字淹沒
	 */
	const summary = () =>
	{
		const data = props.data();
		const labels = (data.labels ?? []).map(String);

		return data.datasets
			.map((dataset) =>
			{
				const values = dataset.data.map((value, index) => `${labels[index] ?? index}=${value}`);
				const shown = values.slice(-12);
				const omitted = values.length - shown.length;
				const suffix = omitted > 0 ? ` …(+${omitted})` : '';
				return `${dataset.label ?? 'value'}: ${shown.join(', ')}${suffix}`;
			})
			.join('; ');
	};

	return (
		<article class="panel-card">
			<div class="mb-2 flex items-center justify-between gap-2">
				<h2 class="panel-title m-0">{props.title}</h2>
				<Show when={props.headerExtra}>
					<div class="flex items-center gap-1">{props.headerExtra}</div>
				</Show>
			</div>
			{/** Chart.js 的 responsive 繪圖需要具備高度的定位父層，否則 canvas 高度為 0 */}
			<div class="relative h-[220px]">
				<canvas ref={canvas} role="img" aria-label={`${props.title}. ${summary()}`} />
				<Show when={!hasPoints()}>
					<div class="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-muted">
						{t('charts.empty')}
					</div>
				</Show>
			</div>
		</article>
	);
}
