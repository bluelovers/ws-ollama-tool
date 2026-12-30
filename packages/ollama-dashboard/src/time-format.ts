import { tzDayjsSafeParse } from 'dayjs-tz-helper';

/**
 * 時間標籤 (Time Label)：統一以 24 小時制顯示本地時間，
 * 使圖表橫軸、統計卡片與日誌清單的時間格式一致
 *
 * @param at - epoch 毫秒
 * @returns HH:MM:SS 字串
 */
export function formatTime(at: number): string
{
	return tzDayjsSafeParse(at).format('HH:mm:ss');
}
