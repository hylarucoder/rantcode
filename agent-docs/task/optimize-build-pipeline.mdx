---
title: 优化打包构建流程
status: todo
priority: P1
owner: ''
---

# 优化打包构建流程

> 本文档记录 RantCode 应用的打包构建优化计划，目标是提升构建速度、减小包体积、完善多平台支持。

## 概览

| 优化方向 | 状态 | 预期收益 |
|----------|------|----------|
| 构建速度优化 | 🔴 待开始 | 减少 50% 构建时间 |
| 包体积优化 | 🔴 待开始 | 减少 30% 包体积 |
| CI/CD 自动化 | 🔴 待开始 | 自动化发布流程 |

> **多平台支持**：Windows 和 Linux 构建支持已拆分为独立任务：
> - [support-windows-build.md](./support-windows-build.md)
> - [support-linux-build.md](./support-linux-build.md)

---

## 1. 当前状态分析

### 1.1 构建流程现状

```bash
pnpm build:stable   # typecheck → electron-vite build → electron-builder
pnpm build:nightly  # 同上，但版本号格式不同
```

**构建脚本**：`scripts/build-channel.ts`

| 步骤 | 说明 | 耗时估算 |
|------|------|----------|
| typecheck | TypeScript 类型检查 | ~10s |
| electron-vite build | 构建 main/preload/renderer | ~20s |
| electron-builder | 打包 DMG/ZIP | ~60s |

### 1.2 当前配置

**electron.vite.config.ts**：
- 使用 `externalizeDepsPlugin()` 外部化依赖
- React 插件无特殊优化配置
- 无代码分割配置

**electron-builder 配置**：
- 仅支持 macOS（arm64 + x64）
- 输出 DMG 和 ZIP 格式
- 使用 npmmirror 加速 Electron 下载

### 1.3 已知问题

1. **构建速度**：每次完整构建需要 ~90s
2. **包体积**：DMG ~150MB+，需要分析优化
3. **平台支持**：只支持 macOS，缺少 Windows/Linux
4. **CI/CD**：无自动化发布流程

---

## 2. 构建速度优化（P1）

### 2.1 Vite 构建优化

**目标**：减少 electron-vite build 耗时

- [ ] 启用 esbuild 预构建缓存
- [ ] 配置 `build.rollupOptions.output.manualChunks` 代码分割
- [ ] 使用 `@rollup/plugin-terser` 替代默认压缩
- [ ] 启用 `build.minify: 'esbuild'` 加速压缩

```typescript
// electron.vite.config.ts 优化示例
renderer: {
  build: {
    minify: 'esbuild',
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router'],
          ui: ['@radix-ui/react-dialog', '@radix-ui/react-dropdown-menu', ...],
        }
      }
    }
  }
}
```

### 2.2 TypeScript 增量编译

- [ ] 启用 `tsconfig.json` 中的 `incremental: true`
- [ ] 配置 `tsBuildInfoFile` 路径
- [ ] 考虑使用 `pnpm typecheck` 的 `--incremental` 模式

### 2.3 electron-builder 缓存

- [ ] 配置 `electronDist` 使用本地缓存的 Electron
- [ ] 使用 `--dir` 模式进行开发测试（跳过打包）
- [ ] 配置 `buildDependenciesFromSource: false` 避免重复编译

---

## 3. 包体积优化（P2）

### 3.1 依赖分析

使用工具分析 renderer 包体积：

```bash
# 安装分析工具
pnpm add -D rollup-plugin-visualizer

# 在 vite 配置中启用
import { visualizer } from 'rollup-plugin-visualizer'
```

**待分析的大依赖**：
- `mermaid` - 图表渲染库，体积较大
- `shiki` - 代码高亮，包含多语言定义
- `lucide-react` - 图标库
- `@lobehub/icons` - AI 厂商图标

### 3.2 优化策略

- [ ] **Mermaid 动态导入**：仅在需要时加载
  ```typescript
  const renderMermaid = async () => {
    const mermaid = await import('mermaid')
    // ...
  }
  ```

- [ ] **Shiki 语言按需加载**：
  ```typescript
  import { createHighlighter } from 'shiki'
  const highlighter = await createHighlighter({
    langs: ['typescript', 'javascript', 'python', 'bash'],
    themes: ['github-dark']
  })
  ```

- [ ] **图标库 Tree Shaking**：确保只引入使用的图标

