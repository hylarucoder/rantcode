/**
 * 全局常量定义
 *
 * 用于消除代码中的魔法数字和硬编码字符串
 */

// ============================================================================
// 超时相关常量
// ============================================================================

/** 进程 kill 超时时间 (ms) */
export const PROCESS_KILL_TIMEOUT = 1500

/** 进程检测超时时间 (ms) */
export const PROCESS_DETECTION_TIMEOUT = 2000

/** SDK 查询默认超时时间 (ms) - 10分钟 */
export const SDK_QUERY_DEFAULT_TIMEOUT = 600000

/** 版本检测超时时间 (ms) */
export const VERSION_CHECK_TIMEOUT = 1500

/** Shell 命令超时时间 (ms) */
export const SHELL_COMMAND_TIMEOUT_MS = 5000

/** ORPC 慢查询阈值 (ms) */
export const SLOW_ORPC_THRESHOLD_MS = 200

// ============================================================================
// 窗口相关常量
// ============================================================================

/** 主窗口默认宽度 */
export const MAIN_WINDOW_DEFAULT_WIDTH = 1200

/** 主窗口默认高度 */
export const MAIN_WINDOW_DEFAULT_HEIGHT = 800

/** 子窗口默认宽度 */
export const CHILD_WINDOW_DEFAULT_WIDTH = 800

/** 子窗口默认高度 */
export const CHILD_WINDOW_DEFAULT_HEIGHT = 600

/** 缩放应用防抖延迟 (ms) */
export const ZOOM_APPLY_DEBOUNCE_MS = 150

/** 标题栏覆盖高度 */
export const TITLE_BAR_OVERLAY_HEIGHT = 40

/** 标题栏覆盖背景色 */
export const TITLE_BAR_OVERLAY_COLOR = '#00000000'

/** 标题栏覆盖符号颜色 */
export const TITLE_BAR_OVERLAY_SYMBOL_COLOR = '#1f1f1f'

/** macOS 交通灯按钮位置 X */
export const TRAFFIC_LIGHT_POSITION_X = 12

/** macOS 交通灯按钮位置 Y */
export const TRAFFIC_LIGHT_POSITION_Y = 10

// ============================================================================
// 颜色相关常量
// ============================================================================

/** 透明背景色 */
export const TRANSPARENT_BACKGROUND_COLOR = '#00000000'

// ============================================================================
// 文件系统相关常量
// ============================================================================

/** 文件树最大深度 */
export const FS_TREE_MAX_DEPTH = 8

/** 文件树默认深度 */
export const FS_TREE_DEFAULT_DEPTH = 2

/** Git 命令最大缓冲区大小 (10MB) */
export const GIT_MAX_BUFFER_SIZE = 10 * 1024 * 1024

// ============================================================================
// 文档监听相关常量
// ============================================================================

/** 最大内联文件大小 (512KB) */
export const DOCS_MAX_INLINE_SIZE = 512 * 1024

/** 文件稳定性阈值 (ms) */
export const DOCS_FILE_STABILITY_THRESHOLD_MS = 200

/** 文件轮询间隔 (ms) */
export const DOCS_FILE_POLL_INTERVAL_MS = 3000

/** 防抖延迟 (ms) */
export const DOCS_DEBOUNCE_MS = 300

/** 监听器 TTL (ms) */
export const DOCS_WATCHER_TTL_MS = 30000

// ============================================================================
// 环境变量相关常量
// ============================================================================

/** NO_COLOR 环境变量值 */
export const NO_COLOR_VALUE = '1'

/** ANTHROPIC API 密钥环境变量名 */
export const ANTHROPIC_API_KEY_ENV = 'ANTHROPIC_API_KEY'

/** ANTHROPIC 认证令牌环境变量名 */
export const ANTHROPIC_AUTH_TOKEN_ENV = 'ANTHROPIC_AUTH_TOKEN'

/** ANTHROPIC 基础 URL 环境变量名 */
export const ANTHROPIC_BASE_URL_ENV = 'ANTHROPIC_BASE_URL'

// ============================================================================
// 忽略的目录名称
// ============================================================================

/** 默认忽略的目录列表 */
export const IGNORED_DIR_NAMES = [
  'node_modules',
  '.git',
  'dist',
  'out',
  'build',
  'coverage',
  '.next',
  '.nuxt',
  'target',
  'vendor',
  '.cache'
] as const

// ============================================================================
// 通知相关常量
// ============================================================================

/** 通知标题 - 执行完成 */
export const NOTIFICATION_TITLE_SUCCESS = '执行完成'

/** 通知标题 - 执行失败 */
export const NOTIFICATION_TITLE_FAILURE = '执行失败'

// ============================================================================
// 日志相关常量
// ============================================================================

/** 日志模块名称 */
export const LOG_MODULE_WINDOW_SERVICE = 'windowService'
export const LOG_MODULE_AUTO_LAUNCH = 'autoLaunch'
export const LOG_MODULE_DETECT = 'detect'

// ============================================================================
// 遥测相关常量
// ============================================================================

/** 遥测最大负载大小 (8KB) */
export const TELEMETRY_MAX_PAYLOAD_SIZE = 8192

// ============================================================================
// 时间单位常量
// ============================================================================

/** 一分钟的秒数 */
export const SECS_IN_MINUTE = 60

/** 一小时的分钟数 */
export const MINS_IN_HOUR = 60

/** 一天的小时数 */
export const HOURS_IN_DAY = 24

/** 一周的天数 */
export const DAYS_IN_WEEK = 7

/** 一秒的毫秒数 */
export const MS_IN_SECOND = 1000

/** 一分钟的毫秒数 */
export const MS_IN_MINUTE = 60_000

/** 一小时的毫秒数 */
export const MS_IN_HOUR = 3600_000

/** 一天的毫秒数 */
export const MS_IN_DAY = 86400_000

// ============================================================================
// React Query 配置常量
// ============================================================================

/** React Query 缓存时间 (30秒) */
export const REACT_QUERY_STALE_TIME = 30 * 1000

/** React Query 垃圾回收时间 (5分钟) */
export const REACT_QUERY_GC_TIME = 5 * 60 * 1000

/** React Query 重试次数 */
export const REACT_QUERY_RETRY = 1
