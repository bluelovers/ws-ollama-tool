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
	INFO = 'INFO',
	WARN = 'WARN',
}

/** slog 屬性鍵 (Slog Attr Key)：msg 之後的 key=value 鍵名 */
export enum EnumOllamaLogSlogAttrKey
{
	OLLAMA_LIBRARY_PATH = 'OLLAMA_LIBRARY_PATH',
	AVAILABLE = 'available',
	CHAT_TEMPLATE = 'chat_template',
	CMD = 'cmd',
	COMPUTE = 'compute',
	CONSECUTIVE_FAILURES = 'consecutive_failures',
	COUNT = 'count',
	DEFAULT_NUM_CTX = 'default_num_ctx',
	DESCRIPTION = 'description',
	DETAIL = 'detail',
	DRIVER = 'driver',
	ENV = 'env',
	ERROR = 'error',
	EXTRA_ENVS = 'extra_envs',
	FILTER_ID = 'filter_id',
	FREE = 'free',
	FREE_SWAP = 'free_swap',
	GO_TEMPLATE = 'go_template',
	HARMONY = 'harmony',
	ID = 'id',
	LIB_DIRS = 'libDirs',
	LIBDIRS = 'libdirs',
	LIBRARY = 'library',
	LINES_CAPTURED = 'lines_captured',
	MINIMUM = 'minimum',
	MODEL = 'model',
	NAME = 'name',
	OVERHEAD = 'overhead',
	PARSER = 'parser',
	PCI_ID = 'pci_id',
	PROJECTOR = 'projector',
	REASON = 'reason',
	RENDERER = 'renderer',
	RENDERER_PARSER = 'renderer_parser',
	SELECTED = 'selected',
	STATUS = 'status',
	TOTAL = 'total',
	TOTAL_VRAM = 'total_vram',
	TYPE = 'type',
	WAIT = 'wait',
}

/** GIN HTTP 方法 (Gin Method) */
export enum EnumOllamaLogGinMethod
{
	GET = 'GET',
	HEAD = 'HEAD',
	POST = 'POST',
}

/** GIN 請求路徑 (Gin Path) */
export enum EnumOllamaLogGinPath
{
	ROOT = '/',
	API_CREATE = '/api/create',
	API_EXPERIMENTAL_MODEL_RECOMMENDATIONS = '/api/experimental/model-recommendations',
	API_ME = '/api/me',
	API_PS = '/api/ps',
	API_SHOW = '/api/show',
	API_TAGS = '/api/tags',
	API_VERSION = '/api/version',
	HEALTH = '/health',
	LORA_ADAPTERS = '/lora-adapters',
	METRICS = '/metrics',
	MODELS = '/models',
	PROPS = '/props',
	SLOTS = '/slots',
	V1_CHAT_COMPLETIONS = '/v1/chat/completions',
	V1_MODELS = '/v1/models',
}

