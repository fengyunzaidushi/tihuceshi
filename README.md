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

填写可信中转站的 Base URL 和 API Key，点击「获取模型」后搜索并选择要测试的模型。获取列表不会发送测试题或自动开始测试。可在下拉框中切换模型，点击模型数量重新搜索，或点击「刷新模型」更新列表。若中转站不提供此接口，可使用预设模型或「自定义模型 ID」。

| Base URL 示例 | 获取模型 GET 路径 | 测试 POST 路径 |
| --- | --- | --- |
| `https://relay.example` | `/v1/models` | `/v1/responses` |
| `https://relay.example/openai/v1` | `/openai/v1/models` | `/openai/v1/responses` |
| `https://relay.example/v1/chat/completions` | `/v1/models` | `/v1/responses` |
| `https://relay.example/v1/responses` | `/v1/models` | `/v1/responses` |

- 单题和批量测试统一使用 Responses API。旧的 Chat Completions 地址会转换为同前缀下的 `/responses`，不会自动回退。请求使用 `input` 传递题目，并设置 `store: false`。
- 浏览器直接向指定地址发送 Bearer 认证请求。远程地址使用 HTTPS，本机回环地址支持 HTTP。地址不接受内嵌账号、查询参数或锚点，请勿将密钥写入 URL。
- 获取列表时按中转站返回的 ID 去重并保留大小写。列表只在当前页面有效，修改地址或密钥后会清空。列表中也可能有不支持文本对话的模型，请按接口能力选择。
- 中转站需支持非流式 JSON 响应，并允许测试台所在来源跨域访问，包括 OPTIONS 预检、GET（获取模型）、POST（测试）、Authorization 和 Content-Type。请求拒绝重定向，不会自动切换协议或重试。
- 每道题独立发起一次请求，串行执行，单题超时 90 秒。请求可能产生费用。点击「停止测试」会取消浏览器请求并停止队列，服务商可能已处理发出的请求。
- 点击眼睛可预览题目、复制提示词、查看答案或评判要点。「单测」只发当前题。「开始测试」按当前题库顺序发送勾选的题目。

## 本机实测

普通的 `npm test` 使用模拟响应。需要验证真实中转站时，在项目根目录的 `.env` 中设置 `OPENAI_BASE_URL` 和 `OPENAI_API_KEY`。请勿给它们加上 `NEXT_PUBLIC_` 前缀。只有手动运行以下命令才会用这份配置发出请求。

```sh
# 仅列出模型
npm run test:live -- --models

# 用指定模型发送一道小数比较题，可能产生 API 费用
npm run test:live -- gpt-5.6
```

不传模型 ID 时使用 `OPENAI_MODEL`，未配置则使用页面默认模型。命令直接复用网页的请求与评分逻辑，输出结果摘要，不写入浏览器历史。浏览器仍需中转站允许所在来源的 CORS 预检。若命令成功而浏览器预检返回 403，请让中转站为该来源开放模型列表和 Responses 接口的跨域访问。网站不提供密钥转发服务。

## 评分与对照

经典、进阶、挑战三版题库各有 6 道题。客观题对模型输出去除首尾空白后严格匹配答案，额外解释和格式差异会影响结果。SVG 题以独立图片展示，用户看图后标记通过或未通过。

通过率等于通过数除以已评分数。待评判、错误、跳过和停止的题目均不计分。两份报告存在相同提示词、相同参考答案且均已评分的题目时，「同题对比」会列出可选报告和判分差异。建议固定模型 ID、题库及题目，在不同接口重复测试。服务方返回的模型名和有限样本的分数无法独立验证模型身份。

## 数据保留

「在本机记住密钥」默认开启。填写完整配置后可点击「立即保存」，这一步不发送测试请求。开始单题或批量测试时也会保存。关闭浏览器后，使用同一浏览器配置文件重新打开同一站点即可自动填入上次的配置，不会自动发起测试。

| 数据 | 保存位置 | 清理方式 |
| --- | --- | --- |
| 一组地址、API Key 和模型 ID | 当前浏览器 localStorage 中的密文 | 取消勾选将删除已存配置，当前页面仍可使用。点击「重置」同时清空表单 |
| 最近 20 次报告 | 当前来源的 localStorage | 在「历史记录」逐条删除 |
| 显示主题 | 当前来源的 localStorage | 切换主题或清除站点数据 |

浏览器通过 Web Crypto 生成不可导出的 AES-GCM 密钥，加密用的 CryptoKey 保存在 IndexedDB 中。整组配置的密文和随机向量保存在 localStorage 中，取消勾选或重置时会同步移除密文。API Key 明文不会写入 Cookie、localStorage 或 sessionStorage。修改已保存的地址会清除之前的 API Key。测试请求直达指定中转站，拒绝将本站同源地址作为测试目标。报告和 JSON 导出不含 API Key 字段。

本机加密不能防止有权使用该浏览器的人或同源脚本读取自动填入的密钥。请使用可信的中转站和专用限额密钥。共用设备应取消勾选，用完后点击「重置」。浏览器禁止存储时仍可临时测试。隐私浏览模式、清除站点数据、更换浏览器或访问不同的站点来源会影响恢复。

## 维护题库

在 [lib/banks.ts](lib/banks.ts) 的 `banks` 数组中添加版本。沿用现有的 `name`、`version`、`questions` 结构，每个题目使用唯一 ID，写明提示词、答案和解析。客观题的 `answer` 是严格匹配的字符串，SVG 人工评判题使用 `null`。调整题库后运行 `npm test` 检查数据与计分行为。

[lib/benchmark.ts](lib/benchmark.ts) 处理地址校验、模型列表、Responses 请求、评分与同题比较。[lib/storage.ts](lib/storage.ts) 集中处理本地存储。
