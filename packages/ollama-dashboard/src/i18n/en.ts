/**
 * 英文字典 (English Dictionary)：儀表板 UI 文案的來源語言 (Source Language)，
 * 結構即各語系字典共享的鍵契約 (Key Contract)
 */
export const dict = {
	status: {
		live: 'live',
		reconnecting: 'reconnecting',
	},
	stats: {
		eventsReceived: 'Events received',
		requests: 'Requests',
		cachedTokens: 'Cached tokens',
		latestLog: 'Latest log',
	},
	charts: {
		promptRate: 'Prompt processing speed (tokens/s)',
		latency: 'Request latency (ms)',
		byStatus: 'Requests by status',
	},
	series: {
		promptRate: 'tokens/s',
		latency: 'ms',
		requests: 'requests',
	},
	log: {
		title: 'Recent log rows',
		empty: 'Waiting for log rows…',
	},
	locale: {
		/** 切換鈕標籤 (Toggle Label)：以目標語言自身名稱 (Language Self-name) 顯示，供使用者辨識切換後語系 */
		toggle: '繁體中文',
	},
};

/** 字典契約 (Dictionary Contract)：各語系字典須完全符合的鍵與值型別 */
export type I18nDict = typeof dict;
