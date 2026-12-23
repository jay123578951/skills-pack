// 開一個看得到的瀏覽器，讓人登入一個角色，進到系統後存下登入狀態。
// 用法：node login.mjs <角色代號>
// 登入狀態存在 <工作區>/state/<角色代號>.json，裡面有登入憑證，不可外流。
import fs from 'node:fs'
import path from 'node:path'
import { loadConfig, loadChromium, findRole, statePath, fail } from './lib.mjs'

const cfg = loadConfig()
const role = findRole(cfg, process.argv[2] ?? fail('要給角色代號，例：node login.mjs manager'))
if (!cfg.loggedInCookie && !cfg.loggedInUrl) {
  fail('設定檔要有 loggedInCookie（登入後系統才會發下的 cookie 名稱）或 loggedInUrl（登入後才到得了的網址，正規表示式）')
}
const appHost = new URL(cfg.appUrl).host
const chromium = loadChromium(cfg)

const who = `${role.label}${role.account ? `（${role.account}）` : ''}`
// 登入頁和受測系統不在同一個網站時，人常常登入後就停在入口首頁。loginHint 寫明登入後還要點哪裡
const enterHint = cfg.loginHint ?? '登入後請一路進到受測系統'
const browser = await chromium.launch({ headless: false })
const [width, height] = cfg.viewport.split('x').map(Number)
const context = await browser.newContext({ locale: cfg.locale, timezoneId: cfg.timezone, viewport: { width, height } })
// 每個分頁底部都有一條紅色提示，登入的人才知道這個視窗要登哪個角色
await context.addInitScript((text) => {
  const show = () => {
    if (document.getElementById('__explore_login_banner')) return
    const bar = document.createElement('div')
    bar.id = '__explore_login_banner'
    bar.textContent = text
    bar.style.cssText = 'position:fixed;bottom:0;left:0;right:0;z-index:2147483647;background:#b91c1c;color:#fff;font:bold 18px sans-serif;padding:10px;text-align:center;pointer-events:none'
    document.body.appendChild(bar)
  }
  if (document.body) show()
  else document.addEventListener('DOMContentLoaded', show)
}, `這個視窗請登入：${who}。${enterHint}，進去後視窗會自動關閉`)
const page = await context.newPage()
await page.goto(cfg.loginUrl)
console.log(`請在跳出的瀏覽器登入「${who}」。${enterHint}。`)

// 登入後可能開新分頁，所以看整個瀏覽器的所有分頁。
// 每經過一個新網址就印出來：出事時才知道人停在哪一頁。
const urlPattern = cfg.loggedInUrl ? new RegExp(cfg.loggedInUrl) : null
const seen = new Set()
const deadline = Date.now() + 10 * 60_000
let entered = null
let lastNag = Date.now()
while (Date.now() < deadline && !entered) {
  for (const p of context.pages()) {
    if (!seen.has(p.url())) {
      seen.add(p.url())
      console.log('經過', p.url())
    }
  }
  if (cfg.loggedInCookie) {
    const cookies = await context.cookies(cfg.appUrl)
    if (cookies.some(c => c.name === cfg.loggedInCookie)) {
      entered = context.pages().find(p => new URL(p.url()).host === appHost) ?? context.pages().at(-1)
    }
  } else {
    entered = context.pages().find(p => urlPattern.test(p.url())) ?? null
  }
  if (!entered) {
    // 已經離開登入頁、卻還沒進到系統：把紅條換成「還差一步」，終端機每 30 秒提醒一次停在哪
    const waiting = context.pages().filter(p => p.url() !== cfg.loginUrl && !p.url().startsWith('about:'))
    for (const p of waiting) {
      await p.evaluate((text) => {
        const bar = document.getElementById('__explore_login_banner')
        if (bar) { bar.textContent = text; bar.style.background = '#b45309' }
      }, `還差一步（${who}）：${enterHint}。進去後視窗會自動關閉`).catch(() => {})
    }
    if (waiting.length && Date.now() - lastNag > 30_000) {
      lastNag = Date.now()
      console.log(`還沒進到系統，目前停在 ${waiting.at(-1).url()}。${enterHint}。`)
    }
    await new Promise(r => setTimeout(r, 1000))
  }
}
if (!entered) {
  console.error('10 分鐘內沒有進到系統，沒有存登入狀態。上面「經過」的最後一行是停住的地方。')
  await browser.close()
  process.exit(1)
}
// 等畫面載完、前端換完憑證再存
await entered.waitForLoadState('networkidle').catch(() => {})
await new Promise(r => setTimeout(r, 3000))
const file = statePath(role.id)
fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 })
await context.storageState({ path: file })
fs.chmodSync(file, 0o600)
console.log(`已存登入狀態：${file}（停在 ${entered.url()}）`)
await browser.close()
