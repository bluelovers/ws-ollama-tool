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
		filter: '篩選日誌列…',
		kindAll: '全部格式',
		follow: '追蹤',
		matched: '顯示 {{shown}} / {{total}}',
	},
	insights: {
		title: '日誌洞察',
		empty: '等待日誌列…',
		levels: '層級',
		sources: '熱門來源',
		messages: '熱門訊息',
		attrKeys: '屬性鍵',
		endpoints: '熱門端點',
		clients: '熱門用戶端',
		latency: '延遲 平均 / 最大',
		components: 'llama.cpp 元件',
		slots: '活動 slot',
		prompt: '提問處理',
		cached: '快取事件',
		memorySeqRm: '最新 memory seq rm',
		graphRealloc: '最新 graph realloc',
		params: '採樣參數',
		build: '建置資訊',
		devices: '裝置',
		system: '系統 / 指令集旗標',
		listening: '監聽位址',
		verbosity: '冗長度',
		chatTemplate: 'Chat template',
		templateKwargs: 'Template kwarg 支援',
		modelLoaded: '模型載入',
		slotsIdle: 'slots 閒置',
		indexerKv: 'Indexer KV 快取',
		rules: '指引',
		rule: {
			tempZero: 'temp = 0 — 貪婪採樣、確定性輸出',
			tempHigh: 'temp {{value}} > 1.5 — 分佈過度平坦',
			repeatHigh: 'repeat_penalty {{value}} > 1.3 — 易破壞結構化輸出',
			mirostat: 'mirostat {{value}} — top_p / top_k 被忽略',
			dry: 'dry_multiplier {{value}} > 0 — 反重複已啟用',
		},
	},
	locale: {
		toggle: 'English',
	},
};
