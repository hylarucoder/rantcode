#!/usr/bin/env node
/**
 * Migration script to move tasks from .rantnote/task/ to project directories
 *
 * This script helps migrate existing tasks to the new project-based structure.
 *
 * Usage:
 *   pnpm tsx scripts/migrate-tasks.ts [vault-path]
 *
 * Examples:
 *   pnpm tsx scripts/migrate-tasks.ts
 *   pnpm tsx scripts/migrate-tasks.ts /path/to/vault
 */

import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import * as readline from 'node:readline'

// Default vault path - update this or pass as argument
const DEFAULT_VAULT_PATH = '/Users/lucasay/Workspace/PKM/Notes'

interface ProjectInfo {
  name: string
  path: string
}

async function getDirectories(dirPath: string): Promise<string[]> {
  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true })
    return entries.filter((e) => e.isDirectory()).map((e) => e.name)
  } catch {
    return []
  }
}

async function findProjectDir(vaultPath: string): Promise<string | null> {
  const rootDirs = await getDirectories(vaultPath)

  // Look for PARA project directory patterns
  const patterns = [/^0*1-?project$/i, /^project$/i, /^projects$/i, /^0*1.*project/i]

  for (const dir of rootDirs) {
    for (const pattern of patterns) {
      if (pattern.test(dir)) {
        return path.join(vaultPath, dir)
      }
    }
  }

  return null
}

async function getProjects(projectDirPath: string): Promise<ProjectInfo[]> {
  const dirs = await getDirectories(projectDirPath)
  return dirs
    .filter((name) => !name.startsWith('.'))
    .map((name) => ({
      name,
      path: path.join(projectDirPath, name)
    }))
}

async function getTaskFiles(taskDirPath: string): Promise<string[]> {
  try {
    const entries = await fs.readdir(taskDirPath)
    return entries.filter((f) => f.endsWith('.md') && f.toLowerCase() !== 'readme.md')
  } catch {
    return []
  }
}

async function ensureTaskDir(projectPath: string): Promise<string> {
  const taskDir = path.join(projectPath, 'task')
  await fs.mkdir(taskDir, { recursive: true })
  return taskDir
}

async function moveTask(
  sourcePath: string,
  targetProjectPath: string,
  fileName: string
): Promise<void> {
  const targetDir = await ensureTaskDir(targetProjectPath)
  const targetPath = path.join(targetDir, fileName)

  // Check if target already exists
  try {
    await fs.access(targetPath)
    console.log(`  Skipped: ${fileName} (already exists in target)`)
    return
  } catch {
    // Target doesn't exist, proceed with move
  }

  await fs.rename(sourcePath, targetPath)
  console.log(`  Moved: ${fileName} -> ${path.basename(targetProjectPath)}/task/`)
}

async function promptUser(rl: readline.Interface, question: string): Promise<string> {
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      resolve(answer.trim())
    })
  })
}

async function main() {
  const vaultPath = process.argv[2] || DEFAULT_VAULT_PATH
  const oldTaskDir = path.join(vaultPath, '.rantnote/task')

  console.log('\n=== Task Migration Script ===\n')
  console.log(`Vault: ${vaultPath}`)

  // Check if old task directory exists
  try {
    await fs.access(oldTaskDir)
  } catch {
    console.log(`\nNo tasks to migrate: ${oldTaskDir} does not exist`)
    process.exit(0)
  }

  // Get task files
  const taskFiles = await getTaskFiles(oldTaskDir)
  if (taskFiles.length === 0) {
    console.log('\nNo task files found in .rantnote/task/')
    process.exit(0)
  }

  console.log(`\nFound ${taskFiles.length} task file(s) to migrate:`)
  taskFiles.forEach((f, i) => console.log(`  ${i + 1}. ${f}`))

  // Find project directory
  const projectDirPath = await findProjectDir(vaultPath)
  if (!projectDirPath) {
    console.error('\nError: Could not find project directory (e.g., 001-Project)')
    process.exit(1)
  }

  // Get projects
  const projects = await getProjects(projectDirPath)
  if (projects.length === 0) {
    console.error(`\nError: No projects found in ${projectDirPath}`)
    process.exit(1)
  }

  console.log(`\nAvailable projects in ${path.basename(projectDirPath)}/:`)
  projects.forEach((p, i) => console.log(`  ${i + 1}. ${p.name}`))

  // Create readline interface
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  })

  try {
    console.log('\nMigration options:')
    console.log('  - Enter a project number to move ALL tasks to that project')
    console.log('  - Enter "i" to assign tasks individually')
    console.log('  - Enter "q" to quit\n')

    const choice = await promptUser(rl, 'Your choice: ')

    if (choice.toLowerCase() === 'q') {
      console.log('\nMigration cancelled.')
      process.exit(0)
    }

    if (choice.toLowerCase() === 'i') {
      // Individual assignment
      console.log('\nAssign each task to a project:\n')

      for (const taskFile of taskFiles) {
        const projectNum = await promptUser(
          rl,
          `"${taskFile}" -> project number (1-${projects.length}): `
        )

        const projectIndex = parseInt(projectNum, 10) - 1
        if (projectIndex >= 0 && projectIndex < projects.length) {
          const sourcePath = path.join(oldTaskDir, taskFile)
          await moveTask(sourcePath, projects[projectIndex].path, taskFile)
        } else {
          console.log(`  Skipped: ${taskFile} (invalid project number)`)
        }
      }
    } else {
      // Batch assignment
      const projectIndex = parseInt(choice, 10) - 1
      if (projectIndex < 0 || projectIndex >= projects.length) {
        console.error('\nInvalid project number.')
        process.exit(1)
      }

      const targetProject = projects[projectIndex]
      console.log(`\nMoving all tasks to ${targetProject.name}/task/...\n`)

      for (const taskFile of taskFiles) {
        const sourcePath = path.join(oldTaskDir, taskFile)
        await moveTask(sourcePath, targetProject.path, taskFile)
      }
    }

    // Check if old task dir is empty and offer to remove
    const remainingFiles = await getTaskFiles(oldTaskDir)
    if (remainingFiles.length === 0) {
      const removeOld = await promptUser(rl, '\nOld task directory is empty. Remove it? (y/n): ')
      if (removeOld.toLowerCase() === 'y') {
        await fs.rmdir(oldTaskDir)
        console.log('Removed .rantnote/task/')
      }
    } else {
      console.log(`\n${remainingFiles.length} file(s) remaining in .rantnote/task/`)
    }

    console.log('\nMigration complete!')
  } finally {
    rl.close()
  }
}

main().catch((err) => {
  console.error('Migration failed:', err)
  process.exit(1)
})
