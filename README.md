# 宝宝记录

一个可供家人共同使用的宝宝记录 PWA，用于记录睡眠、喂养、尿布、吸奶和生长数据。

最初，我通过 [Jeeves](https://github.com/eddmann/jeeves)（我的 AI 助手）用对话管理宝宝记录。它很好用，但我希望有一个独立界面，可以和伴侣一起使用，并脱离助手持续迭代。

这个项目让两位家长可以直接用手机记录所有内容，无需注册账号，只需要一个共享的 11 位 PIN 码。

## 截图

<p align="center">
  <img src="docs/screenshots/dashboard.png" alt="首页" width="250" />
  <img src="docs/screenshots/feed-timer.png" alt="喂养计时" width="250" />
  <img src="docs/screenshots/history.png" alt="记录" width="250" />
</p>

## 功能

- 睡眠：开始、暂停、继续和停止计时，并记录时长
- 喂养：母乳（左右侧计时）、配方奶（毫升）和挤母乳（毫升）
- 尿布：一键记录尿湿、便便或混合
- 吸奶：计时并在结束时记录奶量（毫升）
- 生长：记录体重（千克/磅）和身高（厘米/英寸）
- 日常任务：支持自定义频率和开始日期的周期性待办
- 首页：显示距上次记录的时间、双方可见的活动计时器，并提供快速记录面板
- 记录：按天查看时间线，并查看每周汇总统计

## 架构

### 客户端

使用 React、Redux Toolkit 和 React Router 构建单页应用，采用受 iOS 启发的设计系统（Tailwind CSS）。

- 界面和路由位于 `src/`
- API 客户端位于 `src/lib/api.ts`

### API

使用 Bun、Hono 和 SQLite，采用分层架构和手动依赖注入：

- 服务入口：`server/index.ts`（HTTP 服务、静态资源和 SPA 回退）
- 数据库迁移：`server/migrations.ts`
- 路由：`worker/routes/`（HTTP 处理与 Zod 校验）
- 用例：`worker/usecases/`（业务逻辑）
- 仓储：`worker/repositories/`（接口与 SQLite 实现）
- 计时逻辑：`worker/utils/timer.ts`（支持暂停的已用时间计算）

计时状态由服务端管理，双方通过首页轮询看到相同的活动计时器。

## 开发

```bash
bun install
bun run db:migrate
bun run dev

make start             # 安装依赖、执行迁移并启动前后端开发进程
make can-release       # CI 检查：代码规范与测试
make build             # 构建生产版本
```

运行 `make` 可查看所有可用目标。

### 数据库

```bash
make db                # 迁移本地 SQLite
```

本地数据库默认位于 `data/baby-tracker.db`。可以通过 `DATABASE_PATH` 指定其他位置。

## 部署到 Railway

项目包含 `Dockerfile` 和 `railway.toml`，Railway 会执行：

```text
bun install --frozen-lockfile
bun run build
bun run start
```

部署前必须在 Railway 服务中创建一个持久卷，并挂载到：

```text
/data
```

运行时数据库路径：

```text
DATABASE_PATH=/data/baby-tracker.db
```

服务启动时会自动执行尚未应用的 SQLite 迁移。`PORT` 由 Railway 自动注入。健康检查地址为 `/health`。

如果没有挂载 `/data` 持久卷，重新部署后 SQLite 数据可能丢失。

## 许可证

[MIT License](LICENSE)
