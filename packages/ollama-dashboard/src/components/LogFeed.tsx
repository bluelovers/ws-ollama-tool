import { For, Show } from 'solid-js';
import type { IOllamaLogRow } from 'ollama-log-parser/lib/log-row';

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
		<article class="log-feed">
			<h2>Recent log rows</h2>
			<Show
				when={props.rows().length > 0}
				fallback={<p class="log-empty">Waiting for log rows…</p>}
			>
				<ul>
					<For each={props.rows()}>
						{(row) => (
							<li>
								<span class={`kind kind-${row.kind}`}>{row.kind}</span>
								<code title={row.raw}>{row.raw}</code>
							</li>
						)}
					</For>
				</ul>
			</Show>
		</article>
	);
}
