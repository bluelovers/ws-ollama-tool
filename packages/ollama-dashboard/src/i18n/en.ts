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
		filter: 'Filter rows…',
		kindAll: 'All kinds',
		follow: 'Follow',
		matched: 'Showing {{shown}} of {{total}}',
	},
	insights: {
		title: 'Log insights',
		empty: 'Waiting for log rows…',
		levels: 'Levels',
		sources: 'Top sources',
		messages: 'Top messages',
		attrKeys: 'Attribute keys',
		endpoints: 'Top endpoints',
		clients: 'Top clients',
		latency: 'Latency avg / max',
		components: 'Llama components',
		slots: 'Active slots',
		prompt: 'Prompt processing',
		cached: 'Cached events',
		memorySeqRm: 'Latest memory seq rm',
		graphRealloc: 'Latest graph realloc',
		params: 'Sampling params',
		build: 'Build',
		devices: 'Devices',
		system: 'System / ISA flags',
		listening: 'Listening on',
		verbosity: 'Verbosity',
		chatTemplate: 'Chat template',
		templateKwargs: 'Template kwargs',
		modelLoaded: 'Model loaded',
		slotsIdle: 'Slots idle',
		indexerKv: 'Indexer KV cache',
		rules: 'Guidance',
		rule: {
			tempZero: 'temp = 0 — greedy, deterministic output',
			tempHigh: 'temp {{value}} > 1.5 — distribution too flat',
			repeatHigh: 'repeat_penalty {{value}} > 1.3 — may break structured output',
			mirostat: 'mirostat {{value}} — top_p / top_k ignored',
			dry: 'dry_multiplier {{value}} > 0 — anti-repetition active',
		},
	},
	locale: {
		/** 切換鈕標籤 (Toggle Label)：以目標語言自身名稱 (Language Self-name) 顯示，供使用者辨識切換後語系 */
		toggle: '繁體中文',
	},
};

/** 字典契約 (Dictionary Contract)：各語系字典須完全符合的鍵與值型別 */
export type I18nDict = typeof dict;
