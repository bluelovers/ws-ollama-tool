import { Show } from 'solid-js';

/** 統計卡片 (Stat Card) 型別：即時數值的單一顯示單元 */
export interface IStatCardProps
{
	/** 卡片標題 (Title) */
	title: string;
	/** 顯示值 (Value)，以函式求值以保持響應式 */
	value: () => string;
	/** 補充說明 (Hint)，如最新日誌訊息 */
	hint?: string;
}

/**
 * 統計卡片 (Stat Card)
 *
 * @param props - 卡片屬性 (Card Props)
 */
export function StatCard(props: IStatCardProps)
{
	return (
		<article class="panel-card">
			<h2 class="panel-title">{props.title}</h2>
			{/** 統計值固定單行，超出時以省略號收斂，避免撐破卡片版面 */}
			<p class="m-0 truncate text-[26px] font-bold">{props.value()}</p>
			<Show when={props.hint}>
				<p class="mb-0 mt-1.5 truncate text-xs text-muted" title={props.hint}>{props.hint}</p>
			</Show>
		</article>
	);
}
