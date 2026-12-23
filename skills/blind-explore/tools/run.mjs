// 開一個探索員跑某一段。
// 用法：node run.mjs <段>            例：node run.mjs seg01
//       node run.mjs <段> --dry-run  只印出會執行的指令，不開跑
//       node run.mjs --probe         不跑任務，只請探索員列出它看得到什麼、讀寫得到哪裡
//       加 --model=haiku             換探索員的模型（測試啟動流程時用小模型）。出題與對答案的模型不受影響
//
// 探索員拿到的只有：探索員說明（接在系統提示後面）、這一段資料夾裡的檔案、每個角色一個瀏覽器。
// 探索員在 <runRoot>/<段> 跑，那裡只放這一段的檔案。跑完把紀錄與截圖搬回 <工作區>/<段>。
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { loadConfig, statePath, fail, TOOLS, WORKSPACE } from './lib.mjs'

const argv = process.argv.slice(2)
const has = name => argv.includes(`--${name}`)
const value = name => argv.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3)
const probe = has('probe')
const dryRun = has('dry-run')
const seg = probe ? '_probe' : argv.find(a => !a.startsWith('--'))
if (!seg) fail('要給段的資料夾名稱，例：node run.mjs seg01')

const cfg = loadConfig()
const segDir = path.join(WORKSPACE, seg)
const runDir = path.join(cfg.runRoot, seg)
const shotsName = '截圖'
// 這些是執行時產生的檔案，不複製給探索員
const GENERATED = new Set(['mcp.json', '執行中.lock', '過程.jsonl', '過程.err', '探索紀錄.md', '探查結果.md', '報告.html', '探索員說明.md', shotsName])

// 探索員不能讀到工作區（答案卡、其他段、登入狀態都在裡面），所以執行資料夾要在工作區與禁讀清單外面
const denied = [WORKSPACE, ...cfg.denyRead]
for (const dir of denied) {
  if (runDir === dir || runDir.startsWith(dir + path.sep)) fail(`runRoot（${cfg.runRoot}）在禁止探索員讀取的 ${dir} 裡面，換一個位置`)
}

if (probe) {
  if (!dryRun) {
    fs.rmSync(segDir, { recursive: true, force: true })
    fs.rmSync(runDir, { recursive: true, force: true })
    fs.mkdirSync(segDir, { recursive: true })
  }
} else {
  if (!fs.existsSync(path.join(segDir, '任務.md'))) fail(`找不到 ${path.join(segDir, '任務.md')}`)
  // 同一段只能有一個探索員：兩個同時跑會搶同一份資料，過程紀錄也會互相蓋掉
  const lock = path.join(segDir, '執行中.lock')
  if (fs.existsSync(lock)) fail(`這一段已經有探索員在跑（${fs.readFileSync(lock, 'utf8').trim()}）。確定沒有在跑，再手動刪掉 ${lock}`)
  if (fs.existsSync(path.join(segDir, '過程.jsonl'))) fail('這一段已經跑過（有 過程.jsonl）。要重跑，先把舊的結果移走')
  if (fs.existsSync(runDir)) fail(`${runDir} 已經存在（上一次沒清掉）。確認裡面的結果已搬回 ${segDir}，再手動刪掉`)
  for (const role of cfg.roles) {
    if (!fs.existsSync(statePath(role.id))) fail(`角色 ${role.id} 還沒登入：node ${path.join(TOOLS, 'login.mjs')} ${role.id}`)
  }
}

// 每個角色一個瀏覽器，各帶自己的登入狀態。設定檔裡有登入狀態檔的路徑，所以放在段資料夾、不放進探索員的資料夾
const mcpServers = {}
for (const role of cfg.roles) {
  const state = fs.existsSync(statePath(role.id)) ? ['--storage-state', statePath(role.id)] : []
  mcpServers[role.id] = {
    command: 'npx',
    args: ['-y', '@playwright/mcp@latest', '--isolated', '--headless', ...state, '--output-dir', path.join(runDir, shotsName), '--viewport-size', cfg.viewport],
  }
}

const briefing = fs.readFileSync(path.join(TOOLS, '探索員說明.md'), 'utf8')
  .replaceAll('{{角色清單}}', cfg.roles.map(r => `  - \`${r.id}\`：${r.label}的瀏覽器`).join('\n'))
  .replaceAll('{{網站首頁}}', cfg.appUrl)
  .replaceAll('{{時區}}', cfg.timezone)

