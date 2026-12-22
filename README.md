# DSH Session Notes

DSH Harness（DeepSeek Harness / Hull Desktop）的会话笔记插件：每个会话一个自动保存的输入框，顶部汇总全部会话笔记，点会话标题跳回对应会话。

> 目标版本：DSH `0.3.0-rc.3`（本机 Hull Desktop `0.1.10` 内置）。适用于 DSH 的 `web` / `hull` profile；不适用于 OpenCode。

## 当前进度（最小原型）

- [x] DSH 插件包结构：host half + browser half + `cordis.patch.yml` + `package.json#dsh`
- [x] Host：持久化存储域 `dsh_session_notes` + 认证路由 `GET/POST /api/dsh-session-notes`
- [x] Client：输入框上方「笔记」按钮 + 弹框
- [x] 当前会话：单输入框，输入后 400ms 防抖自动保存，关闭/切走时落盘
- [x] 全部会话：每会话一条卡片，显示会话标题、更新时间、正文；点标题跳回对应会话
- [ ] Markdown 工具栏 / 预览（后续）
- [ ] `session_note_*` AI 工具（后续）

## 功能

- 输入框上方「笔记」按钮打开弹框
- 当前会话只有一个自动保存的输入框，刷新/重启不丢
- 弹框内切换「当前会话 / 全部会话」
- 全部会话按更新时间倒序，点会话标题跳回原会话

## 结构

- `lib/index.js` — host half（Cordis 插件，storage domain + route）
- `lib/client.js` — browser half（React，通过 `window.__ModuleLoader__.load` 注册）
- `cordis.patch.yml` — 插件挂载行
- `package.json` — `dsh.bundle` / `dsh.client` 声明

## 存储

- Domain `dsh_session_notes`，table `notes`：记录 `{ sessionId, text, updatedAt }`

## 安装

见 [INSTALL.md](./INSTALL.md)。
