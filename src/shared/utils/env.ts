/**
 * 统一的环境变量处理工具
 *
 * 用于消除各个 runner 中重复的环境变量构建逻辑
 */

/**
 * 构建基础环境变量，继承当前进程环境并添加通用配置
 * @param base - 基础环境变量（默认继承 process.env）
 * @returns 完整的环境变量对象
 */
export function buildEnv(
  base: NodeJS.ProcessEnv = process.env
): Record<string, string | undefined> {
  return {
    ...base,
    NO_COLOR: '1' // 禁用 CLI 的彩色输出，便于日志处理
  }
}

/**
 * 构建包含 PATH 扩展的环境变量
 * @param extraPaths - 额外的 PATH 路径
 * @param base - 基础环境变量（默认继承 process.env）
 * @returns 完整的环境变量对象
 */
export function buildEnvWithPath(
  extraPaths: string[],
  base: NodeJS.ProcessEnv = process.env
): Record<string, string | undefined> {
  const pathSeparator = process.platform === 'win32' ? ';' : ':'
  const extendedPath = [
    ...extraPaths,
    ...(base.PATH || '').split(pathSeparator).filter(Boolean)
  ].join(pathSeparator)

  return {
    ...buildEnv(base),
    PATH: extendedPath
  }
}

/**
 * 构建包含自定义环境变量的环境对象
 * @param custom - 自定义环境变量
 * @param base - 基础环境变量（默认继承 process.env）
 * @returns 完整的环境变量对象
 */
export function buildEnvWithCustom(
  custom: Record<string, string>,
  base: NodeJS.ProcessEnv = process.env
): Record<string, string | undefined> {
  return {
    ...buildEnv(base),
    ...custom
  }
}
