import { For, Show, createMemo } from 'solid-js';
import { t } from '../i18n';
import {
	EnumParamRule,
	EnumRuleSeverity,
	deriveParamRules,
	topEntries,
	type ILogInsights,
} from '../dashboard/insights';
import { formatCount, formatDurationMs } from '../utils/format';
import { CollapsibleCard } from './CollapsibleCard';

/** 日誌洞察面板 (Log Insights Panel) 型別 */
export interface ILogInsightsProps
{
	/** 日誌洞察 (Insights)，以函式求值以保持響應式 */
	insights: () => ILogInsights;
}

/** 分區統計列鍵 */
const __SERVER_KEYS = [
	'ollamaListen',
	'listening',
	'droppedIgpu',
	'verbosity',
	'chatTemplate',
	'templateKwargs',
	'modelLoaded',
	'slotsIdle',
	'notes',
] as const;

const __RUNTIME_KEYS = [
	'build',
	'devices',
	'system',
	'systemExtra',
	'indexerKv',
	'memorySeqRm',
	'graphRealloc',
] as const;

const __BREAKDOWN_KEYS = [
	'levels',
	'sources',
	'messages',
	'attrKeys',
	'clients',
	'inferenceLatency',
	'apiLatency',
	'components',
	'slots',
	'prompt',
	'cached',
	'peakCached',
	'unsupported',
] as const;

type ISectionKey =
	| typeof __SERVER_KEYS[number]
	| typeof __RUNTIME_KEYS[number]
	| typeof __BREAKDOWN_KEYS[number];

/**
 * 格式化計數表 (Format Count Map)：取前 N 項並以「鍵 × 次數」串接
 *
 * @param map - 計數表 (Count Map)
 * @param limit - 保留上限 (Limit)
 * @returns 顯示字串 (Display String)，空表時為空字串
 */
function formatCounts(map: Record<string, number>, limit: number): string
{
	return topEntries(map, limit)
		.map((entry) => `${entry.key} × ${entry.count}`)
		.join(' · ');
}

/**
 * 取統計列顯示值 (Stat Row Value)：由洞察推導單列內容，無資料時回傳空字串
 *
 * @param insights - 日誌洞察 (Log Insights)
 * @param key - 統計列鍵 (Stat Row Key)
 * @returns 顯示字串 (Display String)
 */
