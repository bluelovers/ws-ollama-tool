import {
	EnumOllamaLogKind,
	type IOllamaLogGinRow,
	type IOllamaLogRow,
	type IOllamaLogSlogRow,
} from 'ollama-log-parser/lib/log/log-row';
import { tzDayjsSafeParse } from 'dayjs-tz-helper';
import { formatTime } from '../utils/time-format';

/** 裝置記憶體細項 (Memory Breakdown)：從 llama-server 載入記錄萃取的 MiB 用量 */
export interface IMemoryBuffers
{
	/** CUDA0 模型權重緩衝 (MiB) */
	cudaModelMiB?: number;
	/** CUDA_Host 模型權重緩衝 (MiB) */
	cudaHostModelMiB?: number;
	/** CPU_Mapped 模型權重緩衝 (MiB) */
	cpuMappedModelMiB?: number;
	/** KV 快取緩衝 (MiB) */
	kvCacheMiB?: number;
	/** KV 快取量化格式，如 q8_0 */
	kvCacheType?: string;
	/** Indexer KV 快取緩衝 (MiB) */
	indexerKvMiB?: number;
	/** 循環記憶體緩衝 (MiB) */
	recurrentMiB?: number;
	/** CUDA0 運算緩衝 (MiB) */
	computeMiB?: number;
	/** 多模態 mmproj 運算緩衝 (MiB) */
	mmprojComputeMiB?: number;
	/** mmproj 權重大小 (MiB) */
	mmprojSizeMiB?: number;
	/** prompt cache 上限 (MiB) */
	promptCacheLimitMiB?: number;
	/** fit 後 CUDA0 預估使用 (MiB) */
	fitUsedMiB?: number;
	/** fit 後 CUDA0 預估剩餘 (MiB) */
	fitFreeMiB?: number;
	/** fit 耗時 (秒) */
	fitSeconds?: number;
	/** fit 摘要，如 "41 layers (27 overflowing)" */
	fitSummary?: string;
}

/** 模型規格資訊 (Model Info)：整合 slog template selection 與 llama print_info / llama_context */
export interface IModelInfo
{
	/** Ollama 模型名稱，如 registry.ollama.ai/library/qwen4-35b-opencode:latest */
	name?: string;
	/** 短名稱，如 qwen4-35b-opencode:latest */
	shortName?: string;
	/** 模型架構，如 qwen4exp */
	arch?: string;
	/** 模型類型，如 35B.A3B */
	modelType?: string;
	/** 參數量，如 55.52 B */
	modelParams?: string;
	/** 檔案量化類型，如 Q4_K - Medium */
	fileType?: string;
	/** 檔案大小，如 33.07 GiB (5.12 BPW) */
	fileSize?: string;
	/** 訓練上限 context 長度 */
	nCtxTrain?: number;
	/** 實際配置 context 長度 */
	nCtx?: number;
	/** batch 大小 */
	nBatch?: number;
	/** micro-batch 大小 */
	nUBatch?: number;
	/** 層數 */
	nLayer?: number;
	/** MoE 總專家數 */
	nExpert?: number;
	/** MoE 每 token 啟用專家數 */
	nExpertUsed?: number;
	/** 已卸載層數，如 42/42 */
	offloadedLayers?: string;
	/** flash attention 狀態 */
	flashAttn?: string;
	/** 是否含視覺編碼器 */
	hasVision?: boolean;
	/** template 渲染器，如 qwen4 */
	renderer?: string;
	/** template 能力清單，如 completion, vision, tools, thinking */
	capabilities?: string[];
	/** llama-server 啟動耗時 (秒) */
	startupSeconds?: number;
	/** 上下文是否小於模型訓練上限 */
	ctxLimited?: boolean;
	/** context checkpoint 上限數量 */
	checkpointMax?: number;
}