/** llama.cpp 元件前綴 (Llama Prefix)：空白正規化後的完整前綴，如 slot print_timing */
export enum EnumOllamaLogLlamaPrefix
{
	ADD = 'add',
	CMN_COMMON_CONTE = 'cmn common_conte',
	CMN_COMMON_FIT_A = 'cmn common_fit_a',
	CMN_COMMON_INIT_ = 'cmn common_init_',
	CMN_COMMON_PARAM = 'cmn common_param',
	CMN_INIT = 'cmn init',
	COMMON_FIT_PARAMS = 'common_fit_params',
	COMMON_MEMORY_BREAKDOWN_PRINT = 'common_memory_breakdown_print',
	COMMON_PARAMS_FIT_IMPL = 'common_params_fit_impl',
	GET_DUMMY_BATCH = 'get_dummy_batch',
	GGML_CUDA_INIT = 'ggml_cuda_init',
	INIT_ROTATION = 'init_rotation',
	LLAMA_CONTEXT = 'llama_context',
	LLAMA_KV_CACHE = 'llama_kv_cache',
	LLAMA_MEMORY_RECURRENT = 'llama_memory_recurrent',
	LLAMA_MODEL_LOADER = 'llama_model_loader',
	LLAMA_PREPARE_MODEL_DEVICES = 'llama_prepare_model_devices',
	LOAD = 'load',
	LOAD_BACKEND = 'load_backend',
	LOAD_HPARAMS = 'load_hparams',
	LOAD_TENSORS = 'load_tensors',
	MTMD_BACKENDS = 'mtmd_backends',
	MTMD_CONTEXT = 'mtmd_context',
	MTMD_MODEL_LOADER = 'mtmd_model_loader',
	OPERATOR = 'operator()',
	PRINT_INFO = 'print_info',
	RESERVE_COMPUTE_META = 'reserve_compute_meta',
	RESERVE_OUTPUT = 'reserve_output',
	RESOLVE_FUSED_OPS = 'resolve_fused_ops',
	SCHED_GRAPH_REALLOC = 'sched_graph_realloc',
	SCHED_RESERVE = 'sched_reserve',
	SLOT_CREATE_CHECK = 'slot create_check',
	SLOT_ENCODE_MTMD_ = 'slot encode_mtmd_',
	SLOT_INIT_SAMPLER = 'slot init_sampler',
	SLOT_LAUNCH_SLOT_ = 'slot launch_slot_',
	SLOT_LOAD_MODEL = 'slot load_model',
	SLOT_OPERATOR = 'slot operator()',
	SLOT_PRINT_TIMING = 'slot print_timing',
	SLOT_PROMPT_SAVE = 'slot prompt_save',
	SLOT_RELEASE = 'slot release',
	SLOT_SELECT = 'slot select',
	SPEC_COMMON_SPECU = 'spec common_specu',
	SRV_ALLOC = 'srv alloc',
	SRV_FIND_BETTER = 'srv find_better',
	SRV_INIT = 'srv init',
	SRV_INIT_LISTENE = 'srv init_listene',
	SRV_LLAMA_SERVER = 'srv llama_server',
	SRV_LOAD = 'srv load',
	SRV_LOAD_MODEL = 'srv load_model',
	SRV_OPERATOR = 'srv operator()',
	SRV_PROMPT_SAVE = 'srv prompt_save',
	SRV_SERVER_ON_LI = 'srv server_on_li',
	SRV_SERVER_RUN_I = 'srv server_run_i',
	SRV_SERVER_SETUP = 'srv server_setup',
	SRV_SERVER_STREA = 'srv server_strea',
	SRV_STOP = 'srv stop',
	SRV_UPDATE = 'srv update',
	SRV_UPDATE_PROMP = 'srv update_promp',
	SRV_UPDATE_SLOTS = 'srv update_slots',
	WARMUP = 'warmup',
}

/** 縮排參數鍵 (Params Key)：sampler params 區塊的 key = value 鍵名 */
export enum EnumOllamaLogParamsKey
{
	ADAPTIVE_DECAY = 'adaptive_decay',
	ADAPTIVE_TARGET = 'adaptive_target',
	DRY_ALLOWED_LENGTH = 'dry_allowed_length',
	DRY_BASE = 'dry_base',
	DRY_MULTIPLIER = 'dry_multiplier',
	DRY_PENALTY_LAST_N = 'dry_penalty_last_n',
	FREQUENCY_PENALTY = 'frequency_penalty',
	MIN_P = 'min_p',
	MIROSTAT = 'mirostat',
	MIROSTAT_ENT = 'mirostat_ent',
	MIROSTAT_LR = 'mirostat_lr',
	PRESENCE_PENALTY = 'presence_penalty',
	REPEAT_LAST_N = 'repeat_last_n',
	REPEAT_PENALTY = 'repeat_penalty',
	TEMP = 'temp',
	TOP_K = 'top_k',
	TOP_N_SIGMA = 'top_n_sigma',
	TOP_P = 'top_p',
	TYPICAL_P = 'typical_p',
	XTC_PROBABILITY = 'xtc_probability',
	XTC_THRESHOLD = 'xtc_threshold',
}
