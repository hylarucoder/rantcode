import { useEffect, useMemo } from 'react'
import { useParams, useNavigate } from 'react-router'
import { VaultProvider, useVaults } from '@/app/providers'
import { toast } from 'sonner'

// 子视图组件
import SessionsView from './SessionsView'

/**
 * VaultPage - 笔记库工作区容器
 * 提供笔记库级别的上下文，内部使用 ActivityBar 切换视图
 */
export default function VaultPage() {
  const { vaultId } = useParams<{ vaultId: string }>()
  const navigate = useNavigate()
  const { vaults, loading } = useVaults()

  const vault = useMemo(
    () => vaults.find((v) => v.id === vaultId) ?? null,
    [vaults, vaultId]
  )

  // 笔记库不存在时重定向到首页
  useEffect(() => {
    if (!loading && !vault && vaultId) {
      toast.error('笔记库不存在')
      void navigate('/', { replace: true })
    }
  }, [loading, vault, vaultId, navigate])

  // 加载中显示占位
  if (loading) {
    return (
      <div className="flex h-full items-center justify-center text-muted-foreground">
        Loading...
      </div>
    )
  }

  if (!vault) {
    return null
  }

  return (
    <VaultProvider vaultId={vault.id}>
      <SessionsView vault={vault} />
    </VaultProvider>
  )
}
