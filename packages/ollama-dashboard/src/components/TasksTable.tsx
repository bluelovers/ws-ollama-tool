import { For, Show, createMemo } from 'solid-js';
import type { IInferenceTask } from '../dashboard/log-extractors';
import { t } from '../i18n';
import { formatCount, formatDurationMs } from '../utils/format';
import { CollapsibleCard } from './CollapsibleCard';

/** 推論任務表格 (Tasks Table) 屬性 */
export interface ITasksTableProps
{
	/** 任務表 */
	tasks: () => Record<string, IInferenceTask>;
	/** 任務順序 */
	taskOrder: () => string[];
}

/**
 * 推論任務明細表：以 (slot, task) 為單位呈現真實 prompt token、eval 速率、生成量與狀態
 *
 * @param props - 表格屬性
 */
export function TasksTable(props: ITasksTableProps)
{
	const list = createMemo(() =>
		props.taskOrder()
			.map((key) => props.tasks()[key])
			.filter((task): task is IInferenceTask => task !== undefined));

	return (
		<Show when={list().length > 0}>
			<CollapsibleCard storageKey="tasks.table" title={t('tasks.title')}>
				<div class="overflow-x-auto">
					<table class="w-full border-collapse text-left text-xs">
						<thead>
							<tr class="border-b border-edge text-[11px] uppercase text-muted">
								<th class="py-1.5 pr-3 font-medium">{t('tasks.slotTask')}</th>
								<th class="py-1.5 pr-3 text-right font-medium">{t('tasks.prompt')}</th>
								<th class="py-1.5 pr-3 text-right font-medium">{t('tasks.promptSpeed')}</th>
								<th class="py-1.5 pr-3 text-right font-medium">{t('tasks.output')}</th>
								<th class="py-1.5 pr-3 text-right font-medium">{t('tasks.genSpeed')}</th>
								<th class="py-1.5 pr-3 text-right font-medium">{t('tasks.total')}</th>
								<th class="py-1.5 font-medium">{t('tasks.status')}</th>
							</tr>
						</thead>
						<tbody>
							<For each={list()}>
								{(task) => (
									<tr class="border-b border-edge/50 last:border-b-0">
										<td class="whitespace-nowrap py-2 pr-3 font-mono text-ink">
											slot {task.slotId} · #{task.taskId}
											<Show when={task.graphsReused !== undefined}>
												<div class="text-[10px] font-sans text-muted">
													{t('tasks.graphs', {
														reused: task.graphsReused!,
														same: task.graphReallocSame ?? 0,
														diff: task.graphReallocDiff ?? 0,
													})}
												</div>
											</Show>
										</td>
										<td class="whitespace-nowrap py-2 pr-3 text-right text-ink">
											{formatCount(task.promptEvalTokens ?? task.promptTokens)} tok
										</td>
										<td class="whitespace-nowrap py-2 pr-3 text-right text-ink">
											{task.promptEvalTps !== undefined ? `${task.promptEvalTps.toFixed(1)} tok/s` : '—'}
											<Show when={task.promptEvalMs !== undefined}>
												<div class="text-[10px] text-muted">{formatDurationMs(task.promptEvalMs!)}</div>
											</Show>
										</td>
										<td class="whitespace-nowrap py-2 pr-3 text-right text-ink">
											{task.evalTokens !== undefined ? `${formatCount(task.evalTokens)} tok` : '—'}
										</td>
										<td class="whitespace-nowrap py-2 pr-3 text-right text-ink">
											{task.evalTps !== undefined ? `${task.evalTps.toFixed(1)} tok/s` : '—'}
											<Show when={task.evalMs !== undefined}>
												<div class="text-[10px] text-muted">{formatDurationMs(task.evalMs!)}</div>
											</Show>
										</td>
										<td class="whitespace-nowrap py-2 pr-3 text-right text-ink">
											{task.totalMs !== undefined ? formatDurationMs(task.totalMs) : '—'}
										</td>
										<td class="py-2">
											<div class="flex flex-wrap gap-1">
												<span class={`rounded px-1.5 py-0.5 text-[10px] uppercase ${task.done ? 'bg-ok/15 text-ok' : 'bg-accent/15 text-accent'}`}>
													{task.done ? t('tasks.done') : t('tasks.running')}
												</span>
												<Show when={task.fullReprocess}>
													<span class="rounded bg-warn/15 px-1.5 py-0.5 text-[10px] text-warn">
														{t('tasks.reprocess')}
													</span>
												</Show>
												<Show when={task.truncated}>
													<span class="rounded bg-warn/15 px-1.5 py-0.5 text-[10px] text-warn">
														{t('tasks.truncated')}
													</span>
												</Show>
											</div>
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
