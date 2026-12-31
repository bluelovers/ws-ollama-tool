import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';
import type { IOllamaLogRow } from 'ollama-log-parser/lib/log/log-row';
import { EnumOllamaLogKind } from 'ollama-log-parser/lib/log/log-row';
import { t } from '../i18n';
import { CollapsibleCard } from './CollapsibleCard';

/** 最近日誌清單 (Log Feed) 型別 */
export interface ILogFeedProps
{
	/** 日誌列 (Log Rows)，新列在前 */
	rows: () => IOllamaLogRow[];
	/** 各格式累計總數 (選填，顯示於格式篩選選單) */
	kindCounts?: () => Record<string, number>;
}

/** 日誌格式 (Log Kind)：篩選選項的值型別，空字串代表全部格式 */
type IKindFilter = '' | EnumOllamaLogKind;

/**
 * 最近日誌清單 (Log Feed)：顯示原始日誌列與其格式 (Kind)，
 * 並提供文字篩選、格式篩選與追蹤（自動捲回頂端）控制
 *
 * @param props - 清單屬性 (Feed Props)
 */
export function LogFeed(props: ILogFeedProps)
{
	/** 文字篩選 (Text Filter)：比對原始日誌列，不分大小寫 */
	const [filter, setFilter] = createSignal('');
	/** 格式篩選 (Kind Filter)：空字串代表全部格式 */
	const [kind, setKind] = createSignal<IKindFilter>('');
	/** 追蹤 (Follow)：開啟時新列抵達即捲回清單頂端 */
	const [follow, setFollow] = createSignal(true);
	/** 清單捲動容器 (Scroll Container)：追蹤時用於捲回頂端 */
	let listRef: HTMLUListElement | undefined;

	/** 篩選後的日誌列 (Filtered Rows)：文字與格式皆相符者保留 */
	const filtered = createMemo(() =>
	{
		const text = filter().trim().toLowerCase();
		const selectedKind = kind();
		return props.rows().filter((row) =>
			(selectedKind === '' || row.kind === selectedKind)
			&& (text === '' || row.raw.toLowerCase().includes(text)));
	});

	/** 追蹤捲動 (Follow Scroll)：可見列數或追蹤狀態變動時，追蹤開啟才捲回頂端 */
	createEffect(
		() => ({ count: filtered().length, follow: follow() }),
		({ follow: enabled }) =>
		{
			if (enabled)
			{
				listRef?.scrollTo({ top: 0 });
			}
		},
	);

	return (
		<CollapsibleCard storageKey="log.feed" title={t('log.title')}>
			<div class="mb-2.5 flex flex-wrap items-center gap-2">
				<input
					type="search"
					value={filter()}
					onInput={(event) => setFilter(event.currentTarget.value)}
					placeholder={t('log.filter')}
					class="min-w-0 flex-1 rounded border border-edge bg-surface px-2 py-1 text-xs text-ink placeholder:text-muted focus:border-accent focus:outline-none"
				/>
				<select
					value={kind()}
					onChange={(event) => setKind(event.currentTarget.value as IKindFilter)}
					class="rounded border border-edge bg-surface px-2 py-1 text-xs text-ink focus:border-accent focus:outline-none"
				>
					<option value="">{t('log.kindAll')}</option>
					<For each={Object.values(EnumOllamaLogKind)}>
						{(value) =>
						{
							const count = () => props.kindCounts?.()[value];
							return (
								<option value={value}>
									{count() !== undefined ? `${value} (${count()})` : value}
								</option>
							);
						}}
					</For>
				</select>
				<button
					type="button"
					aria-pressed={follow() ? 'true' : 'false'}
					class={`cursor-pointer rounded border px-2.5 py-1 text-xs ${follow() ? 'border-accent bg-accent/15 text-accent' : 'border-edge bg-panel text-muted'}`}
					onClick={() => setFollow((current) => !current)}
				>
					{t('log.follow')}
				</button>
				<span class="text-[11px] text-muted">
					{t('log.matched', { shown: filtered().length, total: props.rows().length })}
				</span>
			</div>
			<Show
				when={filtered().length > 0}
				fallback={<p class="text-[13px] text-muted">{t('log.empty')}</p>}
			>
				<ul ref={listRef} class="m-0 flex max-h-[320px] list-none flex-col gap-1.5 overflow-y-auto p-0">
					<For each={filtered()}>
						{(row) => (
							<li class="flex items-baseline gap-2 text-xs">
								<span class={`flex-none rounded px-1.5 py-0.5 text-[10px] uppercase bg-accent/15 text-accent kind-${row.kind}`}>
									{row.kind}
								</span>
								{/** 逐行可水平捲動 (Per-line Scroll)：長日誌行截斷後仍能捲動閱讀全文；
								    code 需為區塊元素且允許收縮（flex 預設 min-width: auto 會阻止收縮） */}
								<code title={row.raw} class="block min-w-0 flex-1 overflow-x-auto whitespace-nowrap text-ink">{row.raw}</code>
							</li>
						)}
					</For>
				</ul>
			</Show>
		</CollapsibleCard>
	);
}