- [ ] **React 生产优化**：
  ```typescript
  // vite 配置
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
  }
  ```

### 3.3 Electron 优化

- [ ] 配置 `asar` 打包优化
- [ ] 排除不必要的文件（测试文件、文档等）
- [ ] 优化 `asarUnpack` 配置，减少解压文件

```yaml
# electron-builder.yml 优化
files:
  - '!**/node_modules/*/{CHANGELOG.md,README.md,readme.md}'
  - '!**/node_modules/*/{test,__tests__,tests,powered-test,example,examples}'
  - '!**/node_modules/.cache/**'
  - '!**/*.{ts,tsx,map}'
```

---

## 4. CI/CD 自动化（P2）

> 各平台的 CI 配置详见：
> - [support-windows-build.md](./support-windows-build.md#6-cicd-配置)
> - [support-linux-build.md](./support-linux-build.md#6-cicd-配置)

### 4.1 GitHub Actions 工作流

- [ ] 创建 `.github/workflows/build.yml`

```yaml
name: Build

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

jobs:
  build:
    strategy:
      matrix:
        os: [macos-latest, windows-latest, ubuntu-latest]
    runs-on: ${{ matrix.os }}
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with:
          version: 10
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: 'pnpm'
      - run: pnpm install
      - run: pnpm build
      - uses: actions/upload-artifact@v4
        with:
          name: dist-${{ matrix.os }}
          path: dist/
```

### 4.2 自动发布工作流

- [ ] 创建 `.github/workflows/release.yml`

```yaml
name: Release

on:
  push:
    tags:
      - 'v*'

jobs:
  release:
    strategy:
      matrix:
        os: [macos-latest, windows-latest, ubuntu-latest]
    runs-on: ${{ matrix.os }}
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
      - run: pnpm install
      - run: pnpm release:stable
        env:
          GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}
          CSC_LINK: ${{ secrets.CSC_LINK }}
          CSC_KEY_PASSWORD: ${{ secrets.CSC_KEY_PASSWORD }}
```

### 4.3 Nightly 自动构建

- [ ] 创建 `.github/workflows/nightly.yml`

```yaml
name: Nightly

on:
  schedule:
    - cron: '0 2 * * *'  # 每天凌晨 2 点 UTC
  workflow_dispatch:

jobs:
  nightly:
    runs-on: macos-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
      - run: pnpm install
      - run: pnpm release:nightly
        env:
          GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

---

## 5. 构建缓存策略

### 5.1 本地缓存

- [ ] 配置 `.npmrc` Electron 镜像缓存
- [ ] 配置 pnpm store 路径
- [ ] 配置 TypeScript 构建缓存

### 5.2 CI 缓存

```yaml
# GitHub Actions 缓存配置
- uses: actions/cache@v4
  with:
    path: |
      ~/.pnpm-store
      ~/.cache/electron
      ~/.cache/electron-builder
    key: ${{ runner.os }}-build-${{ hashFiles('**/pnpm-lock.yaml') }}
```

---

## 6. 优化验证

### 6.1 构建时间基准

在优化前后记录构建时间：

| 阶段 | 优化前 | 优化后 | 改善 |
|------|--------|--------|------|
| typecheck | - | - | - |
| vite build | - | - | - |
| electron-builder | - | - | - |
| **总计** | - | - | - |

### 6.2 包体积基准

| 平台 | 格式 | 优化前 | 优化后 | 改善 |
|------|------|--------|--------|------|
| macOS | DMG | - | - | - |
| macOS | ZIP | - | - | - |
| Windows | NSIS | - | - | - |
| Linux | AppImage | - | - | - |

---

## 7. 实施计划

### Phase 1：基础优化（1-2 天）

1. [ ] 添加构建时间/体积基准测量
2. [ ] Vite 构建配置优化
3. [ ] electron-builder 文件排除优化
4. [ ] 依赖体积分析

### Phase 2：CI/CD（1-2 天）

1. [ ] GitHub Actions 构建工作流
2. [ ] 自动发布工作流
3. [ ] Nightly 定时构建
4. [ ] 缓存配置优化

---

## 附录：相关文档

- 发布检查清单：`agent-docs/task/release-checklist.md`
- 构建脚本：`scripts/build-channel.ts`
- Vite 配置：`electron.vite.config.ts`
- Electron Builder 配置：`electron-builder.stable.yml`、`electron-builder.nightly.yml`

