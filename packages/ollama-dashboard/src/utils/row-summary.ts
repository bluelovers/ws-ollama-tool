import { EnumOllamaLogKind, IOllamaLogRow } from 'ollama-log-parser/lib/log/log-row';

/**
 * 日誌摘要 (Row Summary)：以單行文字概括日誌列，
 * 供 LATEST LOG 卡片與其提示顯示
 *
 * @param row - 日誌列 (Log Row)
 * @returns 單行摘要 (Single-line Summary)
 */
export function summarizeRow(row: IOllamaLogRow): string
{
	switch (row.kind)
	{
		case EnumOllamaLogKind.SLOG:
			return `${row.level} · ${row.msg}`;
		case EnumOllamaLogKind.GIN:
			return `${row.method} ${row.path} · ${row.status} · ${row.latency}`;
		case EnumOllamaLogKind.LLAMA:
			return `${row.component.prefix}: ${row.message}`;
		case EnumOllamaLogKind.PARAMS:
			return Object.entries(row.params)
				.map(([key, value]) => `${key}=${value}`)
				.join(' ');
		default:
			return row.raw;
	}
}
