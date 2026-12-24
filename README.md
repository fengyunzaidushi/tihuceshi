# 鹈鹕测试 · Pelican Test

在浏览器中测试 GPT 兼容中转站。项目使用 Next.js App Router、React 和 TypeScript，首页可静态预渲染。没有测试代理、用户数据库或需要配置的服务端密钥。

## 本地启动

已在 Node.js 24 和 npm 下验证。测试脚本使用 Node 内置的 TypeScript 类型剥离能力。

```sh
npm ci
npm run dev -- --hostname 127.0.0.1
```

打开 [本地测试台](http://127.0.0.1:3000)。要检查项目或运行生产版本，可执行以下命令。

```sh
npm test
npm run lint
npm run build
npm start
```

## 连接接口

填写可信中转站的 Base URL、API Key 和模型 ID。预设的 GPT-5.6、GPT-6.0、GPT-6.1、GPT-6.2、GPT-6.3 是可选的中转站标识，实际可用性以提供方为准。若中转站有自己的命名规则，请选择「自定义模型 ID」。

| Base URL 示例 | 实际 POST 地址 |
| --- | --- |
| `https://relay.example` | `https://relay.example/v1/chat/completions` |
| `https://relay.example/openai/v1` | `https://relay.example/openai/v1/chat/completions` |
| `https://relay.example/v1/chat/completions` | 保留完整地址 |
| `https://relay.example/v1/responses` | 保留完整地址，使用 Responses 请求体 |

- 浏览器直接向指定地址发送 Bearer 认证请求。远程地址使用 HTTPS，本机回环地址支持 HTTP。地址不接受内嵌账号、查询参数或锚点，请勿将密钥写入 URL。
- 中转站需支持非流式 JSON 响应，并允许测试台所在来源跨域访问，包括 OPTIONS 预检、POST、Authorization 和 Content-Type。请求拒绝重定向，不会自动切换协议或重试。
- 每道题独立发起一次请求，串行执行，单题超时 90 秒。请求可能产生费用。点击「停止测试」会取消浏览器请求并停止队列，服务商可能已处理发出的请求。
- 点击眼睛可预览题目、复制提示词、查看答案或评判要点。「单测」只发当前题。「开始测试」按当前题库顺序发送勾选的题目。

## 评分与对照

经典、进阶、挑战三版题库各有 6 道题。客观题对模型输出去除首尾空白后严格匹配答案，额外解释和格式差异会影响结果。SVG 题以独立图片展示，用户看图后标记通过或未通过。

通过率等于通过数除以已评分数。待评判、错误、跳过和停止的题目均不计分。两份报告存在相同提示词、相同参考答案且均已评分的题目时，「同题对比」会列出可选报告和判分差异。建议固定模型 ID、题库及题目，在不同接口重复测试。服务方返回的模型名和有限样本的分数无法独立验证模型身份。

## 数据保留

| 数据 | 保存位置 | 清理方式 |
| --- | --- | --- |
| 测试时的地址、API Key 和模型 ID | 当前标签页的 sessionStorage | 点击「重置」或结束标签页会话。更换已用接口时会清除旧密钥 |
| 最近 20 次报告 | 当前来源的 localStorage | 在「历史记录」逐条删除 |
| 显示主题 | 当前来源的 localStorage | 切换主题或清除站点数据 |

报告和 JSON 导出包含中转站主机名、模型 ID、题目、输出和评分，不含 API Key 字段。会话存储未加密，仍需信任页面来源、浏览器环境和接收密钥的中转站。建议使用专用的限额测试密钥。浏览器禁止存储时，仍可运行测试并手动导出本次报告。

## 维护题库

在 [lib/banks.ts](lib/banks.ts) 的 `banks` 数组中添加版本。沿用现有的 `name`、`version`、`questions` 结构，每个题目使用唯一 ID，写明提示词、答案和解析。客观题的 `answer` 是严格匹配的字符串，SVG 人工评判题使用 `null`。调整题库后运行 `npm test` 检查数据与计分行为。

[lib/benchmark.ts](lib/benchmark.ts) 处理地址校验、协议选择、请求队列、评分与同题比较。[lib/storage.ts](lib/storage.ts) 集中处理本地存储。测试使用模拟响应，不需要真实密钥或外部请求。
