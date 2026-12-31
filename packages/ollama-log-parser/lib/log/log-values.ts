/**
 * Ollama 日誌已知值列舉 (Known Value Enums)
 *
 * 收錄各日誌格式 (Log Kind) 已出現的去重值 (Deduped Values)：
 * 成員值為日誌原文，成員名以大寫蛇形 (SNAKE_CASE) 表示，
 * 對應欄位以列舉聯集字串引用，未收錄值仍可表示
 */

/** slog 日誌層級 (Slog Level) */
export enum EnumOllamaLogSlogLevel
{
	/** 資訊 */
	INFO = 'INFO',
	/** 警告 */
	WARN = 'WARN',
}

/** slog 屬性鍵 (Slog Attr Key)：msg 之後的 key=value 鍵名 */
export enum EnumOllamaLogSlogAttrKey
{
	/** Ollama 函式庫路徑 */
	OLLAMA_LIBRARY_PATH = 'OLLAMA_LIBRARY_PATH',
	/** 是否可用 */
	AVAILABLE = 'available',
	/** 對話範本 */
	CHAT_TEMPLATE = 'chat_template',
	/** 執行指令 */
	CMD = 'cmd',
	CONPUTE = 'compute',
	/** 連續失敗次數 */
	CONSECUTIVE_FAILURES = 'consecutive_failures',
	/** 數量 */
	COUNT = 'count',
	/** 預設 context 長度 */
	DEFAULT_NUM_CTX = 'default_num_ctx',
	/** 描述 */
	DESCRIPTION = 'description',
	/** 詳細內容 */
	DETAIL = 'detail',
	/** 驅動程式 */
	DRIVER = 'driver',
	/** 環境變數 */
	ENV = 'env',
	/** 錯誤訊息 */
	ERROR = 'error',
	/** 額外環境變數 */
	EXTRA_ENVS = 'extra_envs',
	/** 過濾器編號 */
	FILTER_ID = 'filter_id',
	/** 可用量 */
	FREE = 'free',
	/** 可用 Swap 量 */
	FREE_SWAP = 'free_swap',
	/** Go 範本 */
	GO_TEMPLATE = 'go_template',
	/** Harmony 範本 */
	HARMONY = 'harmony',
	/** 編號 */
	ID = 'id',
	/** 函式庫目錄 */
	LIB_DIRS = 'libDirs',
	/** 函式庫目錄 */
	LIBDIRS = 'libdirs',
	/** 函式庫 */
	LIBRARY = 'library',
	/** 收集列數 */
	LINES_CAPTURED = 'lines_captured',
	/** 最小值 */
	MINIMUM = 'minimum',
	/** 模型識別 */
	MODEL = 'model',
	/** 名稱 */
	NAME = 'name',
	/** 開銷 */
	OVERHEAD = 'overhead',
	/** 解析器 */
	PARSER = 'parser',
	/** PCI 裝置識別碼 */
	PCI_ID = 'pci_id',
	PROJECTOR = 'projector',
	/** 原因 */
	REASON = 'reason',
	/** 渲染器 */
	RENDERER = 'renderer',
	/** 渲染器與解析器組合 */
	RENDERER_PARSER = 'renderer_parser',
	/** 已選取項目 */
	SELECTED = 'selected',
	/** 狀態 */
	STATUS = 'status',
	/** 總量 */
	TOTAL = 'total',
	/** VRAM 總量 */
	TOTAL_VRAM = 'total_vram',
	/** 類型 */
	TYPE = 'type',
	WAIT = 'wait',
}

/** GIN HTTP 方法 (Gin Method) */
export enum EnumOllamaLogGinMethod
{
	/** 讀取資源 */
	GET = 'GET',
	/** 僅回傳表頭 */
	HEAD = 'HEAD',
	/** 提交／建立資源 */
	POST = 'POST',
}

/** GIN 請求路徑 (Gin Path) */
export enum EnumOllamaLogGinPath
{
	/** 根路徑 */
	ROOT = '/',
	/** 建立模型 */
	API_CREATE = '/api/create',
	/** 模型推薦（實驗性） */
	API_EXPERIMENTAL_MODEL_RECOMMENDATIONS = '/api/experimental/model-recommendations',
	API_ME = '/api/me',
	/** 執行中的模型 */
	API_PS = '/api/ps',
	/** 模型資訊 */
	API_SHOW = '/api/show',
	/** 模型清單 */
	API_TAGS = '/api/tags',
	/** 版本資訊 */
	API_VERSION = '/api/version',
	/** 健康檢查 */
	HEALTH = '/health',
	/** LoRA 適配器清單 */
	LORA_ADAPTERS = '/lora-adapters',
	/** 監控指標 */
	METRICS = '/metrics',
	MODELS = '/models',
	/** 伺服器屬性 */
	PROPS = '/props',
	/** slot 狀態 */
	SLOTS = '/slots',
	/** OpenAI 相容聊天完成 */
	V1_CHAT_COMPLETIONS = '/v1/chat/completions',
	/** OpenAI 相容模型清單 */
	V1_MODELS = '/v1/models',
}

