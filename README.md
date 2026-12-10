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

使用 Cloudflare Workers、Hono 和 D1 SQLite，采用分层架构和手动依赖注入：

- 路由：`worker/routes/`（HTTP 处理与 Zod 校验）
- 用例：`worker/usecases/`（业务逻辑）
- 仓储：`worker/repositories/`（接口与 D1 实现）
- 计时逻辑：`worker/utils/timer.ts`（支持暂停的已用时间计算）

计时状态由服务端管理，双方通过首页轮询看到相同的活动计时器。

## 开发

```bash
make start             # 安装依赖、执行迁移并启动开发服务器
make can-release       # CI 检查：代码规范与测试
make build             # 构建生产版本
```

运行 `make` 可查看所有可用目标。

### 数据库

```bash
make db                # 重置并迁移本地数据库
make db/remote         # 迁移远程数据库
```

### 部署

```bash
make ship              # 类型检查、构建、迁移远程数据库并部署
```

## 许可证

[MIT License](LICENSE)
