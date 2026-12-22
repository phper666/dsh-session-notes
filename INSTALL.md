# 安装与开发

## 前置条件

- DSH Harness `0.3.0-rc.3`（Hull Desktop `0.1.10` 对应内置版本）
- DSH `web` 或 `hull` profile
- 仓库当前为 Private，需要 collaborator 权限；改为 Public 后可直接用 GitHub 地址安装

## 安装（发布到 npm 后）

```bash
dsh plugin --profile web add dsh-session-notes
```

## 安装（GitHub 仓库，当前私有，需已登录有权限的 git）

```bash
dsh plugin --profile web add github:phper666/dsh-session-notes
```

然后在 DSH / Hull Desktop 中重启或重载，并启用插件市场/插件列表里的 `dsh-session-notes`。

## 本地开发挂载

```bash
dsh plugin --profile web add link:/Users/liyuzhao/AI/project/dsh-session-notes
```

修改 `lib/client.js` 后刷新页面或重启 DSH；修改 `lib/index.js` 需要重启 host。

## 验证

```bash
node --check lib/index.js
node --check lib/client.js
```

## 说明

- 本插件依赖 DSH 的 `connection`、`storageDomain` host 服务，以及客户端的 `slots`、`sessions` 服务
- 路由挂在 `/api/dsh-session-notes`，由 `connection.fetch` 鉴权保护
- 图片保存到 host 本机目录 `~/.dsh/session-notes-images/`（可用 `DSH_SESSION_NOTES_IMAGE_DIR` 覆盖），Markdown 只写入 `/api/dsh-session-notes?image=<name>` 相对路径，由同一认证路由读取图片（单张 ≤ 5MB）；旧笔记里的 data URL 仍兼容渲染
- 目标 DSH 版本变化时，需要核对 `dsh` client slot API 与 `dsh-storage-domain` 版本
