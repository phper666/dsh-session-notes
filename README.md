# DSH Session Notes

DSH Harness（DeepSeek Harness / Hull Desktop）的会话笔记插件：每个会话一个自动保存的输入框，顶部汇总全部会话笔记，点会话标题跳回对应会话。

## 截图

输入框工具行「笔记」按钮：

![输入框工具行「笔记」按钮](./docs/screenshots/composer-button.png)

当前会话笔记弹框：

![当前会话笔记弹框](./docs/screenshots/session-modal.png)

## 当前进度（最小原型）

- [x] DSH 插件包结构：host half + browser half + `cordis.patch.yml` + `package.json#dsh`
- [x] Host：持久化存储域 `dsh_session_notes` + 认证路由 `GET/POST /api/dsh-session-notes`
- [x] 输入框上方「笔记」按钮 + 弹框
- [x] 按钮移到 `conversation.input.left`，与模式选择器同一行
- [x] 当前会话：单输入框 + Markdown 格式工具栏 + 预览切换，输入后 400ms 防抖自动保存
- [x] 图片：粘贴截图/拖入/选择图片 → 保存到本机目录 `~/.dsh/session-notes-images/`，Markdown 写入短路径，预览用 `<img>` 渲染（5MB 上限）
- [x] 全部会话：每会话一条卡片，显示会话标题、更新时间、正文；点标题跳回对应会话
- [ ] `session_note_*` AI 工具（后续）

## 功能

- 输入框工具行「笔记」按钮（与模式选择器同一行）打开弹框
- 当前会话只有一个自动保存的输入框，刷新/重启不丢
- Markdown 工具栏（加粗/斜体/删除线/标题/列表/引用/行内代码/链接/图片）；列表/有序列表回车自动续项、序号递增+ 底部「预览 / 返回编辑」+「实时预览：开/关」（默认开，编辑区下方同步渲染）；弹框可一键放大/还原
- 支持粘贴截图、拖入图片、选择图片文件，图片保存到 `~/.dsh/session-notes-images/`（可用环境变量 `DSH_SESSION_NOTES_IMAGE_DIR` 覆盖），Markdown 里写入 `/api/dsh-session-notes?image=...` 短路径，预览居中渲染原图（最大高度 420px，宽度不超过容器），点击图片打开可缩放的全屏预览弹框（− / + / 🔍 放大镜切换 200% / 适应 / 关闭；⌘（macOS）/ Ctrl（Windows/Linux）+右键点击处放大、+左键缩小；双指滑动平移）；单张 ≤ 5MB
- 预览区 padding 收紧为 8px 10px、段距 6px、图片最大高度 420px（与 OpenCode 对齐）；全部会话展开预览最大高度 420px
- 弹框内切换「当前会话 / 全部会话」
- 全部会话按更新时间倒序，默认折叠为「140 字摘要 + 最多 3 张 72×48 缩略图 + 图片数 + 展开/收起」，点缩略图看大图，展开显示完整预览；点会话标题跳回原会话；顶部右侧单图标切换弹框放大/还原

## 结构

- `lib/index.js` — host half（Cordis 插件，storage domain + route）
- `lib/client.js` — browser half（React，通过 `window.__ModuleLoader__.load` 注册）
- `cordis.patch.yml` — 插件挂载行
- `package.json` — `dsh.bundle` / `dsh.client` 声明

## 存储

- Domain `dsh_session_notes`，table `notes`：记录 `{ sessionId, text, updatedAt }`
- 图片文件：`~/.dsh/session-notes-images/image-*.png|jpg|gif|webp`（不随笔记删除自动清理）

## 安装

见 [INSTALL.md](./INSTALL.md)。
