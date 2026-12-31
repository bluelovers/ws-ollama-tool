import { createMemo, createSignal, onSettled, Show } from 'solid-js';
import { EnumLocale, setLocale, t } from './i18n';
import { CHART_SERIES_COLORS, createBarDataset, createLineDataset } from './charts/chart-setup';
import { summarizeRow } from './utils/row-summary';
import { baseName, formatCount, formatDurationMs } from './utils/format';
import { connectOllamaStream } from './dashboard/sse-client';
import { createDashboard } from './dashboard/dashboard';
import { EndpointTable } from './components/EndpointTable';
import { HardwarePanel } from './components/HardwarePanel';
import { LogFeed } from './components/LogFeed';
import { LogInsights } from './components/LogInsights';
import { MetricChart } from './components/MetricChart';
import { StatCard } from './components/StatCard';
import { TasksTable } from './components/TasksTable';

/** 延遲圖表篩選模式 */
type ILatencyFilter = 'all' | 'inference' | 'api';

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
	const [latencyFilter, setLatencyFilter] = createSignal<ILatencyFilter>('all');

	onSettled(() =>
	{
		return connectOllamaStream({
			onEvent: dashboard.ingest,
			onMeta: (meta) =>
			{
				/** 伺服器重連補發歷史事件前先清空狀態，避免重複累加 */
				dashboard.reset();
				dashboard.setMeta(meta);
			},
			onOpen: () => dashboard.setConnected(true),
			onError: () => dashboard.setConnected(false),
		});
	});

	/** 狀態碼分項 (Status Entries)：單一求值點，供圖表標籤與數值共用排序結果 */
	const statusEntries = createMemo(() =>
		Object.entries(state.statusCounts)
			.map(([status, count]) => ({ status, count }))
			.sort((a, b) => Number(a.status) - Number(b.status)),
	);

	/** 請求總數 (Total Requests)：狀態碼計數總和 */
	const totalRequests = createMemo(() =>
		statusEntries().reduce((total, entry) => total + entry.count, 0),
	);

	/** 2xx 比例 */
	const okRate = createMemo(() =>
	{
		const total = totalRequests();
		if (total === 0)
		{
			return undefined;
		}
		const ok = statusEntries()
			.filter((entry) =>
			{
				const code = Number(entry.status);
				return code >= 200 && code < 300;
			})
			.reduce((sum, entry) => sum + entry.count, 0);
		return Math.round((ok / total) * 100);
	});

	/** 事件格式分佈提示 */
	const eventsHint = createMemo(() =>
	{
		const kc = state.insights.kindCounts;
		const parts: string[] = [];
		for (const kind of ['slog', 'gin', 'llama', 'unsupported'])
		{
			if (kc[kind])
			{
				parts.push(`${kind} ${kc[kind]}`);
			}
		}
		return parts.length > 0 ? parts.join(' · ') : undefined;
	});

	/** 請求數提示 */
	const requestsHint = createMemo(() =>
	{
		const parts: string[] = [];
		if (state.insights.inferenceLatencyCount > 0)
		{
			parts.push(t('stats.inferenceCount', { count: state.insights.inferenceLatencyCount }));
		}
		const rate = okRate();
		if (rate !== undefined)
		{
			parts.push(t('stats.okRate', { rate }));
		}
		return parts.length > 0 ? parts.join(' · ') : undefined;
	});

	/** 彙總生成效能 (跨所有 task 去重) */
	const genSummary = createMemo(() =>
	{
		let tokens = 0;
		let ms = 0;
		for (const key of state.insights.taskOrder)
		{
			const task = state.insights.tasks[key];
			if (task?.evalTokens !== undefined && task.evalMs !== undefined)
			{
				tokens += task.evalTokens;
				ms += task.evalMs;
			}
		}
		const tps = ms > 0 ? tokens / (ms / 1000) : undefined;
		return { tokens, tps };
	});

	/** Prompt 處理加權平均速率 */
	const promptAvgRate = createMemo(() =>
		state.insights.promptSeconds > 0
			? state.insights.promptTokens / state.insights.promptSeconds
			: undefined);

	/** 篩選後的延遲序列 */
	const filteredLatencies = createMemo(() =>
	{
		const mode = latencyFilter();
		if (mode === 'inference')
		{
			return state.latencies.filter((p) => p.isInference);
		}
		if (mode === 'api')
		{
			return state.latencies.filter((p) => !p.isInference);
		}
		return state.latencies;
	});

	/** Context 使用比例提示 */
	const ctxHint = createMemo(() =>
	{
		const peak = state.insights.peakCachedTokens;
		const nCtx = state.insights.model.nCtx;
		if (!peak || !nCtx)
		{
			return nCtx ? `ctx ${formatCount(nCtx)}` : undefined;
		}
		const pct = ((peak / nCtx) * 100).toFixed(1);
		return t('stats.ctxRatio', { pct, max: formatCount(nCtx) });
	});

	return (
		<div class="mx-auto flex max-w-[1320px] flex-col gap-5 p-6">
			<header class="flex flex-wrap items-center justify-between gap-2">
				<div class="flex flex-wrap items-center gap-2.5">
					<h1 class="m-0 text-xl">Ollama Dashboard</h1>
					<Show when={state.insights.server.version}>
						<span class="rounded bg-surface px-2 py-0.5 text-[11px] text-muted">
							v{state.insights.server.version}
						</span>
					</Show>
					<Show when={state.logFile}>
						<span
							class="max-w-[320px] truncate rounded border border-edge bg-panel px-2 py-0.5 font-mono text-[11px] text-muted"
							title={state.logFile}
						>
							{baseName(state.logFile!)}
						</span>
					</Show>
				</div>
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

			<section class="grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-3">
				<StatCard
					storageKey="stats.events"
					title={t('stats.eventsReceived')}
					value={() => formatCount(state.received)}
					hint={eventsHint}
				/>
				<StatCard
					storageKey="stats.requests"
					title={t('stats.requests')}
					value={() => formatCount(totalRequests())}
					hint={requestsHint}
				/>
				<StatCard
					storageKey="stats.prompt"
					title={t('stats.promptProcessed')}
					value={() => state.insights.promptTokens > 0
						? t('stats.tokensUnit', { count: formatCount(state.insights.promptTokens) })
						: t('stats.noData')}
					hint={() =>
					{
						const rate = promptAvgRate();
						return rate !== undefined
							? t('stats.avgRate', { rate: rate.toFixed(1) })
							: undefined;
					}}
				/>
				<StatCard
					storageKey="stats.genSpeed"
					title={t('stats.generationSpeed')}
					value={() =>
					{
						const { tps } = genSummary();
						return tps !== undefined ? `${tps.toFixed(1)} tok/s` : t('stats.noData');
					}}
					hint={() =>
					{
						const { tokens } = genSummary();
						return tokens > 0
							? t('stats.tokensUnit', { count: formatCount(tokens) })
							: undefined;
					}}
				/>
				<StatCard
					storageKey="stats.ctx"
					title={t('stats.contextUsage')}
					value={() => state.insights.peakCachedTokens > 0
						? t('stats.tokensUnit', { count: formatCount(state.insights.peakCachedTokens) })
						: t('stats.noData')}
					hint={ctxHint}
				/>
				<StatCard
					storageKey="stats.latest"
					title={t('stats.latestLog')}
					value={() => state.latest ? state.latest.timeLabel : t('stats.noData')}
					hint={() => state.latest ? summarizeRow(state.latest.row) : undefined}
				/>
			</section>

			<HardwarePanel insights={() => state.insights} />

			<section class="grid grid-cols-[repeat(auto-fit,minmax(340px,1fr))] gap-3">
				<MetricChart
					storageKey="charts.promptRate"
					title={t('charts.promptRate')}
					type="line"
					formatValue={(value) => `${value.toFixed(1)} tok/s`}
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
					storageKey="charts.latency"
					title={t('charts.latency')}
					type="line"
					formatValue={(value) => formatDurationMs(value)}
					headerExtra={(
						<>
							<button
								type="button"
								class={`cursor-pointer rounded border px-1.5 py-0.5 text-[10px] ${latencyFilter() === 'all' ? 'border-accent bg-accent/15 text-accent' : 'border-edge bg-surface text-muted'}`}
								onClick={() => setLatencyFilter('all')}
							>
								{t('charts.latencyAll')}
							</button>
							<button
								type="button"
								class={`cursor-pointer rounded border px-1.5 py-0.5 text-[10px] ${latencyFilter() === 'inference' ? 'border-accent bg-accent/15 text-accent' : 'border-edge bg-surface text-muted'}`}
								onClick={() => setLatencyFilter('inference')}
							>
								{t('charts.latencyInference')}
							</button>
							<button
								type="button"
								class={`cursor-pointer rounded border px-1.5 py-0.5 text-[10px] ${latencyFilter() === 'api' ? 'border-accent bg-accent/15 text-accent' : 'border-edge bg-surface text-muted'}`}
								onClick={() => setLatencyFilter('api')}
							>
								{t('charts.latencyApi')}
							</button>
						</>
					)}
					data={() =>
					{
						const points = filteredLatencies();
						return {
							labels: points.map((point) => point.label),
							datasets: [
								createLineDataset(
									t('series.latency'),
									points.map((point) => point.value),
									CHART_SERIES_COLORS.latency,
								),
							],
						};
					}}
				/>
				<MetricChart
					storageKey="charts.byStatus"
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

			<TasksTable
				tasks={() => state.insights.tasks}
				taskOrder={() => state.insights.taskOrder}
			/>

			<section class="grid grid-cols-[repeat(auto-fit,minmax(360px,1fr))] gap-3">
				<EndpointTable endpointStats={() => state.insights.endpointStats} />
				<LogInsights insights={() => state.insights} />
			</section>

			<LogFeed
				rows={() => state.rows}
				kindCounts={() => state.insights.kindCounts}
			/>
		</div>
	);
}
