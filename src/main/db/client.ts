import * as fs from 'node:fs'
import * as path from 'node:path'

import { app } from 'electron'

import { createClient, type Client } from '@libsql/client'
import { drizzle, type LibSQLDatabase } from 'drizzle-orm/libsql'
import { migrate } from 'drizzle-orm/libsql/migrator'

import { cleanupStaleRunningMessages } from './repositories/session'
import * as schema from './schema'
import { loggerService } from '../services/loggerService'
import { getConfigRoot, getDbPath as getDbPathFromPaths } from '../services/paths'

let db: LibSQLDatabase<typeof schema> | null = null
let client: Client | null = null

const log = loggerService.child('db.client')

/**
 * 获取数据库文件路径
 */
export function getDbPath(): string {
  return getDbPathFromPaths()
}

/**
 * 初始化数据库连接
 *
 * 应在 app ready 之后调用
 */
export async function initDatabase(): Promise<LibSQLDatabase<typeof schema>> {
  if (db) return db

  // 确保配置目录存在
  const configRoot = getConfigRoot()
  fs.mkdirSync(configRoot, { recursive: true })

  const dbPath = getDbPath()
  log.info('database-initializing', { dbPath })

  client = createClient({
    url: `file:${dbPath}`
  })

  // 启用 WAL 模式提升并发性能
  await client.execute('PRAGMA journal_mode = WAL')

  db = drizzle(client, { schema })

  // 运行迁移（如果需要）
  await runMigrations()

  // 清理遗留的 running 状态消息
  // 应用启动时，之前运行的任务不可能还在运行
  await cleanupStaleRunningMessages()

  log.info('database-initialized')
  return db
}

/**
 * 获取数据库实例
 */
export function getDatabase(): LibSQLDatabase<typeof schema> {
  if (!db) {
    throw new Error('Database not initialized. Call initDatabase() first.')
  }
  return db
}

/**
 * 获取底层 libsql client 实例
 */
export function getClient(): Client {
  if (!client) {
    throw new Error('Database not initialized. Call initDatabase() first.')
  }
  return client
}

/**
 * 关闭数据库连接
 */
export function closeDatabase(): void {
  if (client) {
    client.close()
    client = null
    db = null
    log.info('database-closed')
  }
}

/**
 * 获取迁移文件夹路径
 *
 * resources/migrations 在开发和打包后都能正确访问
 */
function getMigrationsFolder(): string {
  if (app.isPackaged) {
    // 打包后：resources 目录在 process.resourcesPath
    return path.join(process.resourcesPath, 'migrations')
  }
  // 开发模式：从项目根目录的 resources 读取
  return path.join(app.getAppPath(), 'resources', 'migrations')
}

/**
 * 执行数据库迁移
 *
 * 使用 drizzle-kit 生成的迁移文件
 */
async function runMigrations(): Promise<void> {
  if (!db) return

  const migrationsFolder = getMigrationsFolder()
  log.info('migrations-running', { migrationsFolder })

  // 检查迁移文件夹是否存在
  if (!fs.existsSync(migrationsFolder)) {
    log.info('migrations-skipped', { reason: 'folder-not-found', migrationsFolder })
    return
  }

  try {
    await migrate(db, { migrationsFolder })
    log.info('migrations-completed')
  } catch (err) {
    log.error('migrations-failed', {
      message: err instanceof Error ? err.message : String(err),
      stack: err instanceof Error ? err.stack : undefined
    })
    throw err
  }
}