function statRowValue(insights: ILogInsights, key: ISectionKey): string
{
	switch (key)
	{
		case 'ollamaListen':
			if (!insights.server.listenAddr)
			{
				return '';
			}
			return insights.server.version
				? `${insights.server.listenAddr} (v${insights.server.version})`
				: insights.server.listenAddr;
		case 'droppedIgpu':
			return insights.server.droppedIgpu ?? '';
		case 'notes':
			return insights.server.notes.join(' · ');
		case 'levels':
			return formatCounts(insights.levels, 5);
		case 'sources':
			return formatCounts(insights.sources, 5);
		case 'messages':
			return formatCounts(insights.messages, 5);
		case 'attrKeys':
			return formatCounts(insights.attrKeys, 8);
		case 'clients':
			return formatCounts(insights.clients, 5);
		case 'inferenceLatency':
			return insights.inferenceLatencyCount > 0
				? `${formatDurationMs(insights.inferenceLatencyTotalMs / insights.inferenceLatencyCount)} / ${formatDurationMs(insights.inferenceLatencyMaxMs)}`
				: '';
		case 'apiLatency':
			return insights.apiLatencyCount > 0
				? `${formatDurationMs(insights.apiLatencyTotalMs / insights.apiLatencyCount)} / ${formatDurationMs(insights.apiLatencyMaxMs)}`
				: '';
		case 'components':
			return formatCounts(insights.components, 5);
		case 'slots':
			return formatCounts(insights.slots, 5);
		case 'prompt':
			if (insights.promptBatches === 0 && insights.promptTokens === 0)
			{
				return '';
			}
			{
				const rate = insights.promptSeconds > 0
					? (insights.promptTokens / insights.promptSeconds).toFixed(1)
					: '—';
				return `${formatCount(insights.promptTokens)} tok · ${insights.promptSeconds.toFixed(2)}s · ${rate} tok/s`;
			}
		case 'cached':
			return insights.cachedEvents > 0 ? String(insights.cachedEvents) : '';
		case 'peakCached':
			return insights.peakCachedTokens > 0 ? `${formatCount(insights.peakCachedTokens)} tok` : '';
		case 'memorySeqRm':
			return insights.memorySeqFrom === undefined
				? ''
				: `${insights.memorySeqFrom} → ${insights.memorySeqTo}`;
		case 'graphRealloc':
			return insights.graphNodes === undefined
				? ''
				: `${insights.graphNodes} nodes · ${insights.graphSplits} splits`;
		case 'build':
			return insights.build
				? `b${insights.build.build} · ${insights.build.commit} · ${insights.build.compiler} · ${insights.build.platform}`
				: '';
		case 'devices':
			return Object.values(insights.devices)
				.map((device) => `${device.id} ${device.name} (${formatCount(device.memoryFree)}/${formatCount(device.memoryTotal)} MiB)`)
				.join(' · ');
		case 'system':
		{
			if (!insights.system)
			{
				return '';
			}
			/** 僅列出真正的數值型啟用旗標 (排除 null / 字串值如 ARCHS、FA_QUANTS) */
			const enabled = Object.entries(insights.system.flags)
				.filter(([, value]) => typeof value === 'number' && value !== 0)
				.map(([name]) => name);
			const threads = `${insights.system.nThreads}/${insights.system.nThreadsBatch}/${insights.system.nThreadsTotal} threads`;
			return enabled.length > 0 ? `${threads} · ${enabled.join(' ')}` : threads;
		}
		case 'systemExtra':
			return Object.entries(insights.systemStringFlags)
				.map(([k, v]) => `${k}=${v}`)
				.join(' · ');
		case 'listening':
			return insights.listeningUrl ?? '';
		case 'verbosity':
			return insights.verbosity !== undefined ? String(insights.verbosity) : '';
		case 'chatTemplate':
			return insights.thinking !== undefined ? `thinking=${insights.thinking}` : '';
		case 'templateKwargs':
			return Object.entries(insights.templateKwargs)
				.map(([kwarg, supported]) => `${kwarg}=${supported ? '✓' : '✗'}`)
				.join(' · ');
		case 'modelLoaded':
			return insights.modelLoaded > 0 ? String(insights.modelLoaded) : '';
		case 'slotsIdle':
			return insights.slotsIdle > 0 ? String(insights.slotsIdle) : '';
		case 'indexerKv':
			return insights.indexerKvCells !== undefined ? `${formatCount(insights.indexerKvCells)} cells` : '';
		case 'unsupported':
			return insights.unsupported > 0 ? String(insights.unsupported) : '';
	}
}

/** 參數規則鍵 (Param Rule Keys)：固定順序，於 JSX 內求值以保持清單身分穩定 */
const __RULE_KEYS = [
	EnumParamRule.tempZero,
	EnumParamRule.tempHigh,
	EnumParamRule.repeatHigh,
	EnumParamRule.mirostat,
	EnumParamRule.dry,
] as const;

/**
 * 單一洞察分區渲染元件
 */
function InsightSection(props: {
	title: string;
	keys: readonly ISectionKey[];
	insights: () => ILogInsights;
})
{
	const hasAny = createMemo(() =>
		props.keys.some((key) => statRowValue(props.insights(), key) !== ''));

	return (
		<Show when={hasAny()}>
			<div class="flex flex-col gap-1.5">
				<h3 class="m-0 text-[11px] font-semibold uppercase tracking-wide text-muted/80">
					{props.title}
				</h3>
				<dl class="m-0 flex flex-col gap-1">
					<For each={props.keys}>
						{(key) =>
						{
							const value = () => statRowValue(props.insights(), key);
							return (
								<Show when={value() !== ''}>
									<div class="flex items-baseline gap-2 text-xs">
										<dt class="w-[132px] flex-none text-muted">{t(`insights.${key}`)}</dt>
										<dd class="m-0 min-w-0 flex-1 overflow-x-auto whitespace-nowrap text-ink" title={value()}>
											{value()}
										</dd>
									</div>
								</Show>
							);
						}}
					</For>
				</dl>
			</div>
		</Show>
	);
}

