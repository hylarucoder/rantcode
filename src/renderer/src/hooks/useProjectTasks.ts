/**
 * Hook for scanning tasks from all project directories
 *
 * Scans {projectDir}/[project]/task/*.md and aggregates all tasks
 * with project metadata attached.
 */

import { useMemo } from 'react'
import type { FsTreeNode } from '@/types'
import { useParaTreeQuery } from './useParaTreeQuery'
import { findNodeByPath } from '@/features/workspace/utils/fileTreeUtils'

/** Task file with project metadata */
export interface ProjectTaskFile {
  name: string
  path: string
  projectPath: string
  projectName: string
}

/** Project folder info */
export interface ProjectFolder {
  path: string
  name: string
}

interface UseProjectTasksOptions {
  vaultId?: string
  enabled?: boolean
}

interface UseProjectTasksResult {
  /** All task files from all projects */
  taskFiles: ProjectTaskFile[]
  /** All project folders that can contain tasks */
  projectFolders: ProjectFolder[]
  /** Loading state */
  isLoading: boolean
  /** Error if any */
  error: Error | null
  /** Refetch function */
  refetch: () => void
}

/**
 * Scans all project directories for task files
 *
 * Structure expected:
 *   001-Project/
 *     P101-xxx/
 *       task/
 *         some-task.md
 *     P102-yyy/
 *       task/
 *         another-task.md
 */
export function useProjectTasks(options: UseProjectTasksOptions = {}): UseProjectTasksResult {
  const { vaultId: vaultIdOverride, enabled = true } = options

  const { tree, paraStructure, isLoading, error, refetch } = useParaTreeQuery({
    vaultIdOverride,
    depth: 4 // Need extra depth to see project/task/*.md files
  })

  const result = useMemo(() => {
    if (!tree || !paraStructure?.project) {
      return { taskFiles: [], projectFolders: [] }
    }

    const projectDir = findNodeByPath(tree, paraStructure.project.path)
    if (!projectDir?.children) {
      return { taskFiles: [], projectFolders: [] }
    }

    const taskFiles: ProjectTaskFile[] = []
    const projectFolders: ProjectFolder[] = []

    // Iterate through each project folder
    for (const projectNode of projectDir.children) {
      if (!projectNode?.dir) continue

      projectFolders.push({
        path: projectNode.path,
        name: projectNode.name
      })

      // Find task subdirectory
      const taskDir = projectNode.children?.find(
        (child): child is FsTreeNode => !!child?.dir && child.name === 'task'
      )
      if (!taskDir?.children) continue

      // Collect task files
      for (const taskFile of taskDir.children) {
        if (!taskFile || taskFile.dir) continue
        if (!taskFile.name.endsWith('.md')) continue
        if (taskFile.name.toLowerCase() === 'readme.md') continue

        taskFiles.push({
          name: taskFile.name,
          path: taskFile.path,
          projectPath: projectNode.path,
          projectName: projectNode.name
        })
      }
    }

    return { taskFiles, projectFolders }
  }, [tree, paraStructure])

  return {
    ...result,
    isLoading: !enabled ? false : isLoading,
    error,
    refetch
  }
}
