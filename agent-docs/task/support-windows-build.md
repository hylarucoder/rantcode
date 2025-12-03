---
title: 支持 Windows 平台构建
status: todo
priority: P2
owner: ''
---

# 支持 Windows 平台构建

> 为 RantCode 添加 Windows 平台构建支持，生成 NSIS 安装包和 Portable 便携版。

## 概览

| 项目 | 当前状态 | 目标 |
|------|----------|------|
| Windows 构建 | ❌ 不支持 | ✅ 支持 x64 |
| 安装包格式 | - | NSIS + Portable |
| 自动更新 | - | ✅ 支持 |
| 代码签名 | - | 🟡 可选 |

---

## 1. 构建配置

### 1.1 electron-builder.stable.yml

在现有配置基础上添加 Windows 配置：

```yaml
win:
  target:
    - target: nsis
      arch:
        - x64
    - target: portable
      arch:
        - x64
  icon: build/icon.ico
  artifactName: ${name}-${version}-${arch}-setup.${ext}

nsis:
  oneClick: false
  perMachine: false
  allowToChangeInstallationDirectory: true
  createDesktopShortcut: true
  createStartMenuShortcut: true
  shortcutName: RantCode
  artifactName: ${name}-${version}-setup.${ext}

portable:
  artifactName: ${name}-${version}-portable.${ext}
```

### 1.2 electron-builder.nightly.yml

同样添加 Windows 配置（productName 不同）：

```yaml
win:
  target:
    - target: nsis
      arch:
        - x64
    - target: portable
      arch:
        - x64
  icon: build/icon.ico

nsis:
  oneClick: false
  perMachine: false
  allowToChangeInstallationDirectory: true
  shortcutName: RantCode Nightly

portable:
  artifactName: ${name}-${version}-portable.${ext}
```

---

## 2. 构建脚本更新

### 2.1 更新 build-channel.ts

添加平台参数支持：

```typescript
// scripts/build-channel.ts

type Platform = 'mac' | 'win' | 'linux' | 'all'

function getPlatform(): Platform {
  const platformArg = process.argv.find(arg => arg.startsWith('--platform='))
  if (platformArg) {
    return platformArg.split('=')[1] as Platform
  }
  // 默认当前系统
  switch (process.platform) {
    case 'darwin': return 'mac'
    case 'win32': return 'win'
    case 'linux': return 'linux'
    default: return 'mac'
  }
}

// 在 main() 中
const platform = getPlatform()
const platformFlags = platform === 'all' 
  ? '--mac --win --linux'
  : `--${platform}`

execSync(`electron-builder ${platformFlags} --config ${configFile}${publishFlag}`, ...)
```

### 2.2 新增命令

```json
// package.json
{
  "scripts": {
    "build:win": "pnpm -s build && electron-builder --win",
    "build:stable:win": "tsx scripts/build-channel.ts stable --platform=win",
    "build:nightly:win": "tsx scripts/build-channel.ts nightly --platform=win"
  }
}
```

---

## 3. 应用图标

### 3.1 确认图标文件

- [ ] 确认 `build/icon.ico` 存在且格式正确
- [ ] ico 文件应包含多种尺寸：16x16, 32x32, 48x48, 64x64, 128x128, 256x256

### 3.2 生成 ico 文件（如需要）

```bash
# 使用 ImageMagick 从 PNG 生成
convert build/icon.png -define icon:auto-resize=256,128,64,48,32,16 build/icon.ico
```

---

## 4. 代码签名（可选）

### 4.1 购买证书

Windows 代码签名需要购买 EV 代码签名证书（约 $300-500/年）：
- DigiCert
- Sectigo
- GlobalSign

### 4.2 配置签名

```yaml
# electron-builder.yml
win:
  signingHashAlgorithms:
    - sha256
  certificateFile: ${env.WIN_CSC_LINK}
  certificatePassword: ${env.WIN_CSC_KEY_PASSWORD}
```

### 4.3 CI 环境变量

```bash
WIN_CSC_LINK=path/to/certificate.pfx
WIN_CSC_KEY_PASSWORD=your_password
```

---

## 5. 自动更新配置

### 5.1 更新检测

electron-updater 默认支持 Windows，无需额外配置。

### 5.2 GitHub Releases

发布时需要上传以下文件：
- `RantCode-x.x.x-setup.exe` - NSIS 安装包
- `RantCode-x.x.x-setup.exe.blockmap` - 增量更新映射
- `latest.yml` - 版本信息文件

---

## 6. CI/CD 配置

### 6.1 GitHub Actions

```yaml
# .github/workflows/build-windows.yml
name: Build Windows

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  build:
    runs-on: windows-latest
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
      - run: pnpm build:stable:win
      - uses: actions/upload-artifact@v4
        with:
          name: windows-build
          path: |
            dist/*.exe
            dist/*.blockmap
```

---

## 7. 测试清单

### 7.1 构建测试

- [ ] 本地构建成功（需要 Windows 环境或 CI）
- [ ] NSIS 安装包生成正常
- [ ] Portable 版本生成正常

### 7.2 安装测试

- [ ] NSIS 安装流程正常
- [ ] 桌面快捷方式创建成功
- [ ] 开始菜单快捷方式创建成功
- [ ] 卸载程序正常工作

### 7.3 运行测试

- [ ] 应用启动正常
- [ ] 主要功能可用
- [ ] 自动更新检测正常

---

## 8. 实施步骤

1. [ ] 更新 `electron-builder.stable.yml` 添加 Windows 配置
2. [ ] 更新 `electron-builder.nightly.yml` 添加 Windows 配置
3. [ ] 确认/生成 `build/icon.ico`
4. [ ] 更新 `scripts/build-channel.ts` 支持平台参数
5. [ ] 添加 package.json 构建命令
6. [ ] 创建 GitHub Actions 工作流
7. [ ] 测试构建和安装

---

## 附录

- 发布检查清单：`agent-docs/task/release-checklist.md`
- 构建优化：`agent-docs/task/optimize-build-pipeline.md`
- [electron-builder Windows 文档](https://www.electron.build/configuration/win)

