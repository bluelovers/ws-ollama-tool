import type { I18nDict } from './en';

/**
 * 繁體中文字典 (Traditional Chinese Dictionary)：鍵結構須與英文字典一致，由 I18nDict 型別約束；
 * 技術單位 (tokens/s、ms、token) 保留原文錨點 (Technical Term Anchor)
 */
export const dict: I18nDict = {
	status: {
		live: '在線',
		reconnecting: '重新連線中',
	},
	stats: {
		eventsReceived: '已接收事件',
		requests: '請求數',
		cachedTokens: '快取 token 數',
		latestLog: '最新日誌',
	},
	charts: {
		promptRate: '提問處理速率 (tokens/s)',
		latency: '請求延遲 (ms)',
		byStatus: '請求狀態分佈',
	},
	series: {
		promptRate: 'tokens/s',
		latency: 'ms',
		requests: '請求',
	},
	log: {
		title: '最近日誌列',
		empty: '等待日誌列…',
	},
	locale: {
		toggle: 'English',
	},
};
