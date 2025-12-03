---
title: 支持 Linux 平台构建
status: todo
priority: P2
owner: ''
---

# 支持 Linux 平台构建

> 为 RantCode 添加 Linux 平台构建支持，生成 AppImage 和 deb 安装包。

## 概览

| 项目 | 当前状态 | 目标 |
|------|----------|------|
| Linux 构建 | ❌ 不支持 | ✅ 支持 x64 |
| 安装包格式 | - | AppImage + deb |
| 自动更新 | - | ✅ AppImage 支持 |
| Snap/Flatpak | - | 🟡 后续考虑 |

---

## 1. 构建配置

### 1.1 electron-builder.stable.yml

在现有配置基础上添加 Linux 配置：

```yaml
linux:
  target:
    - target: AppImage
      arch:
        - x64
    - target: deb
      arch:
        - x64
  icon: build/icon.png
  category: Development
  synopsis: Desktop app for managing AI coding agents
  description: Desktop app for managing AI coding agents like Claude Code and Codex
  desktop:
    StartupWMClass: rantcode

appImage:
  artifactName: ${name}-${version}-${arch}.${ext}

deb:
  artifactName: ${name}-${version}-${arch}.${ext}
  depends:
    - libgtk-3-0
    - libnotify4
    - libnss3
    - libxss1
    - libxtst6
    - xdg-utils
    - libatspi2.0-0
    - libuuid1
```

### 1.2 electron-builder.nightly.yml

同样添加 Linux 配置：

```yaml
linux:
  target:
    - target: AppImage
      arch:
        - x64
    - target: deb
      arch:
        - x64
  icon: build/icon.png
  category: Development
  synopsis: Nightly build for RantCode
  description: Desktop app for managing AI coding agents (Nightly)
  desktop:
    StartupWMClass: rantcode-nightly

appImage:
  artifactName: ${name}-${version}-${arch}.${ext}

deb:
  artifactName: ${name}-${version}-${arch}.${ext}
```

---

## 2. 构建脚本更新

### 2.1 更新 build-channel.ts

添加 Linux 平台支持（与 Windows task 共享逻辑）：

```typescript
// scripts/build-channel.ts

type Platform = 'mac' | 'win' | 'linux' | 'all'

function getPlatform(): Platform {
  const platformArg = process.argv.find(arg => arg.startsWith('--platform='))
  if (platformArg) {
    return platformArg.split('=')[1] as Platform
  }
  switch (process.platform) {
    case 'darwin': return 'mac'
    case 'win32': return 'win'
    case 'linux': return 'linux'
    default: return 'mac'
  }
}
```

### 2.2 新增命令

```json
// package.json
{
  "scripts": {
    "build:linux": "pnpm -s build && electron-builder --linux",
    "build:stable:linux": "tsx scripts/build-channel.ts stable --platform=linux",
    "build:nightly:linux": "tsx scripts/build-channel.ts nightly --platform=linux"
  }
}
```

---

## 3. 应用图标

### 3.1 Linux 图标要求

Linux 需要 PNG 格式图标，建议提供多种尺寸：

- [ ] `build/icon.png` - 512x512 或 1024x1024
- [ ] 可选：提供 `build/icons/` 目录下多尺寸图标

```
build/icons/
├── 16x16.png
├── 32x32.png
├── 48x48.png
├── 64x64.png
├── 128x128.png
├── 256x256.png
└── 512x512.png
```

### 3.2 配置多尺寸图标

```yaml
# electron-builder.yml
linux:
  icon: build/icons  # 指向目录，自动选择合适尺寸
```

---

## 4. 桌面集成

### 4.1 .desktop 文件

electron-builder 会自动生成 `.desktop` 文件，可自定义：

```yaml
linux:
  desktop:
    Name: RantCode
    Comment: AI Coding Agent Manager
    Categories: Development;IDE;
    StartupWMClass: rantcode
    MimeType: x-scheme-handler/rantcode
```

### 4.2 文件关联（可选）

```yaml
linux:
  mimeTypes:
    - x-scheme-handler/rantcode
```

---

## 5. 自动更新配置

### 5.1 AppImage 自动更新

AppImage 支持内置自动更新，需要配置：

```yaml
appImage:
  publish:
    provider: github
    owner: hylarucoder
    repo: rantcode
```

### 5.2 deb 包更新

deb 包不支持自动更新，用户需要手动下载新版本安装。

可考虑：
- 添加 APT 仓库（复杂）
- 应用内提示下载新版本

---

## 6. CI/CD 配置

### 6.1 GitHub Actions

```yaml
# .github/workflows/build-linux.yml
name: Build Linux

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  build:
    runs-on: ubuntu-latest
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
      - run: pnpm build:stable:linux
      - uses: actions/upload-artifact@v4
        with:
          name: linux-build
          path: |
            dist/*.AppImage
            dist/*.deb
```

### 6.2 发布工作流

```yaml
# 在 release.yml 中添加 Linux 构建 job
jobs:
  build-linux:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
      - run: pnpm install
      - run: pnpm release:stable --platform=linux
        env:
          GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

---

## 7. Snap/Flatpak 支持（后续）

### 7.1 Snap（可选）

```yaml
snap:
  stagePackages:
    - default
  plugs:
    - default
    - home
    - network
```

### 7.2 Flatpak（可选）

需要额外配置 Flatpak manifest，暂不实现。

---

## 8. 测试清单

### 8.1 构建测试

- [ ] 本地构建成功（需要 Linux 环境或 CI）
- [ ] AppImage 生成正常
- [ ] deb 包生成正常

### 8.2 安装测试

- [ ] AppImage 可直接运行（chmod +x）
- [ ] deb 包安装正常（dpkg -i 或 apt install）
- [ ] 桌面快捷方式创建成功
- [ ] 应用菜单中显示正常

### 8.3 运行测试

- [ ] 应用启动正常
- [ ] 主要功能可用
- [ ] AppImage 自动更新检测正常
- [ ] 托盘图标显示正常（如有）

### 8.4 发行版兼容性

建议测试：
- [ ] Ubuntu 22.04 LTS
- [ ] Ubuntu 24.04 LTS
- [ ] Fedora（最新稳定版）
- [ ] Debian 12

---

## 9. 实施步骤

1. [ ] 更新 `electron-builder.stable.yml` 添加 Linux 配置
2. [ ] 更新 `electron-builder.nightly.yml` 添加 Linux 配置
3. [ ] 确认 `build/icon.png` 尺寸合适（512x512+）
4. [ ] 更新 `scripts/build-channel.ts` 支持平台参数
5. [ ] 添加 package.json 构建命令
6. [ ] 创建 GitHub Actions 工作流
7. [ ] 在 Ubuntu VM/Docker 中测试构建
8. [ ] 测试 AppImage 和 deb 安装运行

---

## 附录

- 发布检查清单：`agent-docs/task/release-checklist.md`
- Windows 构建支持：`agent-docs/task/support-windows-build.md`
- 构建优化：`agent-docs/task/optimize-build-pipeline.md`
- [electron-builder Linux 文档](https://www.electron.build/configuration/linux)
- [AppImage 文档](https://appimage.org/)

