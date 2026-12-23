// 三支工具共用：找到工作區、讀設定、載入 Playwright。
// 工具放在 <工作區>/tools/，設定檔是 <工作區>/explore.config.json。
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

export const TOOLS = path.dirname(fileURLToPath(import.meta.url))
export const WORKSPACE = path.dirname(TOOLS)

export function expand(p) {
  if (p === '~' || p.startsWith('~/')) return path.join(os.homedir(), p.slice(1))
  return path.resolve(WORKSPACE, p)
}

export function fail(message) {
  console.error(message)
  process.exit(1)
}

export function loadConfig() {
  const file = path.join(WORKSPACE, 'explore.config.json')
  if (!fs.existsSync(file)) fail(`找不到設定檔：${file}`)
  const cfg = JSON.parse(fs.readFileSync(file, 'utf8'))
  for (const key of ['appUrl', 'loginUrl', 'roles', 'runRoot', 'timezone']) {
    if (!cfg[key]) fail(`設定檔缺少 ${key}`)
  }
  for (const role of cfg.roles) {
    // 角色代號會變成瀏覽器工具的名稱，只能用小寫英數與底線
    if (!/^[a-z][a-z0-9_]*$/.test(role.id ?? '')) fail(`角色代號只能用小寫英數與底線：${JSON.stringify(role)}`)
    if (!role.label) fail(`角色 ${role.id} 缺少 label（給人看的名稱）`)
  }
  cfg.runRoot = expand(cfg.runRoot)
  cfg.denyRead = (cfg.denyRead ?? []).map(expand)
  cfg.extraDisallowedTools ??= []
  cfg.viewport ??= '1440x900'
  cfg.locale ??= 'zh-TW'
  return cfg
}

export function statePath(roleId) {
  return path.join(WORKSPACE, 'state', `${roleId}.json`)
}

export function findRole(cfg, roleId) {
  const role = cfg.roles.find(r => r.id === roleId)
  if (!role) fail(`設定檔裡沒有這個角色：${roleId}。有的角色：${cfg.roles.map(r => r.id).join('、')}`)
  return role
}

// Playwright 借用某個已經裝好它的專案，設定檔的 playwrightFrom 指向那個專案的 package.json
export function loadChromium(cfg) {
  if (!cfg.playwrightFrom) fail('設定檔缺少 playwrightFrom（一個裝了 Playwright 的專案的 package.json 路徑）')
  const require = createRequire(expand(cfg.playwrightFrom))
  for (const name of ['@playwright/test', 'playwright']) {
    try {
      return require(name).chromium
    } catch {}
  }
  fail(`在 ${cfg.playwrightFrom} 那個專案找不到 @playwright/test 或 playwright`)
}
