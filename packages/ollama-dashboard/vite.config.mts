import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import solid from '@solidjs/vite-plugin';

export default defineConfig({
	plugins: [
		tailwindcss(),
		solid({
			solid: {
				moduleName: '@solidjs/web',
			},
		}),
	],
	server: {
		/**
		 * 允許讀取上層套件原始檔：前端以型別與 enum 引用 ../../lib/log/log-row
		 */
		fs: {
			allow: ['..', '../..'],
		},
		/**
		 * SSE 端點轉發至獨立的 Node 服務，其餘請求由 Vite 處理
		 */
		proxy: {
			'/api': 'http://127.0.0.1:8787',
		},
	},
});