/** 伺服器環境摘要 (Server Info)：萃取自 slog 啟動訊息 */
export interface IServerInfo
{
	/** Ollama 版本，如 0.40.26 */
	version?: string;
	/** 監聽位址，如 [::]:11434 */
	listenAddr?: string;
	/** 關鍵環境設定鍵值 (排除空值與過長 origins) */
	config: Record<string, string>;
	/** 系統記憶體摘要 */
	systemMemory?: {
		total?: string;
		free?: string;
		freeSwap?: string;
	};
	/** GPU 推論裝置摘要 */
	gpuCompute?: {
		name?: string;
		description?: string;
		library?: string;
		compute?: string;
		driver?: string;
		total?: string;
		available?: string;
		budgetAvailable?: string;
		overhead?: string;
	};
	/** 被忽略的內顯說明 */
	droppedIgpu?: string;
	/** 已載入 runner 數量 */
	loadedRunners?: number;
	/** 啟動警告或狀態註記 */
	notes: string[];
}

/** 推論任務紀錄 (Inference Task)：以 (slotId, taskId) 去重累積的真實任務量測 */
export interface IInferenceTask
{
	/** 任務識別鍵，如 "0:49" */
	key: string;
	/** 槽位編號 */
	slotId: number;
	/** 任務編號 */
	taskId: number;
	/** prompt 總 token 數 */
	promptTokens: number;
	/** 最近一次 prompt processing 已處理 token 數 (累計值) */
	promptProcessedTokens: number;
	/** 最近一次 prompt processing 累計耗時 (秒) */
	promptProcessedSeconds: number;
	/** 最近一次 prompt processing 進度 (0..1) */
	progress: number;
	/** 最終 prompt eval 耗時 (ms) */
	promptEvalMs?: number;
	/** 最終 prompt eval token 數 */
	promptEvalTokens?: number;
	/** 最終 prompt eval 速率 (tok/s) */
	promptEvalTps?: number;
	/** 最終 eval (生成) 耗時 (ms) */
	evalMs?: number;
	/** 最終 eval (生成) token 數 */
	evalTokens?: number;
	/** 最終 eval (生成) 速率 (tok/s) */
	evalTps?: number;
	/** 最終總耗時 (ms) */
	totalMs?: number;
	/** 最終總 token 數 */
	totalTokens?: number;
	/** 峰值快取 / 進度位置 token 數 */
	peakCachedTokens: number;
	/** 起始快取命中 token 數 (扣除 0 重置前的首次非零值或完成時快取) */
	initialCachedTokens?: number;
	/** 停止時總 token 數 */
	stoppedTokens?: number;
	/** 是否發生 context 截斷 */
	truncated?: boolean;
	/** 是否觸發完整 prompt 重算 */
	fullReprocess?: boolean;
	/** 重用圖數量 */
	graphsReused?: number;
	/** 圖重配置 (同大小 / 異大小) */
	graphReallocSame?: number;
	graphReallocDiff?: number;
	/** 任務完成標記 */
	done: boolean;
	/** 最近關聯日誌時間標籤 */
	timeLabel?: string;
}

/** 推論相關 API 路徑判定 */
const __INFERENCE_PATH_PATTERN = /^\/(v1\/chat\/completions|v1\/completions|api\/chat|api\/generate|api\/embed|api\/embeddings)(\?|$)/;

/** 關鍵 Ollama 環境設定鍵名 */
const __INTERESTING_ENV_KEYS = new Set([
	'OLLAMA_CONTEXT_LENGTH',
	'OLLAMA_FLASH_ATTENTION',
	'OLLAMA_KV_CACHE_TYPE',
	'OLLAMA_KEEP_ALIVE',
	'OLLAMA_MAX_LOADED_MODELS',
	'OLLAMA_MAX_QUEUE',
	'OLLAMA_NUM_PARALLEL',
	'OLLAMA_VULKAN',
	'OLLAMA_GPU_OVERHEAD',
	'OLLAMA_LOAD_TIMEOUT',
]);

/**
 * 判斷 GIN 請求是否為推論類端點 (Inference Endpoint)
 *
 * @param path - 請求路徑
 * @returns 是否為推論端點
 */
export function isInferenceEndpoint(path: string): boolean
{
	return __INFERENCE_PATH_PATTERN.test(path);
}

/**
 * 解析 Go `map[K:V ...]` 格式的 `env` 屬性字串，僅保留關鍵設定項
 *
 * @param envRaw - slog `server config` 中的 `env` 字串
 * @returns 篩選後的設定鍵值表
 */