/** llama.cpp 元件前綴 (Llama Prefix)：空白正規化後的完整前綴，如 slot print_timing */
export enum EnumOllamaLogLlamaPrefix
{
	ADD = 'add',
	CMN_COMMON_CONTE = 'cmn common_conte',
	CMN_COMMON_FIT_A = 'cmn common_fit_a',
	CMN_COMMON_INIT_ = 'cmn common_init_',
	/** common 參數資訊列印 */
	CMN_COMMON_PARAM = 'cmn common_param',
	CMN_INIT = 'cmn init',
	COMMON_FIT_PARAMS = 'common_fit_params',
	/** 記憶體配置明細列印 */
	COMMON_MEMORY_BREAKDOWN_PRINT = 'common_memory_breakdown_print',
	COMMON_PARAMS_FIT_IMPL = 'common_params_fit_impl',
	/** 取得虛擬 batch */
	GET_DUMMY_BATCH = 'get_dummy_batch',
	/** CUDA 後端初始化 */
	GGML_CUDA_INIT = 'ggml_cuda_init',
	INIT_ROTATION = 'init_rotation',
	/** context 建立與管理 */
	LLAMA_CONTEXT = 'llama_context',
	/** KV 快取元件 */
	LLAMA_KV_CACHE = 'llama_kv_cache',
	/** 循環記憶體元件 */
	LLAMA_MEMORY_RECURRENT = 'llama_memory_recurrent',
	/** 模型檔案載入 */
	LLAMA_MODEL_LOADER = 'llama_model_loader',
	/** 模型裝置準備 */
	LLAMA_PREPARE_MODEL_DEVICES = 'llama_prepare_model_devices',
	LOAD = 'load',
	/** 運算後端載入 */
	LOAD_BACKEND = 'load_backend',
	/** 超參數載入 */
	LOAD_HPARAMS = 'load_hparams',
	/** 模型張量載入 */
	LOAD_TENSORS = 'load_tensors',
	/** 多模態後端 */
	MTMD_BACKENDS = 'mtmd_backends',
	/** 多模態 context */
	MTMD_CONTEXT = 'mtmd_context',
	/** 多模態模型載入 */
	MTMD_MODEL_LOADER = 'mtmd_model_loader',
	/** 函式物件呼叫 */
	OPERATOR = 'operator()',
	/** 資訊列印 */
	PRINT_INFO = 'print_info',
	/** 運算中繼資料預留 */
	RESERVE_COMPUTE_META = 'reserve_compute_meta',
	/** 輸出配置預留 */
	RESERVE_OUTPUT = 'reserve_output',
	/** 融合運算解析 */
	RESOLVE_FUSED_OPS = 'resolve_fused_ops',
	/** 計算圖重配置排程 */
	SCHED_GRAPH_REALLOC = 'sched_graph_realloc',
	SCHED_RESERVE = 'sched_reserve',
	/** slot 建立前檢查 */
	SLOT_CREATE_CHECK = 'slot create_check',
	/** slot 多模態編碼 */
	SLOT_ENCODE_MTMD_ = 'slot encode_mtmd_',
	/** slot 取樣器初始化 */
	SLOT_INIT_SAMPLER = 'slot init_sampler',
	/** slot 啟動 */
	SLOT_LAUNCH_SLOT_ = 'slot launch_slot_',
	/** slot 模型載入 */
	SLOT_LOAD_MODEL = 'slot load_model',
	SLOT_OPERATOR = 'slot operator()',
	/** slot 計時列印 */
	SLOT_PRINT_TIMING = 'slot print_timing',
	/** slot prompt 儲存 */
	SLOT_PROMPT_SAVE = 'slot prompt_save',
	/** slot 釋放 */
	SLOT_RELEASE = 'slot release',
	/** slot 選取 */
	SLOT_SELECT = 'slot select',
	/** 投機解碼元件 */
	SPEC_COMMON_SPECU = 'spec common_specu',
	SRV_ALLOC = 'srv alloc',
	SRV_FIND_BETTER = 'srv find_better',
	/** server 初始化 */
	SRV_INIT = 'srv init',
	/** server 監聽器初始化 */
	SRV_INIT_LISTENE = 'srv init_listene',
	SRV_LLAMA_SERVER = 'srv llama_server',
	SRV_LOAD = 'srv load',
	/** server 模型載入 */
	SRV_LOAD_MODEL = 'srv load_model',
	SRV_OPERATOR = 'srv operator()',
	/** server prompt 儲存 */
	SRV_PROMPT_SAVE = 'srv prompt_save',
	/** server 監聽事件 */
	SRV_SERVER_ON_LI = 'srv server_on_li',
	SRV_SERVER_RUN_I = 'srv server_run_i',
	/** server 設置 */
	SRV_SERVER_SETUP = 'srv server_setup',
	SRV_SERVER_STREA = 'srv server_strea',
	/** server 停止 */
	SRV_STOP = 'srv stop',
	SRV_UPDATE = 'srv update',
	/** server prompt 更新 */
	SRV_UPDATE_PROMP = 'srv update_promp',
	/** server slots 狀態更新 */
	SRV_UPDATE_SLOTS = 'srv update_slots',
	/** 預熱 */
	WARMUP = 'warmup',
}

