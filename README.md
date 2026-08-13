# dsh-memory — DeepSeek Harness 跨会话持久记忆插件

Persistent Context Across Sessions for Every Agent。

灵感来自 [claude-mem](https://github.com/thedotmack/claude-mem) 的核心循环：
**捕获会话活动 → LLM 压缩为语义记忆 → 新会话自动注入相关上下文**。
它按照 DeepSeek Harness 的 Cordis 插件规范从零实现，与 DSH 的会话事件系统、
agent 生命周期瀑布和 LLM 服务原生集成，不依赖任何外部进程或数据库服务。

## 工作方式

1. **捕获** — 监听每个会话的持久化事件流（session/event）：
   - 人类直接提示（user/message，仅 source.kind === 'user'，插件注入的上下文不会被二次记忆）
   - 模型回复摘要（assistant/message，截断）
   - 工具调用及结果（tool/call + tool/result，按 callId 配对，含失败标记）
2. **压缩** — 每个 turn 结束时（或缓冲达到阈值时），把缓冲的观测
   发给 LLM（复用 ctx.llm.stream），要求输出 JSON 数组
   [{text, tags}] 形状。压缩请求使用 agent 默认模型路由，
   也可用配置显式指定 provider/model。所有失败只记日志，绝不影响 agent 循环。
3. **存储** — 每个项目一个 JSONL 文件（DSH_HOME/memory/<项目>-<hash>.jsonl），
   每行一条记忆，含 id、文本、标签、时间、来源会话。索引常驻内存，读取同步，
   追加写串行化；损坏行跳过而不报错。
4. **注入** — agent/pre-step 瀑布中，在首个 step 以及每 N 个 turn，
   把「最近记忆 + 与当前提示关键词相关的记忆」渲染进 system-reminder 帧，
   以带类型来源（source.kind === 'memory', form: 'recall'）的持久化
   user 消息折入 step 批次，紧跟在直接提示之后。字节预算受限，
   同一载荷不会在可见表面重复注入。
5. **工具** — memory_search / memory_save / memory_list 三个模型可调用工具，
   让 agent 能显式查询和写入同一份记忆库（对应 claude-mem 的 MCP 搜索工具）。

## 安装

本插件打包产物 dist/index.js 完全自包含（仅依赖 Node 内建模块），
通过 DSH 的组合补丁挂载。把下面一行加进你的 profile 补丁文件：

    - insert:
        - id: memory
          name: /path/to/dsh-memory/dist/index.js

- 仅对当前机器上的 web profile：编辑 DSH_HOME/profiles/web/cordis.patch.yml
- 对全部 profile：编辑 DSH_HOME/cordis.patch.yml

然后重启 DSH host。新会话的第一条回复前会自动出现记忆上下文；会话结束后
（turn/end，自然完成或缓冲满阈值）后台完成压缩，下次会话即可见。

注意：长驻 host（web GUI 等）中压缩异步完成、绝对可靠；一次性 headless CLI
在退出时只给压缩最多约 4 秒的收尾窗口（受 CLI 5 秒优雅停机限制），
若压缩请求超时未归，该批观测会丢弃。显式 memory_save 不受影响。

## 配置

所有字段都有默认值，config 块可以完全省略：

| 字段 | 默认 | 说明 |
|---|---|---|
| enabled | true | 总开关 |
| autoCapture | true | 捕获会话事件 |
| autoCompress | true | 用 LLM 压缩缓冲观测 |
| autoInject | true | 向新/继续会话注入记忆 |
| maxInjectedBytes | 4096 | 单次注入上下文的最大字节数 |
| maxRecentMemories | 6 | 优先注入的最近记忆条数 |
| maxRelevantMemories | 4 | 按关键词相关性追加的条数 |
| refreshEveryTurns | 6 | 同一会话中每隔多少 turn 重新注入 |
| compressAfterItems | 5 | 缓冲多少条观测触发压缩 |
| maxCompressInputBytes | 24000 | 单次压缩输入的上限 |
| maxObservationChars | 3000 | 单条观测的字符上限 |
| maxMemoryChars | 800 | 单条存储记忆的字符上限 |
| maxOutputTokens | 1024 | 压缩请求输出 token 上限 |
| timeoutMs | 60000 | 压缩请求超时 |
| provider / model | 空 | 压缩路由；为空时用 agent 默认模型 |
| storageDir | 空 | 记忆目录；为空时用 DSH_HOME/memory |

## 存储

- 项目根通过 .git / .hg / .svn / pnpm-workspace.yaml 标记向上探测。
- 每个项目一个 JSONL 文件：DSH_HOME/memory/<basename>-<sha1-8>.jsonl；
  无项目根目录的会话写入 global.jsonl。
- 文件可直接查看/编辑；删除某行后重启即生效。

## 开发

    pnpm install        # 依赖（含 tsdown/vitest/typescript）
    pnpm test           # 46 个单元 + 集成测试
    pnpm typecheck      # tsc --noEmit
    pnpm build          # 产出 dist/index.js（自包含 ESM）

- 类型解析：tsconfig.json 将 @deepseek-ai/* 映射到本机 DSH checkout 的
  已构建 lib 类型；vitest 用 vitest.config.ts 的 alias 映射到 checkout 源码。
- 集成测试用 mock LLM 适配器驱动完整循环：捕获 → 压缩 → 落盘 → 注入 → 去重 →
  工具读写，并验证 llm/tools 服务缺失时的优雅降级。
- tests/dist.spec.ts 校验打包产物满足 loader 契约（name / inject / Config / apply）。
- 真实 loader 冒烟：smoke/ 目录用 checkout 编译好的 cordis + loader 实际
  import 一次 dist；需设 DSH_CHECKOUT 指向 checkout 根目录，在 smoke/ 下运行
  `DSH_CHECKOUT=/path/to/deepseek-harness node smoke.mjs`。
- 真实 LLM 压缩 e2e：同样设好 DSH_CHECKOUT 后在仓库根运行
  `node e2e/compress-live.mjs`（走 deepseek-v4-flash 真实调用）；凭据通过
  `DEEPSEEK_API_KEY` 环境变量或 `DSH_CREDENTIALS` 指向的 .credentials.yaml 提供。

## 与 claude-mem 的对照

| claude-mem | dsh-memory |
|---|---|
| 5 个生命周期 Hook 脚本 | session/event + agent/pre-step 原生事件 |
| 独立 Bun worker + HTTP API | 进程内 Cordis 插件，零外部进程 |
| SQLite + FTS5 + Chroma 向量库 | 每项目 JSONL + 内存索引 + 词元重叠打分 |
| Stop hook 触发压缩 | turn/end 触发，串行尾部去重 |
| SessionStart hook 注入 | agent/pre-step 瀑布折入，带 recall 上下文形式 |
| MCP 搜索工具 | memory_search / memory_save / memory_list |
| 项目级 worker 数据 | 每项目独立 JSONL 文件 |

## License

MIT
