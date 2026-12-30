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
		<article class="stat-card">
			<h2>{props.title}</h2>
			<p class="stat-value">{props.value()}</p>
			<Show when={props.hint}>
				<p class="stat-hint" title={props.hint}>{props.hint}</p>
			</Show>
		</article>
	);
}
