import { For, Show, createMemo } from 'solid-js';
import { t } from '../i18n';
import {
	EnumRuleSeverity,
	deriveParamRules,
	topEntries,
	type ILogInsights,
} from '../dashboard/insights';

/** 日誌洞察面板 (Log Insights Panel) 型別 */
export interface ILogInsightsProps
{
	/** 日誌洞察 (Insights)，以函式求值以保持響應式 */
	insights: () => ILogInsights;
}

/** 統計列鍵 (Stat Row Keys)：固定順序的顯示項目，於 JSX 內求值以保持清單身分穩定 */
const __STAT_ROW_KEYS = [
	'levels',
	'sources',
	'messages',
	'attrKeys',
	'endpoints',
	'clients',
	'latency',
	'components',
	'slots',
	'prompt',
	'cached',
	'memorySeqRm',
	'graphRealloc',
	'params',
	'build',
	'devices',
	'system',
	'listening',
	'verbosity',
	'chatTemplate',
	'templateKwargs',
	'modelLoaded',
	'slotsIdle',
	'indexerKv',
] as const;

/** 統計列鍵 (Stat Row Key) */
type IStatRowKey = typeof __STAT_ROW_KEYS[number];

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
function statRowValue(insights: ILogInsights, key: IStatRowKey): string
{
	switch (key)
	{
		case 'levels':
			return formatCounts(insights.levels, 5);
		case 'sources':
			return formatCounts(insights.sources, 5);
		case 'messages':
			return formatCounts(insights.messages, 5);
		case 'attrKeys':
			return formatCounts(insights.attrKeys, 8);
		case 'endpoints':
			return formatCounts(insights.endpoints, 5);
		case 'clients':
			return formatCounts(insights.clients, 5);
		case 'latency':
			return insights.latencyCount > 0
				? `${Math.round(insights.latencyTotalMs / insights.latencyCount)} ms / ${Math.round(insights.latencyMaxMs)} ms`
				: '';
		case 'components':
			return formatCounts(insights.components, 5);
		case 'slots':
			return formatCounts(insights.slots, 5);
		case 'prompt':
			if (insights.promptBatches === 0)
			{
				return '';
			}
			/** 平均速率以 token 總數 ÷ 耗時總計推導，避免逐批速率的算術平均偏差 */
			{
				const rate = insights.promptSeconds > 0
					? (insights.promptTokens / insights.promptSeconds).toFixed(1)
					: '—';
				return `${insights.promptBatches} × ${insights.promptTokens} tok · ${rate} tok/s`;
			}
		case 'cached':
			return insights.cachedEvents > 0 ? String(insights.cachedEvents) : '';
		case 'memorySeqRm':
			return insights.memorySeqFrom === undefined
				? ''
				: `${insights.memorySeqFrom} → ${insights.memorySeqTo}`;
		case 'graphRealloc':
			return insights.graphNodes === undefined
				? ''
				: `${insights.graphNodes} nodes · ${insights.graphSplits} splits`;
		case 'params':
			return Object.entries(insights.params)
				.map(([key, value]) => `${key}=${value}`)
				.join(' ');
		case 'build':
			return insights.build
				? `b${insights.build.build} · ${insights.build.commit} · ${insights.build.compiler} · ${insights.build.platform}`
				: '';
		case 'devices':
			return Object.values(insights.devices)
				.map((device) => `${device.id} ${device.name} (${device.memoryFree}/${device.memoryTotal} MiB)`)
				.join(' · ');
		case 'system':
		{
			if (!insights.system)
			{
				return '';
			}
			/** 已啟用的指令集旗標 (Enabled Flags)：值非 0 者 */
			{
				const enabled = Object.entries(insights.system.flags)
					.filter(([, value]) => value !== 0)
					.map(([name]) => name);
				const threads = `${insights.system.nThreads}/${insights.system.nThreadsBatch}/${insights.system.nThreadsTotal} threads`;
				return enabled.length > 0 ? `${threads} · ${enabled.join(' ')}` : threads;
			}
		}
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
			return insights.indexerKvCells !== undefined ? `${insights.indexerKvCells} cells` : '';
	}
}

/** 參數規則鍵 (Param Rule Keys)：固定順序，於 JSX 內求值以保持清單身分穩定 */
const __RULE_KEYS = ['tempZero', 'tempHigh', 'repeatHigh', 'mirostat', 'dry'] as const;

/**
 * 日誌洞察面板 (Log Insights Panel)：呈現由日誌列累積的結構化統計與參數指引
 *
 * @param props - 面板屬性 (Panel Props)
 */
export function LogInsights(props: ILogInsightsProps)
{
	/** 觸發規則表 (Triggered Rule Map)：規則鍵 → 建議，參數變動時重新判定 */
	const ruleMap = createMemo(() =>
		new Map(deriveParamRules(props.insights().params).map((rule) => [rule.rule, rule])));

	return (
		<article class="panel-card">
			<h2 class="panel-title">{t('insights.title')}</h2>
			<Show
				when={__STAT_ROW_KEYS.some((key) => statRowValue(props.insights(), key) !== '') || ruleMap().size > 0}
				fallback={<p class="text-[13px] text-muted">{t('insights.empty')}</p>}
			>
				<dl class="m-0 flex flex-col gap-1.5">
					<For each={__STAT_ROW_KEYS}>
						{(key) =>
						{
							const value = () => statRowValue(props.insights(), key);
							return (
								<Show when={value() !== ''}>
									<div class="flex items-baseline gap-2 text-xs">
										<dt class="w-[130px] flex-none text-muted">{t(`insights.${key}`)}</dt>
										<dd class="m-0 min-w-0 flex-1 overflow-x-auto whitespace-nowrap text-ink" title={value()}>
											{value()}
										</dd>
									</div>
								</Show>
							);
						}}
					</For>
				</dl>
				<Show when={ruleMap().size > 0}>
					<ul class="m-0 mt-3 flex list-none flex-col gap-1 p-0">
						<For each={__RULE_KEYS}>
							{(key) =>
							{
								const rule = () => ruleMap().get(key);
								return (
									<Show when={rule()}>
										{(matched) =>
										(
											<li class={`flex items-baseline gap-2 text-xs ${matched().severity === EnumRuleSeverity.warn ? 'text-warn' : 'text-muted'}`}>
												<span class="flex-none uppercase text-[10px]">{matched().severity}</span>
												<span>{t(`insights.rule.${key}`, { value: matched().value })}</span>
											</li>
										)}
									</Show>
								);
							}}
						</For>
					</ul>
				</Show>
			</Show>
		</article>
	);
}