/** 縮排參數鍵 (Params Key)：sampler params 區塊的 key = value 鍵名 */
export enum EnumOllamaLogParamsKey
{
	/** 自適應衰減 */
	ADAPTIVE_DECAY = 'adaptive_decay',
	/** 自適應目標值 */
	ADAPTIVE_TARGET = 'adaptive_target',
	/** DRY 允許重複長度 */
	DRY_ALLOWED_LENGTH = 'dry_allowed_length',
	/** DRY 懲罰基底 */
	DRY_BASE = 'dry_base',
	/** DRY 係數 */
	DRY_MULTIPLIER = 'dry_multiplier',
	/** DRY 懲罰回看列數 */
	DRY_PENALTY_LAST_N = 'dry_penalty_last_n',
	/** 頻率懲罰 */
	FREQUENCY_PENALTY = 'frequency_penalty',
	/** 最小機率閾值 */
	MIN_P = 'min_p',
	/** Mirostat 模式 */
	MIROSTAT = 'mirostat',
	/** Mirostat 目標熵 */
	MIROSTAT_ENT = 'mirostat_ent',
	/** Mirostat 學習率 */
	MIROSTAT_LR = 'mirostat_lr',
	/** 出現懲罰 */
	PRESENCE_PENALTY = 'presence_penalty',
	/** 重複懲罰回看列數 */
	REPEAT_LAST_N = 'repeat_last_n',
	/** 重複懲罰 */
	REPEAT_PENALTY = 'repeat_penalty',
	/** 溫度 */
	TEMP = 'temp',
	/** Top-k 取樣候選數 */
	TOP_K = 'top_k',
	/** Top-n sigma 取樣 */
	TOP_N_SIGMA = 'top_n_sigma',
	/** Top-p 累積機率門檻 */
	TOP_P = 'top_p',
	/** 典型取樣機率門檻 */
	TYPICAL_P = 'typical_p',
	/** XTC 機率 */
	XTC_PROBABILITY = 'xtc_probability',
	/** XTC 閾值 */
	XTC_THRESHOLD = 'xtc_threshold',
}

/** system_info 的旗標群組 (System Info Group)：旗標所屬後端，如 CUDA */
export enum EnumOllamaLogSystemInfoGroup
{
	/** CUDA 後端的旗標群組 */
	CUDA = 'CUDA',
}

/** system_info 的指令集與後端旗標 (System Info Flag)，如 AVX2 */
export enum EnumOllamaLogSystemInfoFlag
{
	ARCHS = 'ARCHS',
	/** 進階向量擴充指令集 */
	AVX = 'AVX',
	/** 進階向量擴充 2 指令集 */
	AVX2 = 'AVX2',
	/** 位元操作指令集 2 */
	BMI2 = 'BMI2',
	/** FP16 轉換指令集 */
	F16C = 'F16C',
	/** FlashAttention 量化支援 */
	FA_QUANTS = 'FA_QUANTS',
	/** 融合乘加指令集 */
	FMA = 'FMA',
	/** llamafile 內建 CPU 後端 */
	LLAMAFILE = 'LLAMAFILE',
	/** OpenMP 平行處理 */
	OPENMP = 'OPENMP',
	/** 權重重打包支援 */
	REPACK = 'REPACK',
	/** 串流 SIMD 擴充第三版指令集 */
	SSE3 = 'SSE3',
	/** 強化 SSE3 指令集 */
	SSSE3 = 'SSSE3',
	/** GGML 計算圖執行支援 */
	USE_GRAPHS = 'USE_GRAPHS',
}

/** template 的 kwarg 名稱 (Template Kwarg)：模板對該參數的支援狀態來源 */
export enum EnumOllamaLogTemplateKwarg
{
	/** 是否保留推理內容 (Reasoning) 的 kwarg */
	PRESERVE_REASONING = 'preserve_reasoning',
}

/** device_info 的裝置識別 (Device Id)：裝置清單中的欄位名稱 */
export enum EnumOllamaLogDeviceId
{
	/** 中央處理器 */
	CPU = 'CPU',
	/** 第 0 號 CUDA 裝置 */
	CUDA0 = 'CUDA0',
}
