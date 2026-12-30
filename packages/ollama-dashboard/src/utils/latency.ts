/** 延遲單位換算表 (Latency Units)：單位字串 → 毫秒 */
const __UNITS_TO_MS: Record<string, number> = {
	h: 3_600_000,
	m: 60_000,
	s: 1000,
	ms: 1,
	'µs': 0.001,
	us: 0.001,
};

/**
 * 解析 GIN 回應延遲字串為毫秒 (Latency Parsing)
 *
 * 支援複合格式（如 `1m10s`）與小數（如 `48.38ms`）；無法辨識任何單位時回傳 null，
 * 讓呼叫端略過該筆量測而非以 0 值誤導圖表。
 *
 * @param latency - 延遲原始字串 (Latency Raw String)
 * @returns 毫秒數，格式無法解析時為 null
 */
export function parseLatencyMs(latency: string): number | null
{
	/**
	 * 單位比對須由長到短（ms 先於 m），否則 `48ms` 會先命中 m 而誤算為分鐘
	 */
	const matches = latency.matchAll(/(\d+(?:\.\d+)?)(ms|µs|us|h|m|s)/g);

	let total = 0;
	let matched = false;
	for (const match of matches)
	{
		total += Number(match[1]) * (__UNITS_TO_MS[match[2]] ?? 0);
		matched = true;
	}

	return matched ? total : null;
}