export function parseOllamaEnvMap(envRaw: string): Record<string, string>
{
	const result: Record<string, string> = {};
	const inner = envRaw.trim().replace(/^map\[/, '').replace(/\]$/, '');
	const pattern = /\b(OLLAMA_[A-Z0-9_]+):(\[[^\]]*\]|\S*)/g;
	for (const match of inner.matchAll(pattern))
	{
		const key = match[1];
		const value = match[2];
		if (__INTERESTING_ENV_KEYS.has(key) && value !== '')
		{
			result[key] = value;
		}
	}
	return result;
}

/**
 * 萃取 Ollama 日誌列自帶的時間戳 (Log Timestamp)
 *
 * - slog: 解析 RFC3339 `time`
 * - gin: 解析 `date` (`YYYY/MM/DD`) 與 `time` (`HH:mm:ss`)
 * - 其他格式 (如 `--no-log-timestamps` 的 llama.cpp) 回傳 undefined
 *
 * @param row - 日誌列
 * @returns epoch 毫秒；無自帶時間戳時為 undefined
 */
export function extractRowTimestampMs(row: IOllamaLogRow): number | undefined
{
	if (row.kind === EnumOllamaLogKind.SLOG)
	{
		const parsed = Date.parse(row.time);
		return Number.isFinite(parsed) ? parsed : undefined;
	}

	if (row.kind === EnumOllamaLogKind.GIN)
	{
		const normalized = `${row.date.replaceAll('/', '-')}T${row.time}`;
		const parsed = tzDayjsSafeParse(normalized);
		return parsed.isValid() ? parsed.valueOf() : undefined;
	}

	return undefined;
}

/**
 * 格式化日誌時間標籤：優先使用日誌自帶時間戳，否則沿用最後已知時間或事件接收時間
 *
 * @param row - 日誌列
 * @param fallbackAt - 備援 epoch 毫秒
 * @returns HH:MM:SS 字串
 */
export function formatRowTime(row: IOllamaLogRow, fallbackAt: number): string
{
	if (row.kind === EnumOllamaLogKind.GIN)
	{
		return row.time;
	}
	const ts = extractRowTimestampMs(row);
	return formatTime(ts ?? fallbackAt);
}

/**
 * 萃取 GIN 請求的完整端點標籤
 *
 * @param row - GIN 日誌列
 * @returns 如 "POST /v1/chat/completions"
 */
export function formatGinEndpoint(row: IOllamaLogGinRow): string
{
	return `${row.method} ${row.path}`;
}

/**
 * 縮短模型完整名稱 (Short Model Name)
 *
 * @param name - 完整模型名稱
 * @returns 去掉預設 registry prefix 後的短名
 */
