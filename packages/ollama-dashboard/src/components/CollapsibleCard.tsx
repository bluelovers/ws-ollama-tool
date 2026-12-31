import { Show, createSignal } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { makePersisted } from '@solid-primitives/storage';

/** 可收合面板卡片 (Collapsible Panel Card) 型別 */
export interface ICollapsibleCardProps
{
	/** 收合狀態儲存鍵 (Storage Key)：各卡片以識別字區隔，語系切換不影響其有效性 */
	storageKey: string;
	/** 卡片標題 (Title)，同時作為收合開關的可點擊範圍 */
	title: string;
	/** 標題列右側附加控制項 (Header Extra)，收合時隨內容一併隱藏 */
	headerExtra?: JSX.Element;
	/** 卡片內容 (Body) */
	children?: JSX.Element;
}

/**
 * 可收合面板卡片 (Collapsible Panel Card)：統一 panel-card 外框、標題列與收合開關
 *
 * 收合狀態以 storageKey 寫入 localStorage，重新載入後沿用上次狀態；
 * 內容以 hidden 隱藏而非卸載，使子元件的 ref、捲動位置與圖表實例得以保留。
 *
 * @param props - 卡片屬性 (Card Props)
 */
export function CollapsibleCard(props: ICollapsibleCardProps)
{
	const [collapsed, setCollapsed] = makePersisted(
		createSignal(false),
		{ name: `ollama-dashboard.collapsed.${props.storageKey}` },
	);

	return (
		<article class="panel-card">
			<div class="mb-2 flex items-center justify-between gap-2">
				<h2 class="panel-title">
					<button
						type="button"
						class="panel-toggle"
						aria-expanded={collapsed() ? 'false' : 'true'}
						onClick={() => setCollapsed((current) => !current)}
					>
						{/** 收合指示箭頭 (Chevron)：展開時指向下方，收合時指向右方 */}
						<span
							aria-hidden="true"
							class={`inline-block text-[10px] transition-transform ${collapsed() ? '' : 'rotate-90'}`}
						>
							▸
						</span>
						{props.title}
					</button>
				</h2>
				<Show when={props.headerExtra}>
					<div class="flex items-center gap-1">{props.headerExtra}</div>
				</Show>
			</div>
			{/** 收合僅隱藏不卸載：卸載會使 canvas ref失效並中斷圖表實例 */}
			<div class={collapsed() ? 'hidden' : undefined}>
				{props.children}
			</div>
		</article>
	);
}
