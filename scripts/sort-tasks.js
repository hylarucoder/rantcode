const fs = require('fs')
const path = require('path')

const dir = 'rantflow/task'
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.mdx') && f !== 'README.mdx')

const priorityOrder = { P0: 0, P1: 1, P2: 2, P3: 3 }
const statusOrder = { pending: 0, 'in-progress': 1, 'in-review': 2, completed: 3 }

const tasks = files.map((f) => {
  const content = fs.readFileSync(path.join(dir, f), 'utf8')
  const status = content.match(/^status:\s*(\S+)/m)?.[1] || 'pending'
  const priority = content.match(/^priority:\s*(\S+)/m)?.[1] || 'P3'
  const title = content.match(/^title:\s*(.+)/m)?.[1] || f
  return { file: f, status, priority, title }
})

// 按 priority -> status 排序
tasks.sort((a, b) => {
  const p = (priorityOrder[a.priority] ?? 99) - (priorityOrder[b.priority] ?? 99)
  if (p !== 0) return p
  return (statusOrder[a.status] ?? 99) - (statusOrder[b.status] ?? 99)
})

tasks.forEach((t, i) => {
  const num = String(i + 1).padStart(3, '0')
  const newname = `${num}-${t.file.slice(4)}` // 去掉旧的 3 位编号
  fs.renameSync(path.join(dir, t.file), path.join(dir, newname))
  console.log(`${num} | ${t.priority} | ${t.status.padEnd(10)} | ${t.title}`)
})
