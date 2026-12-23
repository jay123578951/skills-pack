// 用存下的登入狀態開一次系統首頁，印出最後停在哪、畫面開頭寫什麼，用來確認登入還有效。
// 用法：node whoami.mjs [角色代號]　不給角色就每個角色都查
import fs from 'node:fs'
import { loadConfig, loadChromium, findRole, statePath } from './lib.mjs'

const cfg = loadConfig()
const roles = process.argv[2] ? [findRole(cfg, process.argv[2])] : cfg.roles
const chromium = loadChromium(cfg)
const login = new URL(cfg.loginUrl)
const browser = await chromium.launch()
let expired = 0
for (const role of roles) {
  const file = statePath(role.id)
  if (!fs.existsSync(file)) {
    console.log(`${role.id}（${role.label}）：還沒登入過，沒有登入狀態檔`)
    expired++
    continue
  }
  const context = await browser.newContext({ storageState: file, locale: cfg.locale, timezoneId: cfg.timezone })
  const page = await context.newPage()
  await page.goto(cfg.appUrl)
  await page.waitForLoadState('networkidle').catch(() => {})
  const url = new URL(page.url())
  const atLogin = url.host === login.host && url.pathname === login.pathname
  const text = (await page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 300)
  console.log(`${role.id}（${role.label}）：${atLogin ? '已失效，被導回登入頁' : '停在 ' + page.url()}`)
  console.log(`  標題：${await page.title()}`)
  console.log(`  畫面開頭：${text}`)
  if (atLogin) expired++
  // 有的系統每用一次就換新的登入憑證，存回去免得舊的失效
  else await context.storageState({ path: file })
  await context.close()
}
await browser.close()
if (expired) {
  console.log(`\n${expired} 個角色要重新登入：node login.mjs <角色代號>`)
  process.exit(2)
}
