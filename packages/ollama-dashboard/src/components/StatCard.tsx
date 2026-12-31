import { Show } from 'solid-js';
import { CollapsibleCard } from './CollapsibleCard';

/** 統計卡片 (Stat Card) 型別：即時數值的單一顯示單元 */
export interface IStatCardProps
{
	/** 收合狀態儲存鍵 (Storage Key)：各卡片固定識別字，不隨語系文案變動 */
	storageKey: string;
	/** 卡片標題 (Title) */
	title: string;
	/** 顯示值 (Value)，以函式求值以保持響應式 */
	value: () => string;
	/** 補充說明 (Hint)，可為函式或字串 */
	hint?: string | (() => string | undefined);
}

/**
 * 統計卡片 (Stat Card)
 *
 * @param props - 卡片屬性 (Card Props)
 */
export function StatCard(props: IStatCardProps)
{
	const hintText = () => (typeof props.hint === 'function' ? props.hint() : props.hint);

	return (
		<CollapsibleCard storageKey={props.storageKey} title={props.title}>
			{/** 統計值固定單行，超出時以省略號收斂，避免撐破卡片版面 */}
			<p class="m-0 truncate text-[24px] font-bold leading-tight">{props.value()}</p>
			<Show when={hintText()}>
				{(text) => (
					<p class="mb-0 mt-1.5 truncate text-xs text-muted" title={text()}>{text()}</p>
				)}
			</Show>
		</CollapsibleCard>
	);
}
