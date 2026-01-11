const fs = require('fs')
const path = require('path')

const dir = 'rantflow/spec'
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.mdx') && f !== 'README.mdx')

// 按文件名字母顺序排序
files.sort((a, b) => a.localeCompare(b, 'en'))

files.forEach((f, i) => {
  const num = String(i + 1).padStart(2, '0')
  const newname = `${num}-${f}`
  fs.renameSync(path.join(dir, f), path.join(dir, newname))
  console.log(`${newname}`)
})
