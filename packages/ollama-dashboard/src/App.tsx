import { createMemo, onCleanup, onMount } from 'solid-js';
import { CHART_SERIES_COLORS, createBarDataset, createLineDataset } from './chart-setup';
import { summarizeRow } from './row-summary';
import { connectOllamaStream } from './sse-client';
import { formatTime } from './time-format';
import { createDashboard } from './dashboard';
import { LogFeed } from './components/LogFeed';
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

	onMount(() =>
	{
		const disconnect = connectOllamaStream({
			onEvent: dashboard.ingest,
			onOpen: () => dashboard.setConnected(true),
			onError: () => dashboard.setConnected(false),
		});
		onCleanup(disconnect);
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
		<div class="dashboard">
			<header class="dashboard-header">
				<h1>Ollama Dashboard</h1>
				<span class={`connection ${state.connected ? 'is-live' : 'is-down'}`}>
					{state.connected ? 'live' : 'reconnecting'}
				</span>
			</header>

			<section class="stats">
				<StatCard title="Events received" value={() => String(state.received)} />
				<StatCard title="Requests" value={() => String(totalRequests())} />
				<StatCard title="Cached tokens" value={() => String(state.cachedTokens)} />
				<StatCard
					title="Latest log"
					value={() => state.latest ? formatTime(state.latest.at) : '—'}
					hint={state.latest ? summarizeRow(state.latest.row) : undefined}
				/>
			</section>

			<section class="charts">
				<MetricChart
					title="Prompt processing speed (tokens/s)"
					type="line"
					data={() => ({
						labels: state.tokenRates.map((point) => point.label),
						datasets: [
							createLineDataset(
								'tokens/s',
								state.tokenRates.map((point) => point.value),
								CHART_SERIES_COLORS.promptRate,
							),
						],
					})}
				/>
				<MetricChart
					title="Request latency (ms)"
					type="line"
					data={() => ({
						labels: state.latencies.map((point) => point.label),
						datasets: [
							createLineDataset(
								'ms',
								state.latencies.map((point) => point.value),
								CHART_SERIES_COLORS.latency,
							),
						],
					})}
				/>
				<MetricChart
					title="Requests by status"
					type="bar"
					data={() =>
					{
						const entries = statusEntries();
						return {
							labels: entries.map((entry) => entry.status),
							datasets: [
								createBarDataset(
									'requests',
									entries.map((entry) => entry.count),
									CHART_SERIES_COLORS.status,
								),
							],
						};
					}}
				/>
			</section>

			<section class="lower">
				<LogFeed rows={() => state.rows} />
			</section>
		</div>
	);
}
