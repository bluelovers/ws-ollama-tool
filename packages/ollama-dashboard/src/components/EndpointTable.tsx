import { For, Show, createMemo } from 'solid-js';
import type { IEndpointStats } from '../dashboard/insights';
import { t } from '../i18n';
import { formatDurationMs } from '../utils/format';
import { CollapsibleCard } from './CollapsibleCard';

/** 端點統計表 (Endpoint Table) 屬性 */
export interface IEndpointTableProps
{
	/** 端點統計表 */
	endpointStats: () => Record<string, IEndpointStats>;
}

/**
 * HTTP 端點統計明細表：將推論端點與輪詢端點分開呈現平均與最大延遲
 *
 * @param props - 表格屬性
 */
export function EndpointTable(props: IEndpointTableProps)
{
	const rows = createMemo(() =>
		Object.values(props.endpointStats()).sort((a, b) =>
			Number(b.isInference) - Number(a.isInference)
			|| b.latencyMaxMs - a.latencyMaxMs
			|| b.count - a.count));

	return (
		<Show when={rows().length > 0}>
			<CollapsibleCard storageKey="endpoints.table" title={t('endpoints.title')}>
				<div class="overflow-x-auto">
					<table class="w-full border-collapse text-left text-xs">
						<thead>
							<tr class="border-b border-edge text-[11px] uppercase text-muted">
								<th class="py-1.5 pr-3 font-medium">{t('endpoints.endpoint')}</th>
								<th class="py-1.5 pr-3 text-right font-medium">{t('endpoints.count')}</th>
								<th class="py-1.5 pr-3 text-right font-medium">{t('endpoints.avg')}</th>
								<th class="py-1.5 pr-3 text-right font-medium">{t('endpoints.max')}</th>
								<th class="py-1.5 text-right font-medium">{t('endpoints.status')}</th>
							</tr>
						</thead>
						<tbody>
							<For each={rows()}>
								{(stat) => (
									<tr class="border-b border-edge/50 last:border-b-0">
										<td class="max-w-[260px] py-1.5 pr-3">
											<div class="flex items-center gap-1.5">
												<span class="flex-none rounded bg-surface px-1 py-0.5 font-mono text-[10px] text-muted">
													{stat.method}
												</span>
												<code class="truncate text-ink" title={stat.path}>{stat.path}</code>
												<Show when={stat.isInference}>
													<span class="flex-none rounded bg-llama/15 px-1 py-0.5 text-[10px] text-llama">
														{t('endpoints.inferenceTag')}
													</span>
												</Show>
											</div>
										</td>
										<td class="whitespace-nowrap py-1.5 pr-3 text-right text-ink">{stat.count}</td>
										<td class="whitespace-nowrap py-1.5 pr-3 text-right text-ink">
											{stat.latencyCount > 0 ? formatDurationMs(stat.latencyTotalMs / stat.latencyCount) : '—'}
										</td>
										<td class="whitespace-nowrap py-1.5 pr-3 text-right text-ink">
											{stat.latencyCount > 0 ? formatDurationMs(stat.latencyMaxMs) : '—'}
										</td>
										<td class="whitespace-nowrap py-1.5 text-right">
											<span class={`rounded px-1.5 py-0.5 text-[10px] ${stat.errorCount > 0 ? 'bg-warn/15 text-warn' : 'bg-ok/15 text-ok'}`}>
												{stat.lastStatus}
											</span>
										</td>
									</tr>
								)}
							</For>
						</tbody>
					</table>
				</div>
			</CollapsibleCard>
		</Show>
	);
}
