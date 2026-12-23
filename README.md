# skills-pack

這裡有我自己寫的 AI agent skill，也有從各處精挑細選來的，整理成一份清單，方便查找和安裝。

從下面的列表找到喜歡的 skill，用一行指令單獨安裝。

## 怎麼裝

先裝好 [Node.js](https://nodejs.org/)，再從下面的表格挑一個 skill，把它的「來源」和「名稱」填進這行指令：

```bash
npx skills add <來源> --skill <名稱>
```

例如要裝 `antfu-upgrade-deps`：

```bash
npx skills add jay123578951/skills-pack --skill antfu-upgrade-deps
```

| 想做的事 | 做法 |
| --- | --- |
| 只裝在目前的專案 | 在專案目錄執行上面的指令 |
| 自己電腦上的所有專案都能用 | 指令最後加 `-g` |
| 更新裝過的 skill | `npx skills update` |

## Skill 列表

### 開發流程

| 名稱 | 什麼時候用 | 來源 |
| --- | --- | --- |
| [antfu-upgrade-deps](skills/antfu-upgrade-deps/SKILL.md) | 要升級專案的套件。升級完會先回報，不會自己 commit | `jay123578951/skills-pack` |
| [security-review](https://github.com/jay123578951/specrun/blob/main/knowledge/common/skills/security-review/SKILL.md) | 寫登入、付款、使用者輸入或 API，要檢查安全問題 | `jay123578951/specrun` |

### 測試

| 名稱 | 什麼時候用 | 來源 |
| --- | --- | --- |
| [blind-explore](skills/blind-explore/SKILL.md) | 想知道系統好不好用。讓沒看過專案的 agent 只拿角色與目標，在測試站自己走一遍，再拿規格對答案。只能在 Claude Code 用，要自己打 `/blind-explore` 叫出來 | `jay123578951/skills-pack` |

### 畫面與圖表

| 名稱 | 什麼時候用 | 來源 |
| --- | --- | --- |
| [modern-web-guidance](https://github.com/GoogleChrome/modern-web-guidance) | 寫 HTML、CSS 或瀏覽器端的 JavaScript，要查現在建議的寫法 | `GoogleChrome/modern-web-guidance` |
| [web-design-guidelines](https://github.com/jay123578951/specrun/blob/main/knowledge/common/skills/web-design-guidelines/SKILL.md) | 要檢查畫面的操作細節與無障礙 | `jay123578951/specrun` |
| [archify](https://github.com/tt-a1i/archify) | 要畫架構圖、流程圖或時序圖 | `tt-a1i/archify` |

### Vue 與 Nuxt

| 名稱 | 什麼時候用 | 來源 |
| --- | --- | --- |
| [vue-best-practices](https://github.com/jay123578951/specrun/blob/main/knowledge/vue/skills/vue-best-practices/SKILL.md) | 寫 Vue 元件 | `jay123578951/specrun` |
| [vue-testing-best-practices](https://github.com/jay123578951/specrun/blob/main/knowledge/vue/skills/vue-testing-best-practices/SKILL.md) | 寫 Vue 的測試 | `jay123578951/specrun` |
| [nuxt](https://github.com/jay123578951/specrun/blob/main/knowledge/vue/skills/nuxt/SKILL.md) | 開發 Nuxt 專案 | `jay123578951/specrun` |
| [pinia](https://github.com/jay123578951/specrun/blob/main/knowledge/vue/skills/pinia/SKILL.md) | 用 Pinia 管理狀態 | `jay123578951/specrun` |

### .NET

| 名稱 | 什麼時候用 | 來源 |
| --- | --- | --- |
| [csharp-testing](https://github.com/jay123578951/specrun/blob/main/knowledge/dotnet/skills/csharp-testing/SKILL.md) | 寫 C# 的測試 | `jay123578951/specrun` |
| [efcore-patterns](https://github.com/jay123578951/specrun/blob/main/knowledge/dotnet/skills/efcore-patterns/SKILL.md) | 用 EF Core 存取資料庫 | `jay123578951/specrun` |

> [!NOTE]
> 裝了 [specrun](https://github.com/jay123578951/specrun) 外掛的人，如果同一個 skill 已經在外掛裡，就不用再裝，否則會出現兩次。

## 授權

`antfu-upgrade-deps` 改自 [antfu/skills](https://github.com/antfu/skills)，授權檔和修改內容都在它的資料夾裡。其他來源的 skill 依原 repo 的授權。
