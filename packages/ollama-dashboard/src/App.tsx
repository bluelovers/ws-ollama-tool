import { createMemo, onSettled } from 'solid-js';
import { EnumLocale, setLocale, t } from './i18n';
import { CHART_SERIES_COLORS, createBarDataset, createLineDataset } from './charts/chart-setup';
import { summarizeRow } from './utils/row-summary';
import { connectOllamaStream } from './dashboard/sse-client';
import { formatTime } from './utils/time-format';
import { createDashboard } from './dashboard/dashboard';
import { LogFeed } from './components/LogFeed';
import { LogInsights } from './components/LogInsights';
import { MetricChart } from './components/MetricChart';
import { StatCard } from './components/StatCard';

/**
 * 儀表板 (Dashboard)：串流事件的單一入口
 *
 * 於掛載時連線 SSE 並累積狀態；卸載時中斷連線，
 * 圖表與卡片皆讀自同一份狀態以保持顯示一致。
 */
export default function App()
{
	const dashboard = createDashboard();
	const { state } = dashboard;

	onSettled(() =>
	{
		return connectOllamaStream({
			onEvent: dashboard.ingest,
			onOpen: () => dashboard.setConnected(true),
			onError: () => dashboard.setConnected(false),
		});
	});

	/** 狀態碼分項 (Status Entries)：單一求值點，供图表標籤與數值共用排序結果 */
	const statusEntries = createMemo(() =>
		Object.entries(state.statusCounts)
			.map(([status, count]) => ({ status, count }))
			.sort((a, b) => Number(a.status) - Number(b.status)),
	);

	/** 請求總數 (Total Requests)：狀態碼計數總和 */
	const totalRequests = createMemo(() =>
		statusEntries().reduce((total, entry) => total + entry.count, 0),
	);

	return (
		<div class="mx-auto flex max-w-[1200px] flex-col gap-5 p-6">
			<header class="flex items-center justify-between">
				<h1 class="m-0 text-xl">Ollama Dashboard</h1>
				<div class="flex items-center gap-2">
					<button
						type="button"
						class="cursor-pointer rounded-full border border-edge bg-panel px-2.5 py-1 text-xs text-muted"
						onClick={() => setLocale((current) => (current === EnumLocale.en ? EnumLocale.zhTW : EnumLocale.en))}
					>
						{t('locale.toggle')}
					</button>
					<span class={`rounded-full px-2.5 py-1 text-xs uppercase ${state.connected ? 'bg-ok/15 text-ok' : 'bg-warn/15 text-warn'}`}>
						{state.connected ? t('status.live') : t('status.reconnecting')}
					</span>
				</div>
			</header>

			<section class="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3">
				<StatCard title={t('stats.eventsReceived')} value={() => String(state.received)} />
				<StatCard title={t('stats.requests')} value={() => String(totalRequests())} />
				<StatCard title={t('stats.cachedTokens')} value={() => String(state.cachedTokens)} />
				<StatCard
					title={t('stats.latestLog')}
					value={() => state.latest ? formatTime(state.latest.at) : '—'}
					hint={state.latest ? summarizeRow(state.latest.row) : undefined}
				/>
			</section>

			<section class="grid grid-cols-[repeat(auto-fit,minmax(320px,1fr))] gap-3">
				<MetricChart
					title={t('charts.promptRate')}
					type="line"
					data={() => ({
						labels: state.tokenRates.map((point) => point.label),
						datasets: [
							createLineDataset(
								t('series.promptRate'),
								state.tokenRates.map((point) => point.value),
								CHART_SERIES_COLORS.promptRate,
							),
						],
					})}
				/>
				<MetricChart
					title={t('charts.latency')}
					type="line"
					data={() => ({
						labels: state.latencies.map((point) => point.label),
						datasets: [
							createLineDataset(
								t('series.latency'),
								state.latencies.map((point) => point.value),
								CHART_SERIES_COLORS.latency,
							),
						],
					})}
				/>
				<MetricChart
					title={t('charts.byStatus')}
					type="bar"
					data={() =>
					{
						const entries = statusEntries();
						return {
							labels: entries.map((entry) => entry.status),
							datasets: [
								createBarDataset(
									t('series.requests'),
									entries.map((entry) => entry.count),
									CHART_SERIES_COLORS.status,
								),
							],
						};
					}}
				/>
			</section>

			<section class="grid grid-cols-[repeat(auto-fit,minmax(320px,1fr))] gap-3">
				<LogInsights insights={() => state.insights} />
				<LogFeed rows={() => state.rows} />
			</section>
		</div>
	);
}
