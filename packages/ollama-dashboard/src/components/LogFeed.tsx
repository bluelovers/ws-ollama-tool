import { For, Show } from 'solid-js';
import type { IOllamaLogRow } from 'ollama-log-parser/lib/log-row';
import { t } from '../i18n';

/** 最近日誌清單 (Log Feed) 型別 */
export interface ILogFeedProps
{
	/** 日誌列 (Log Rows)，新列在前 */
	rows: () => IOllamaLogRow[];
}

/**
 * 最近日誌清單 (Log Feed)：顯示原始日誌列與其格式 (Kind)
 *
 * @param props - 清單屬性 (Feed Props)
 */
export function LogFeed(props: ILogFeedProps)
{
	return (
		<article class="panel-card">
			<h2 class="panel-title">{t('log.title')}</h2>
			<Show
				when={props.rows().length > 0}
				fallback={<p class="text-[13px] text-muted">{t('log.empty')}</p>}
			>
				<ul class="m-0 flex max-h-[320px] list-none flex-col gap-1.5 overflow-y-auto p-0">
					<For each={props.rows()}>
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
		</article>
	);
}
