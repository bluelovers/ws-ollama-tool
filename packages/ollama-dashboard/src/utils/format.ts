/**
 * 格式化數字加上千分位 (Format Number)
 *
 * @param value - 數值
 * @returns 千分位字串
 */
export function formatCount(value: number): string
{
	return Math.round(value).toLocaleString('en-US');
}

/**
 * 格式化延遲時間 (Format Duration ms)
 *
 * 依量級自動選擇 ms / s / m，避免 120000 ms 或 0.9 ms 難以判讀
 *
 * @param ms - 毫秒數
 * @returns 可讀耗時字串
 */
export function formatDurationMs(ms: number): string
{
	if (!Number.isFinite(ms))
	{
		return '—';
	}
	if (ms < 1)
	{
		return `${Math.round(ms * 1000)} µs`;
	}
	if (ms < 1_000)
	{
		return `${ms < 10 ? ms.toFixed(1) : Math.round(ms)} ms`;
	}
	if (ms < 60_000)
	{
		return `${(ms / 1000).toFixed(2)} s`;
	}
	const mins = Math.floor(ms / 60_000);
	const secs = ((ms % 60_000) / 1000).toFixed(0);
	return `${mins}m ${secs}s`;
}

/**
 * 格式化 MiB 為 GiB / MiB (Format MiB)
 *
 * @param mib - MiB 數值
 * @returns 如 "8.09 GiB" 或 "672 MiB"
 */
export function formatMiB(mib: number): string
{
	if (mib >= 1024)
	{
		return `${(mib / 1024).toFixed(2)} GiB`;
	}
	return `${Math.round(mib)} MiB`;
}

/**
 * 從完整路徑擷取檔名 (Base Name)
 *
 * @param filePath - 檔案路徑
 * @returns 檔名
 */
export function baseName(filePath: string): string
{
	const parts = filePath.split(/[/\\]/);
	return parts[parts.length - 1] || filePath;
}
