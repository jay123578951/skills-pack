// 用某個角色的登入狀態開一個頁面，印出畫面內容。只看，不點、不填、不送出。
// 出題前用它確認：欄位在不在表單上、畫面上現在的數字是多少、清單上有沒有同名的資料。
// 用法：node look.mjs <角色代號> <網址或路徑>　例：node look.mjs manager /orders/new
//       加 --shot=<檔案路徑> 另存一張整頁截圖
import fs from 'node:fs'
import { loadConfig, loadChromium, findRole, statePath, fail } from './lib.mjs'

const argv = process.argv.slice(2)
const shot = argv.find(a => a.startsWith('--shot='))?.slice(7)
const [roleId, target] = argv.filter(a => !a.startsWith('--'))
if (!roleId || !target) fail('用法：node look.mjs <角色代號> <網址或路徑> [--shot=<檔案路徑>]')

const cfg = loadConfig()
const role = findRole(cfg, roleId)
const file = statePath(role.id)
if (!fs.existsSync(file)) fail(`角色 ${role.id} 還沒登入：node login.mjs ${role.id}`)
const url = new URL(target, cfg.appUrl)
// 只開受測系統自己的頁面，登入狀態不帶去別的網站
if (url.host !== new URL(cfg.appUrl).host) fail(`只能看 ${new URL(cfg.appUrl).host} 底下的頁面`)

const chromium = loadChromium(cfg)
const browser = await chromium.launch()
const [width, height] = cfg.viewport.split('x').map(Number)
const context = await browser.newContext({ storageState: file, locale: cfg.locale, timezoneId: cfg.timezone, viewport: { width, height } })
const page = await context.newPage()
const failed = []
page.on('response', (res) => {
  if (res.status() >= 400) failed.push(`${res.status()} ${res.request().method()} ${res.url()}`)
})
await page.goto(url.href)
await page.waitForLoadState('networkidle').catch(() => {})

console.log(`角色：${role.id}（${role.label}）`)
console.log(`停在：${page.url()}`)
console.log(`標題：${await page.title()}`)
// 畫面內容用無障礙結構印出：看得到每個欄位、按鈕、表格的文字，以及欄位能不能編輯
console.log('\n畫面內容：')
console.log(await page.locator('body').ariaSnapshot())
if (failed.length) console.log('\n回應 4xx、5xx 的請求：\n' + failed.join('\n'))
if (shot) {
  await page.screenshot({ path: shot, fullPage: true })
  console.log(`\n截圖：${shot}`)
}
await context.storageState({ path: file })
await browser.close()