export function shortenModelName(name: string): string
{
	return name
		.replace(/^registry\.ollama\.ai\/library\//, '')
		.replace(/^registry\.ollama\.ai\//, '');
}

/**
 * 將 slog 列資訊併入伺服器 / 模型摘要
 *
 * @param row - slog 日誌列
 * @param server - 伺服器環境摘要
 * @param model - 模型規格摘要
 */
export function extractSlogInfo(
	row: IOllamaLogSlogRow,
	server: IServerInfo,
	model: IModelInfo,
): void
{
	const { msg, attrs } = row;

	if (msg === 'server config' && attrs.env)
	{
		Object.assign(server.config, parseOllamaEnvMap(attrs.env));
		return;
	}

	const listenMatch = /^Listening on (\S+) \(version ([^)]+)\)/.exec(msg);
	if (listenMatch)
	{
		server.listenAddr = listenMatch[1];
		server.version = listenMatch[2];
		return;
	}

	if (msg === 'inference compute')
	{
		server.gpuCompute = {
			...server.gpuCompute,
			name: attrs.name,
			description: attrs.description,
			library: attrs.library,
			compute: attrs.compute,
			driver: attrs.driver,
			total: attrs.total,
			available: attrs.available,
		};
		return;
	}

	if (msg === 'dropping integrated GPU; to enable, set OLLAMA_IGPU_ENABLE=1')
	{
		const desc = [attrs.description, attrs.library].filter(Boolean).join(' · ');
		if (desc)
		{
			server.droppedIgpu = desc;
		}
		return;
	}

	if (msg === 'system memory')
	{
		server.systemMemory = {
			total: attrs.total,
			free: attrs.free,
			freeSwap: attrs.free_swap,
		};
		return;
	}

	if (msg === 'gpu memory')
	{
		server.gpuCompute = {
			...server.gpuCompute,
			budgetAvailable: attrs.available,
			available: attrs.free ?? server.gpuCompute?.available,
			overhead: attrs.overhead,
		};
		return;
	}

	if (msg === 'template selection')
	{
		if (attrs.model)
		{
			model.name = attrs.model;
			model.shortName = shortenModelName(attrs.model);
		}
		if (attrs.renderer)
		{
			model.renderer = attrs.renderer;
		}
		const capsSource = attrs.renderer_parser ?? attrs.chat_template;
		if (capsSource)
		{
			model.capabilities = capsSource.replace(/^\[|\]$/g, '').split(/\s+/).filter(Boolean);
		}
		return;
	}

	if (msg === 'loaded runners' && attrs.count !== undefined)
	{
		const count = Number(attrs.count);
		if (Number.isFinite(count))
		{
			server.loadedRunners = count;
		}
		return;
	}

	const startedMatch = /^llama-server started in (\d+(?:\.\d+)?) seconds$/.exec(msg);
	if (startedMatch)
	{
		model.startupSeconds = Number(startedMatch[1]);
		return;
	}

	if (msg.startsWith('disabling mmap'))
	{
		const note = attrs.reason ? `mmap disabled (${attrs.reason})` : 'mmap disabled';
		if (!server.notes.includes(note))
		{
			server.notes.push(note);
		}
	}
}

/**
 * 萃取 llama.cpp system_info 中的字串型旗標（如 ARCHS、FA_QUANTS），
 * 避免 `Number()` 轉成 `NaN`/`null` 後被誤判為啟用的布林旗標
 *
 * @param message - llama.cpp 原始訊息
 * @returns 字串旗標鍵值表
 */
export function extractSystemStringFlags(message: string): Record<string, string>
{
	const result: Record<string, string> = {};
	const pipeIdx = message.indexOf('|');
	if (pipeIdx === -1)
	{
		return result;
	}
	for (const segment of message.slice(pipeIdx + 1).split('|'))
	{
		const pair = segment.trim();
		const sepIdx = pair.lastIndexOf(' = ');
		if (sepIdx === -1)
		{
			continue;
		}
		const key = pair.slice(0, sepIdx).replace(/^[^\s:]+\s*:\s*/, '');
		const val = pair.slice(sepIdx + 3).trim();
		if (val !== '' && !/^\d+$/.test(val))
		{
			result[key] = val;
		}
	}
	return result;
}

/**
 * 萃取 llama.cpp 訊息中的模型、記憶體緩衝、FIT 結果與任務計時細節
 *
 * @param prefix - 正規化後的 llama 元件前綴
 * @param message - 冒號後訊息本文
 * @param model - 模型規格摘要
 * @param memory - 記憶體緩衝摘要
 * @param server - 伺服器摘要
 */
export function extractLlamaDetails(
	prefix: string,
	message: string,
	model: IModelInfo,
	memory: IMemoryBuffers,
	server: IServerInfo,
): void
{
	if (prefix === 'print_info')
	{
		const kvMatch = /^([a-z0-9_ ]+?)\s*=\s*(.+?)\s*$/.exec(message);
		if (!kvMatch)
		{
			return;
		}
		const [, key, rawVal] = kvMatch;
		switch (key)
		{
			case 'arch':
				model.arch = rawVal;
				break;
			case 'model type':
				model.modelType = rawVal;
				break;
			case 'model params':
				model.modelParams = rawVal;
				break;
			case 'file type':
				model.fileType = rawVal;
				break;
			case 'file size':
				model.fileSize = rawVal;
				break;
			case 'n_ctx_train':
				model.nCtxTrain = Number(rawVal);
				break;
			case 'n_layer':
				model.nLayer = Number(rawVal);
				break;
			case 'n_expert':
				model.nExpert = Number(rawVal);
				break;
			case 'n_expert_used':
				model.nExpertUsed = Number(rawVal);
				break;
		}
		return;
	}

	if (prefix === 'llama_context')
	{
		const kvMatch = /^([a-z0-9_]+)\s*=\s*(.+?)\s*$/.exec(message);
		if (kvMatch)
		{
			const [, key, rawVal] = kvMatch;
			if (key === 'n_ctx')
			{
				model.nCtx = Number(rawVal);
			}
			else if (key === 'n_batch')
			{
				model.nBatch = Number(rawVal);
			}
			else if (key === 'n_ubatch')
			{
				model.nUBatch = Number(rawVal);
			}
			else if (key === 'flash_attn')
			{
				model.flashAttn = rawVal;
			}
			return;
		}
		if (message.includes('the full capacity of the model will not be utilized'))
		{
			model.ctxLimited = true;
		}
		return;
	}

	if (prefix === 'load_tensors')
	{
		const offloadMatch = /^offloaded (\d+\/\d+) layers to GPU/.exec(message);
		if (offloadMatch)
		{
			model.offloadedLayers = offloadMatch[1];
			return;
		}
		const bufMatch = /^\s*(CUDA0|CUDA_Host|CPU_Mapped) model buffer size =\s*(\d+(?:\.\d+)?) MiB/.exec(message);
		if (bufMatch)
		{
			const val = Number(bufMatch[2]);
			if (bufMatch[1] === 'CUDA0')
			{
				memory.cudaModelMiB = val;
			}
			else if (bufMatch[1] === 'CUDA_Host')
			{
				memory.cudaHostModelMiB = val;
			}
			else
			{
				memory.cpuMappedModelMiB = val;
			}
		}
		return;
	}

	if (prefix === 'llama_kv_cache')
	{
		const sizeMatch = /^size =\s*(\d+(?:\.\d+)?) MiB \([^)]*\),\s*K \(([^)]+)\)/.exec(message);
		if (sizeMatch)
		{
			const size = Number(sizeMatch[1]);
			const kvType = sizeMatch[2];
			if (memory.kvCacheMiB === undefined)
			{
				memory.kvCacheMiB = size;
				memory.kvCacheType = kvType;
			}
			else
			{
				memory.indexerKvMiB = size;
			}
		}
		return;
	}

	if (prefix === 'llama_memory_recurrent')
	{
		const rsMatch = /^size =\s*(\d+(?:\.\d+)?) MiB/.exec(message);
		if (rsMatch)
		{
			memory.recurrentMiB = Number(rsMatch[1]);
		}
		return;
	}

	if (prefix === 'sched_reserve')
	{
		const computeMatch = /^\s*CUDA0 compute buffer size =\s*(\d+(?:\.\d+)?) MiB/.exec(message);
		if (computeMatch)
		{
			memory.computeMiB = Number(computeMatch[1]);
		}
		return;
	}

	if (prefix === 'mtmd_model_loader' && message.includes('has vision encoder'))
	{
		model.hasVision = true;
		return;
	}

	if (prefix === 'load_hparams')
	{
		const mmMatch = /^model size:\s*(\d+(?:\.\d+)?) MiB/.exec(message);
		if (mmMatch)
		{
			memory.mmprojSizeMiB = Number(mmMatch[1]);
		}
		return;
	}

	if (prefix === 'mtmd_context')
	{
		const mcMatch = /^\s*CUDA0 compute buffer size =\s*(\d+(?:\.\d+)?) MiB/.exec(message);
		if (mcMatch)
		{
			memory.mmprojComputeMiB = Number(mcMatch[1]);
		}
		return;
	}

	if (prefix === 'srv load_model')
	{
		const cacheMatch = /prompt cache is enabled, size limit:\s*(\d+(?:\.\d+)?) MiB/.exec(message);
		if (cacheMatch)
		{
			memory.promptCacheLimitMiB = Number(cacheMatch[1]);
			return;
		}
		const cpMatch = /context checkpoints enabled, max = (\d+)/.exec(message);
		if (cpMatch)
		{
			model.checkpointMax = Number(cpMatch[1]);
			return;
		}
		const mmWorstMatch = /estimated worst-case memory usage of mmproj is (\d+(?:\.\d+)?) MiB/.exec(message);
		if (mmWorstMatch)
		{
			memory.mmprojSizeMiB = memory.mmprojSizeMiB ?? Number(mmWorstMatch[1]);
		}
		return;
	}

	if (prefix === 'common_params_fit_impl')
	{
		const fitLineMatch = /^\s*-\s+\S+.*?:\s+(\d+ layers(?:\s+\([^)]+\))?),\s*(\d+) MiB used,\s*(\d+) MiB free/.exec(message);
		if (fitLineMatch)
		{
			memory.fitSummary = fitLineMatch[1];
			memory.fitUsedMiB = Number(fitLineMatch[2]);
			memory.fitFreeMiB = Number(fitLineMatch[3]);
		}
		return;
	}

	if (prefix === 'common_fit_params')
	{
		const fitTimeMatch = /fitting params to free memory took (\d+(?:\.\d+)?) seconds/.exec(message);
		if (fitTimeMatch)
		{
			memory.fitSeconds = Number(fitTimeMatch[1]);
		}
		return;
	}

	if (prefix === 'srv server_setup' && message.includes('CORS allows all origins'))
	{
		const note = 'no API key · CORS *';
		if (!server.notes.includes(note))
		{
			server.notes.push(note);
		}
	}
}

