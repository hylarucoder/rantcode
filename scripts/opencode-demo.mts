/**
 * OpenCode SDK Demo Script
 *
 * 独立的 OpenCode SDK 演示脚本
 * 运行方式:
 *   # 使用 Anthropic
 *   ANTHROPIC_API_KEY=sk-xxx node --import tsx scripts/opencode-demo.mts
 *
 *   # 使用智谱 GLM
 *   ZHIPU_API_KEY=xxx node --import tsx scripts/opencode-demo.mts zhipuai
 */
import { createOpencode } from '@opencode-ai/sdk'

// Provider 配置 (来自 https://models.dev/api.json)
const PROVIDERS = {
  anthropic: {
    id: 'anthropic',
    envKey: 'ANTHROPIC_API_KEY',
    defaultModel: 'claude-sonnet-4-20250514',
  },
  zhipuai: {
    id: 'zhipuai',
    envKey: 'ZHIPU_API_KEY',
    defaultModel: 'glm-4.7', // 免费模型
  },
  moonshotai: {
    id: 'moonshotai',
    envKey: 'MOONSHOT_API_KEY',
    defaultModel: 'kimi-k2-thinking',
  },
  deepseek: {
    id: 'deepseek',
    envKey: 'DEEPSEEK_API_KEY',
    defaultModel: 'deepseek-chat',
  },
} as const

type ProviderKey = keyof typeof PROVIDERS

async function main() {
  // 从命令行参数读取 provider，默认 anthropic
  const providerKey = (process.argv[2] as ProviderKey) || 'anthropic'
  const promptArg = process.argv[3]
  const provider = PROVIDERS[providerKey]

  if (!provider) {
    console.error(`❌ Unknown provider: ${providerKey}`)
    console.error(`Available: ${Object.keys(PROVIDERS).join(', ')}`)
    process.exit(1)
  }

  console.log(`🚀 Starting OpenCode SDK demo with ${provider.id}...`)

  // 1. 创建 opencode 实例
  const opencode = await createOpencode({
    hostname: '127.0.0.1',
    port: 0, // 随机端口
  })

  const { client, server } = opencode
  console.log(`✅ Server running at ${server.url}`)

  try {
    // 2. 检查并设置 API Key
    const apiKey = process.env[provider.envKey]
    if (!apiKey) {
      console.error(`❌ Please set ${provider.envKey} environment variable`)
      return
    }

    await client.auth.set({
      path: { id: provider.id },
      body: { type: 'api', key: apiKey },
    })
    console.log(`✅ Auth configured for ${provider.id}`)

    // 3. 创建 session
    const sessionResult = await client.session.create({
      body: { title: `OpenCode Demo - ${provider.id}` },
    })

    if (sessionResult.error || !sessionResult.data) {
      console.error('❌ Failed to create session:', sessionResult.error)
      return
    }

    const sessionId = sessionResult.data.id
    console.log(`✅ Session created: ${sessionId}`)

    // 4. 订阅事件流 (实时输出)
    const eventAbortController = new AbortController()
    const eventStream = await client.event.subscribe({ signal: eventAbortController.signal })
    const consumePromise = (async () => {
      try {
        for await (const event of eventStream.stream) {
          const e = event as { type?: string; properties?: Record<string, unknown> }
          if (e.type !== 'message.part.updated') continue
          const props = e.properties as { part?: { type?: string; text?: string }; delta?: string }
          const part = props?.part
          if (part?.type !== 'text') continue
          const text = typeof props.delta === 'string' ? props.delta : part.text
          if (text) process.stdout.write(text)
        }
      } catch (error) {
        if (!eventAbortController.signal.aborted) {
          console.error('\n❌ Event stream error:', error)
        }
      }
    })()

    // 5. 发送 prompt
    console.log(`\n📤 Sending prompt with model: ${provider.defaultModel}\n`)
    console.log('---Response---')

    const prompt = typeof promptArg === 'string' && promptArg.trim().length > 0
      ? promptArg.trim()
      : '用三种语言说"你好", 简洁一点'

    const result = await client.session.prompt({
      path: { id: sessionId },
      body: {
        model: { providerID: provider.id, modelID: provider.defaultModel },
        parts: [{ type: 'text', text: prompt }],
      },
    })

    // 6. 等待事件流打印完
    await new Promise((r) => setTimeout(r, 3000))
    console.log('\n---End---')
    eventAbortController.abort()
    await consumePromise.catch(() => {})

    // 7. 检查结果
    if (result.error) {
      console.error('\n❌ Error:', result.error)
    } else {
      console.log('\n✅ Prompt completed successfully')
    }
  } finally {
    // 8. 关闭 server
    server.close()
    console.log('👋 Server closed')
  }
}

main().catch(console.error)
