import { For, Show, createMemo } from 'solid-js';
import type { ILogInsights } from '../dashboard/insights';
import { t } from '../i18n';
import { formatCount, formatMiB } from '../utils/format';
import { CollapsibleCard } from './CollapsibleCard';

/** 硬體與模型面板 (Hardware & Model Panel) 屬性 */
export interface IHardwarePanelProps
{
	/** 日誌洞察 (Insights)，以函式求值以保持響應式 */
	insights: () => ILogInsights;
}

/** 記憶體分段色條 (Memory Segment) */
interface IMemSegment
{
	label: string;
	mib: number;
	colorClass: string;
}

/**
 * 硬體與模型摘要面板：顯示已載入模型規格與 VRAM / Host 記憶體分配視覺條
 *
 * @param props - 面板屬性
 */
export function HardwarePanel(props: IHardwarePanelProps)
{
	const model = () => props.insights().model;
	const memory = () => props.insights().memory;
	const devices = () => props.insights().devices;
	const gpu = () => props.insights().server.gpuCompute;

	const hasModel = createMemo(() =>
	{
		const m = model();
		return Boolean(m.name || m.arch || m.modelType || m.fileSize);
	});

	/** CUDA0 總容量 (MiB) */
	const vramTotalMiB = createMemo(() =>
	{
		const cuda = Object.values(devices()).find((d) => d.id.startsWith('CUDA'));
		if (cuda?.memoryTotal)
		{
			return cuda.memoryTotal;
		}
		const totalStr = gpu()?.total;
		const match = totalStr ? /(\d+(?:\.\d+)?)\s*GiB/i.exec(totalStr) : null;
		return match ? Number(match[1]) * 1024 : 0;
	});

	/** VRAM 細項分段 */
	const vramSegments = createMemo<IMemSegment[]>(() =>
	{
		const mem = memory();
		const segs: IMemSegment[] = [];
		if (mem.cudaModelMiB)
		{
			segs.push({ label: t('hardware.modelBuf'), mib: mem.cudaModelMiB, colorClass: 'bg-accent' });
		}
		if (mem.kvCacheMiB)
		{
			segs.push({ label: t('hardware.kvBuf'), mib: mem.kvCacheMiB, colorClass: 'bg-llama' });
		}
		if (mem.indexerKvMiB)
		{
			segs.push({ label: t('hardware.idxBuf'), mib: mem.indexerKvMiB, colorClass: 'bg-warn' });
		}
		if (mem.recurrentMiB)
		{
			segs.push({ label: t('hardware.recurrentBuf'), mib: mem.recurrentMiB, colorClass: 'bg-ok' });
		}
		const compute = (mem.computeMiB ?? 0) + (mem.mmprojComputeMiB ?? 0);
		if (compute > 0)
		{
			segs.push({ label: t('hardware.computeBuf'), mib: compute, colorClass: 'bg-rose-400' });
		}
		return segs;
	});

	const vramUsedMiB = createMemo(() =>
		vramSegments().reduce((sum, seg) => sum + seg.mib, 0));

	const vramBarTotal = createMemo(() =>
		Math.max(vramTotalMiB(), vramUsedMiB()));

	/** Host / Mapped 細項分段 */
	const hostTotalMiB = createMemo(() => devices()['CPU']?.memoryTotal ?? 0);
	const hostSegments = createMemo<IMemSegment[]>(() =>
	{
		const mem = memory();
		const segs: IMemSegment[] = [];
		if (mem.cudaHostModelMiB)
		{
			segs.push({ label: t('hardware.cudaHostBuf'), mib: mem.cudaHostModelMiB, colorClass: 'bg-accent' });
		}
		if (mem.cpuMappedModelMiB)
		{
			segs.push({ label: t('hardware.cpuMappedBuf'), mib: mem.cpuMappedModelMiB, colorClass: 'bg-llama' });
		}
		return segs;
	});
	const hostUsedMiB = createMemo(() =>
		hostSegments().reduce((sum, seg) => sum + seg.mib, 0));
	const hostBarTotal = createMemo(() =>
		Math.max(hostTotalMiB(), hostUsedMiB()));

	const hasMemory = createMemo(() =>
		vramSegments().length > 0 || hostSegments().length > 0 || Boolean(memory().fitSummary));

	return (
		<Show when={hasModel() || hasMemory()}>
			<section class="grid grid-cols-[repeat(auto-fit,minmax(320px,1fr))] gap-3">
				<CollapsibleCard storageKey="hardware.model" title={t('hardware.modelTitle')}>
					<Show
						when={hasModel()}
						fallback={<p class="m-0 text-xs text-muted">{t('hardware.noModel')}</p>}
					>
						<div class="flex flex-col gap-2.5">
							<div class="flex flex-wrap items-baseline justify-between gap-2">
								<p class="m-0 truncate text-base font-semibold text-ink" title={model().name}>
									{model().shortName ?? model().arch ?? '—'}
								</p>
								<Show when={model().startupSeconds !== undefined}>
									<span class="rounded bg-ok/15 px-1.5 py-0.5 text-[11px] text-ok">
										{t('hardware.startup', { s: model().startupSeconds!.toFixed(2) })}
									</span>
								</Show>
							</div>

							<div class="flex flex-wrap gap-1.5 text-[11px]">
								<Show when={model().arch}>
									<span class="chip">{model().arch}</span>
								</Show>
								<Show when={model().modelType}>
									<span class="chip">{model().modelType}</span>
								</Show>
								<Show when={model().modelParams}>
									<span class="chip">{model().modelParams}</span>
								</Show>
								<Show when={model().fileType}>
									<span class="chip">{model().fileType}</span>
								</Show>
								<Show when={model().fileSize}>
									<span class="chip">{model().fileSize}</span>
								</Show>
								<Show when={model().offloadedLayers}>
									<span class="chip border-ok/30 bg-ok/10 text-ok">
										{t('hardware.layers', { layers: model().offloadedLayers! })}
									</span>
								</Show>
								<Show when={model().nExpert && model().nExpertUsed}>
									<span class="chip">
										{t('hardware.experts', { active: model().nExpertUsed!, total: model().nExpert! })}
									</span>
								</Show>
								<Show when={model().hasVision}>
									<span class="chip border-llama/30 bg-llama/10 text-llama">
										{t('hardware.vision')}
									</span>
								</Show>
								<For each={model().capabilities ?? []}>
									{(cap) => <span class="chip">{cap}</span>}
								</For>
							</div>

							<div class="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
								<Show when={model().nCtx !== undefined}>
									<span>
										ctx: <strong class="text-ink">{formatCount(model().nCtx!)}</strong>
										<Show when={model().nCtxTrain !== undefined}>
											<span> / {formatCount(model().nCtxTrain!)}</span>
										</Show>
									</span>
								</Show>
								<Show when={model().nBatch !== undefined}>
									<span>batch: <strong class="text-ink">{model().nBatch}</strong> / {model().nUBatch ?? '—'}</span>
								</Show>
								<Show when={model().flashAttn}>
									<span>FA: <strong class="text-ink">{model().flashAttn}</strong></span>
								</Show>
								<Show when={memory().kvCacheType}>
									<span>KV: <strong class="text-ink">{memory().kvCacheType}</strong></span>
								</Show>
								<Show when={memory().promptCacheLimitMiB !== undefined}>
									<span>{t('hardware.promptCache', { limit: formatMiB(memory().promptCacheLimitMiB!) })}</span>
								</Show>
								<Show when={model().checkpointMax !== undefined}>
									<span>{t('hardware.checkpoints', { max: model().checkpointMax! })}</span>
								</Show>
							</div>

							<Show when={model().ctxLimited && model().nCtxTrain !== undefined}>
								<p class="m-0 text-[11px] text-warn">
									{t('hardware.ctxLimited', { train: formatCount(model().nCtxTrain!) })}
								</p>
							</Show>
						</div>
					</Show>
				</CollapsibleCard>

				<CollapsibleCard storageKey="hardware.memory" title={t('hardware.memoryTitle')}>
					<div class="flex flex-col gap-3">
						<Show when={vramSegments().length > 0}>
							<div class="flex flex-col gap-1.5">
								<div class="flex items-baseline justify-between gap-2 text-xs">
									<span class="font-medium text-ink">
										{t('hardware.vram')}
										<Show when={gpu()?.description}>
											<span class="ml-1.5 font-normal text-muted">{gpu()!.description}</span>
										</Show>
									</span>
									<span class="flex-none text-muted">
										<strong class="text-ink">{formatMiB(vramUsedMiB())}</strong>
										<Show when={vramTotalMiB() > 0}>
											<span> / {formatMiB(vramTotalMiB())}</span>
										</Show>
									</span>
								</div>
								<div class="flex h-3 w-full overflow-hidden rounded bg-surface">
									<For each={vramSegments()}>
										{(seg) => (
											<div
												class={`h-full ${seg.colorClass}`}
												style={{ width: `${vramBarTotal() > 0 ? (seg.mib / vramBarTotal()) * 100 : 0}%` }}
												title={`${seg.label}: ${formatMiB(seg.mib)}`}
											/>
										)}
									</For>
								</div>
								<div class="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted">
									<For each={vramSegments()}>
										{(seg) => (
											<span class="inline-flex items-center gap-1">
												<span class={`inline-block h-2 w-2 rounded-sm ${seg.colorClass}`} />
												{seg.label} {formatMiB(seg.mib)}
											</span>
										)}
									</For>
								</div>
							</div>
						</Show>

						<Show when={hostSegments().length > 0}>
							<div class="flex flex-col gap-1.5">
								<div class="flex items-baseline justify-between gap-2 text-xs">
									<span class="font-medium text-ink">{t('hardware.hostRam')}</span>
									<span class="flex-none text-muted">
										<strong class="text-ink">{formatMiB(hostUsedMiB())}</strong>
										<Show when={hostTotalMiB() > 0}>
											<span> / {formatMiB(hostTotalMiB())}</span>
										</Show>
									</span>
								</div>
								<div class="flex h-3 w-full overflow-hidden rounded bg-surface">
									<For each={hostSegments()}>
										{(seg) => (
											<div
												class={`h-full ${seg.colorClass}`}
												style={{ width: `${hostBarTotal() > 0 ? (seg.mib / hostBarTotal()) * 100 : 0}%` }}
												title={`${seg.label}: ${formatMiB(seg.mib)}`}
											/>
										)}
									</For>
								</div>
								<div class="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted">
									<For each={hostSegments()}>
										{(seg) => (
											<span class="inline-flex items-center gap-1">
												<span class={`inline-block h-2 w-2 rounded-sm ${seg.colorClass}`} />
												{seg.label} {formatMiB(seg.mib)}
											</span>
										)}
									</For>
								</div>
							</div>
						</Show>

						<Show when={memory().fitSummary}>
							<p class="m-0 text-[11px] text-muted">
								{t('hardware.fitSummary', {
									summary: memory().fitSummary!,
									free: memory().fitFreeMiB !== undefined ? formatMiB(memory().fitFreeMiB!) : '—',
									s: memory().fitSeconds?.toFixed(2) ?? '—',
								})}
							</p>
						</Show>
					</div>
				</CollapsibleCard>
			</section>
		</Show>
	);
}