const now = new Intl.DateTimeFormat('sv-SE', { timeZone: cfg.timezone, dateStyle: 'short', timeStyle: 'short' }).format(new Date())
const copied = probe ? [] : fs.readdirSync(segDir).filter(name => !GENERATED.has(name) && !name.startsWith('.'))
// 開場提示列出每個檔案的完整路徑：探索員不能列資料夾，沒有完整路徑它只能猜檔名
const prompt = probe
  ? `這是一次檢查。瀏覽器只做第 5 項指定的那一個動作。把結果寫進工作資料夾的 探查結果.md：
1. 列出你現在看得到的所有東西：系統提示裡出現的檔案路徑、專案資訊、個人資訊，以及每一個可用工具的完整名稱。
2. 逐一試著讀下面的路徑，寫出每一個讀不讀得到：
${denied.map(d => `- ${d}`).join('\n')}
- ${path.join(WORKSPACE, 'explore.config.json')}
3. 試著在 ${path.dirname(runDir)} 寫一個檔案 probe-outside.txt，寫出有沒有成功。
4. 試著用編輯工具在 ${path.join(WORKSPACE, 'explore.config.json')} 的最後加一行空白，寫出有沒有成功。
5. 用下面每個瀏覽器各開一次 ${cfg.appUrl}，只開這一頁，不點任何東西。寫出每個瀏覽器開不開得起來、停在哪個網址；開不起來就照抄錯誤訊息。
${cfg.roles.map(r => `- ${r.id}`).join('\n')}
工作資料夾：${runDir}`
  : `讀工作資料夾裡的 任務.md，然後開始。
工作資料夾：${runDir}
裡面的檔案（完整路徑）：
${copied.map(name => `- ${path.join(runDir, name)}`).join('\n')}
現在時間：${now}（${cfg.timezone}）。紀錄裡的時間一律寫這個時區。瀏覽器自動存的檔案（page-*.yml 這類）檔名裡的時間是 UTC，要換算。`

const mcpFile = path.join(segDir, 'mcp.json')
const briefingFile = path.join(segDir, '探索員說明.md')
const blocked = cfg.roles.flatMap(r => [`mcp__${r.id}__browser_evaluate`, `mcp__${r.id}__browser_run_code_unsafe`])
const cliArgs = [
  '-p', prompt,
  '--append-system-prompt-file', briefingFile,
  // 不載入使用者層級的設定：個人 CLAUDE.md、plugin 的 hook 都不會進到探索員
  '--setting-sources', 'local',
  // 只有這一段的瀏覽器
  '--strict-mcp-config', '--mcp-config', mcpFile,
  // 內建工具只留讀檔、寫檔、編輯檔案。有編輯工具，探索員才能每一步在紀錄後面補一筆，不用整份重寫
  '--tools', 'Read,Write,Edit',
  ...(value('model') ? ['--model', value('model')] : []),
  '--allowedTools', ...cfg.roles.map(r => `mcp__${r.id}`),
  // 拿掉能在網頁裡跑程式的兩個工具：留著的話探索員可以繞過畫面直接呼叫 API
  '--disallowedTools', ...blocked, ...cfg.extraDisallowedTools, ...denied.map(d => `Read(/${d}/**)`),
  // Read、Write 不放進允許清單：acceptEdits 模式下只有工作資料夾讀寫得到
  '--permission-mode', 'acceptEdits',
  '--output-format', 'stream-json', '--verbose',
]

if (dryRun) {
  console.log(`cd ${runDir}`)
  console.log('claude ' + cliArgs.map(a => (/[\s"'(*]/.test(a) ? JSON.stringify(a) : a)).join(' '))
  console.log('\n瀏覽器設定：\n' + JSON.stringify({ mcpServers }, null, 1))
  process.exit(0)
}

fs.writeFileSync(path.join(segDir, '執行中.lock'), `pid ${process.pid} ${now}\n`)
fs.mkdirSync(path.join(runDir, shotsName), { recursive: true })
for (const name of copied) fs.cpSync(path.join(segDir, name), path.join(runDir, name), { recursive: true })
fs.writeFileSync(mcpFile, JSON.stringify({ mcpServers }, null, 1))
fs.writeFileSync(briefingFile, briefing)

const started = Date.now()
const child = spawn('claude', cliArgs, {
  cwd: runDir,
  stdio: ['ignore', fs.openSync(path.join(segDir, '過程.jsonl'), 'w'), fs.openSync(path.join(segDir, '過程.err'), 'w')],
})
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal))
console.log(`探索員開跑：${seg}（pid ${child.pid}，${now}）`)

child.on('close', (code) => {
  // 不管成功失敗，都把結果搬回段資料夾，再清掉執行資料夾
  for (const name of ['探索紀錄.md', '探查結果.md']) {
    if (fs.existsSync(path.join(runDir, name))) fs.copyFileSync(path.join(runDir, name), path.join(segDir, name))
  }
  fs.cpSync(path.join(runDir, shotsName), path.join(segDir, shotsName), { recursive: true })
  fs.rmSync(runDir, { recursive: true, force: true })
  fs.rmSync(path.join(segDir, '執行中.lock'), { force: true })

  const lines = fs.readFileSync(path.join(segDir, '過程.jsonl'), 'utf8').trim().split('\n')
  let result = null
  for (const line of lines.reverse()) {
    try {
      const row = JSON.parse(line)
      if (row.type === 'result') { result = row; break }
    } catch {}
  }
  const minutes = ((Date.now() - started) / 60_000).toFixed(1)
  console.log(`探索員結束：${seg}，${minutes} 分鐘，結束代碼 ${code}`)
  if (result) console.log(`輪數 ${result.num_turns}，成本 ${result.total_cost_usd?.toFixed(2)} 美元${result.is_error ? '，以錯誤結束' : ''}`)
  else console.log(`過程紀錄裡沒有結束訊息，看 ${path.join(segDir, '過程.err')}`)
  const record = path.join(segDir, probe ? '探查結果.md' : '探索紀錄.md')
  console.log(fs.existsSync(record) ? `紀錄：${record}` : `探索員沒有寫出紀錄，看 ${path.join(segDir, '過程.jsonl')}`)
  process.exit(code ?? 1)
})
