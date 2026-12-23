// 環境檢查：建好工作區後第一個執行。缺什麼一次列出來，全部有才往下做。
// 用法：node check.mjs
// 探索員的瀏覽器開不開得起來，由 run.mjs --probe 檢查（它會請探索員用每個角色的瀏覽器開一次首頁）。
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { loadConfig, expand, TOOLS } from './lib.mjs'

const cfg = loadConfig()
const results = []
const record = (ok, name, detail) => results.push({ ok, name, detail })
const runs = (cmd, args) => {
  const r = spawnSync(cmd, args, { encoding: 'utf8' })
  return r.status === 0 ? (r.stdout || r.stderr).trim().split('\n')[0] : null
}

const major = Number(process.versions.node.split('.')[0])
record(major >= 18, 'Node 18 以上', `現在是 ${process.versions.node}`)

const claude = runs('claude', ['--version'])
record(!!claude, 'claude 指令（用來開探索員）', claude ?? '找不到 claude 指令')

const npx = runs('npx', ['--version'])
record(!!npx, 'npx（用來啟動探索員的瀏覽器工具）', npx ?? '找不到 npx')

record(fs.existsSync(path.join(TOOLS, '探索員說明.md')), '探索員說明', path.join(TOOLS, '探索員說明.md'))

let chromium = null
if (!cfg.playwrightFrom) {
  record(false, 'Playwright 函式庫', '設定檔沒有填 playwrightFrom')
} else {
  const from = expand(cfg.playwrightFrom)
  if (!fs.existsSync(from)) {
    record(false, 'Playwright 函式庫', `playwrightFrom 指的檔案不存在：${from}`)
  } else {
    const require = createRequire(from)
    for (const name of ['@playwright/test', 'playwright']) {
      try {
        chromium = require(name).chromium
        record(true, 'Playwright 函式庫', `${name}，從 ${from} 載入`)
        break
      } catch {}
    }
    if (!chromium) record(false, 'Playwright 函式庫', `${from} 那個專案沒有安裝 @playwright/test 或 playwright`)
  }
}

if (chromium) {
  // 真的開一次再關掉：函式庫裝了不代表瀏覽器下載了
  try {
    const browser = await chromium.launch()
    const version = browser.version()
    await browser.close()
    record(true, 'Playwright 的 Chromium（登入、確認登入、看畫面用）', `開得起來，版本 ${version}`)
  } catch (e) {
    record(false, 'Playwright 的 Chromium（登入、確認登入、看畫面用）', `開不起來：${String(e.message).split('\n')[0]}`)
  }
} else {
  record(false, 'Playwright 的 Chromium（登入、確認登入、看畫面用）', '函式庫載不到，沒辦法檢查')
}

for (const r of results) console.log(`${r.ok ? '有' : '缺'}　${r.name}：${r.detail}`)
const missing = results.filter(r => !r.ok)
if (missing.length) {
  console.log(`\n缺 ${missing.length} 項，補齊後再執行一次。`)
  if (cfg.setupDoc) console.log(`安裝說明：${cfg.setupDoc}`)
  process.exit(1)
}
console.log('\n都有了。下一步：node run.mjs --probe --model=haiku（檢查隔離，並確認探索員的瀏覽器開得起來）')