/**
 * 日誌洞察面板 (Log Insights Panel)：分區呈現伺服器設定、系統資訊、採樣參數指引與日誌統計
 *
 * @param props - 面板屬性 (Panel Props)
 */
export function LogInsights(props: ILogInsightsProps)
{
	/** 觸發規則表 (Triggered Rule Map)：規則鍵 → 建議，參數變動時重新判定 */
	const ruleMap = createMemo(() =>
		new Map(deriveParamRules(props.insights().params).map((rule) => [rule.rule, rule])));

	const envEntries = createMemo(() => Object.entries(props.insights().server.config));
	const paramEntries = createMemo(() => Object.entries(props.insights().params));

	const hasAnyContent = createMemo(() =>
		[...__SERVER_KEYS, ...__RUNTIME_KEYS, ...__BREAKDOWN_KEYS].some((key) => statRowValue(props.insights(), key) !== '')
		|| envEntries().length > 0
		|| paramEntries().length > 0
		|| ruleMap().size > 0);

	return (
		<CollapsibleCard storageKey="insights.panel" title={t('insights.title')}>
			<Show
				when={hasAnyContent()}
				fallback={<p class="text-[13px] text-muted">{t('insights.empty')}</p>}
			>
				<div class="flex flex-col gap-4">
					<InsightSection title={t('insights.sectionServer')} keys={__SERVER_KEYS} insights={props.insights} />

					<Show when={envEntries().length > 0}>
						<div class="flex flex-col gap-1.5">
							<h3 class="m-0 text-[11px] font-semibold uppercase tracking-wide text-muted/80">
								{t('insights.envConfig')}
							</h3>
							<div class="flex flex-wrap gap-1.5 text-[11px]">
								<For each={envEntries()}>
									{([key, value]) => (
										<span class="chip font-mono">
											<span class="text-muted">{key.replace(/^OLLAMA_/, '')}=</span>
											<span>{value}</span>
										</span>
									)}
								</For>
							</div>
						</div>
					</Show>

					<InsightSection title={t('insights.sectionRuntime')} keys={__RUNTIME_KEYS} insights={props.insights} />

					<Show when={paramEntries().length > 0 || ruleMap().size > 0}>
						<div class="flex flex-col gap-1.5">
							<h3 class="m-0 text-[11px] font-semibold uppercase tracking-wide text-muted/80">
								{t('insights.sectionSampler')}
							</h3>
							<Show when={paramEntries().length > 0}>
								<div class="flex flex-wrap gap-1.5 text-[11px]">
									<For each={paramEntries()}>
										{([key, value]) => (
											<span class="chip font-mono">
												<span class="text-muted">{key}=</span>
												<span>{value}</span>
											</span>
										)}
									</For>
								</div>
							</Show>
							<Show when={ruleMap().size > 0}>
								<ul class="m-0 mt-1 flex list-none flex-col gap-1 p-0">
									<For each={__RULE_KEYS}>
										{(key) =>
										{
											const rule = () => ruleMap().get(key);
											return (
												<Show when={rule()}>
													{(matched) => (
														<li class={`flex items-baseline gap-2 text-xs ${matched().severity === EnumRuleSeverity.warn ? 'text-warn' : 'text-muted'}`}>
															<span class="flex-none text-[10px] uppercase">{matched().severity}</span>
															<span>{t(`insights.rule.${key}`, { value: matched().value })}</span>
														</li>
													)}
												</Show>
											);
										}}
									</For>
								</ul>
							</Show>
						</div>
					</Show>

					<InsightSection title={t('insights.sectionBreakdown')} keys={__BREAKDOWN_KEYS} insights={props.insights} />
				</div>
			</Show>
		</CollapsibleCard>
	);
}
