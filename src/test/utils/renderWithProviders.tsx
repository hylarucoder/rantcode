/**
 * React Testing Library Helpers
 *
 * 提供预配置了 Providers 的 render 函数
 */

import type { ReactElement, ReactNode } from 'react'
import { render, type RenderOptions } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

interface WrapperOptions {
  /** 初始 query client 配置 */
  queryClientConfig?: ConstructorParameters<typeof QueryClient>[0]
}

/**
 * 创建测试用的 QueryClient
 * 禁用 retry 和 refetch，避免测试中的意外行为
 */
export function createTestQueryClient(
  config?: ConstructorParameters<typeof QueryClient>[0]
): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        refetchOnWindowFocus: false,
        staleTime: Infinity,
        gcTime: Infinity
      },
      mutations: {
        retry: false
      }
    },
    ...config
  })
}

/**
 * 创建包含所有必要 Providers 的包装器
 */
export function createWrapper(options: WrapperOptions = {}) {
  const queryClient = createTestQueryClient(options.queryClientConfig)

  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  }
}

/**
 * 带 Providers 的 render 函数
 */
export function renderWithProviders(
  ui: ReactElement,
  options?: Omit<RenderOptions, 'wrapper'> & WrapperOptions
) {
  const { queryClientConfig, ...renderOptions } = options ?? {}
  const queryClient = createTestQueryClient(queryClientConfig)

  const Wrapper = ({ children }: { children: ReactNode }) => {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  }

  return {
    ...render(ui, { wrapper: Wrapper, ...renderOptions }),
    queryClient
  }
}

/**
 * 用于 hooks 测试的 wrapper
 */
export function createHookWrapper(options: WrapperOptions = {}) {
  const queryClient = createTestQueryClient(options.queryClientConfig)

  const wrapper = ({ children }: { children: ReactNode }) => {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  }

  return { wrapper, queryClient }
}
