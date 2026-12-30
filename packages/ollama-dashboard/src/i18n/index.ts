import { createMemo, createSignal } from 'solid-js';
import { flatten, resolveTemplate, translator } from '@solid-primitives/i18n';
import { makePersisted } from '@solid-primitives/storage';
import { dict as enDict } from './en';
import type { I18nDict } from './en';
import { dict as zhTWDict } from './zh-TW';

/** 支援語系 (Supported Locales)：BCP 47 語言標籤 (Language Tag) */
export const enum EnumLocale
{
	en = 'en',
	zhTW = 'zh-TW',
}

/** 語系字典表 (Locale Dictionaries)：各語系文案，結構由 I18nDict 統一 */
const dictionaries: Record<EnumLocale, I18nDict> = {
	[EnumLocale.en]: enDict,
	[EnumLocale.zhTW]: zhTWDict,
};

/** 目前語系 (Current Locale)：以 localStorage 記憶選擇，重載後沿用；切換後所有 t() 呼叫端同步重新取值 */
export const [locale, setLocale] = makePersisted(createSignal<EnumLocale>(EnumLocale.en), {
	name: 'ollama-dashboard.locale',
});

/** 攤平字典 (Flattened Dictionary)：以點分隔路徑 (Dot Path) 供 translator 查表，語系變更時重建 */
const dict = createMemo(() => flatten(dictionaries[locale()]));

/** 翻譯函式 (Translator)：取目前語系文案，{{ }} 模板變數由 resolveTemplate 解析 */
export const t = translator(dict, resolveTemplate);