/**
 * 解析 slot 訊息本文，更新推論任務紀錄 (Task Telemetry)
 *
 * @param prefix - llama 元件前綴
 * @param message - 完整訊息
 * @param task - 目標任務物件
 */
export function updateTaskFromLlamaMessage(
	prefix: string,
	message: string,
	task: IInferenceTask,
): void
{
	const headerEnd = message.lastIndexOf('|');
	const body = headerEnd >= 0 ? message.slice(headerEnd + 1).trim() : message.trim();

	if (prefix === 'slot operator()')
	{
		const newPromptMatch = /^new prompt,.*?task\.n_tokens = (\d+)/.exec(body);
		if (newPromptMatch)
		{
			task.promptTokens = Number(newPromptMatch[1]);
			return;
		}
		if (body.startsWith('forcing full prompt re-processing'))
		{
			task.fullReprocess = true;
			return;
		}
		return;
	}

	if (prefix === 'slot print_timing')
	{
		const promptEvalMatch = /^prompt eval time =\s*(\d+(?:\.\d+)?) ms \/\s*(\d+) tokens \(\s*\d+(?:\.\d+)? ms per token,\s*(\d+(?:\.\d+)?) tokens per second\)/.exec(body);
		if (promptEvalMatch)
		{
			task.promptEvalMs = Number(promptEvalMatch[1]);
			task.promptEvalTokens = Number(promptEvalMatch[2]);
			task.promptEvalTps = Number(promptEvalMatch[3]);
			task.promptTokens = Math.max(task.promptTokens, task.promptEvalTokens);
			task.progress = 1;
			return;
		}
		const evalMatch = /^eval time =\s*(\d+(?:\.\d+)?) ms \/\s*(\d+) tokens \(\s*\d+(?:\.\d+)? ms per token,\s*(\d+(?:\.\d+)?) tokens per second\)/.exec(body);
		if (evalMatch)
		{
			task.evalMs = Number(evalMatch[1]);
			task.evalTokens = Number(evalMatch[2]);
			task.evalTps = Number(evalMatch[3]);
			return;
		}
		const totalMatch = /^total time =\s*(\d+(?:\.\d+)?) ms \/\s*(\d+) tokens/.exec(body);
		if (totalMatch)
		{
			task.totalMs = Number(totalMatch[1]);
			task.totalTokens = Number(totalMatch[2]);
			return;
		}
		const reusedMatch = /^graphs reused =\s*(\d+)/.exec(body);
		if (reusedMatch)
		{
			task.graphsReused = Number(reusedMatch[1]);
			return;
		}
		const reallocMatch = /^graph reallocs =\s*(\d+)\s*\/\s*(\d+)/.exec(body);
		if (reallocMatch)
		{
			task.graphReallocSame = Number(reallocMatch[1]);
			task.graphReallocDiff = Number(reallocMatch[2]);
		}
		return;
	}

	if (prefix === 'slot release')
	{
		const stopMatch = /^stop processing: n_tokens = (\d+), truncated = (\d+)/.exec(body);
		if (stopMatch)
		{
			task.stoppedTokens = Number(stopMatch[1]);
			task.truncated = Number(stopMatch[2]) !== 0;
			task.done = true;
		}
	}
}
