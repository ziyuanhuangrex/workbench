# 平台解耦审计报告

审计日期：2026-07-14

## 结论

当前项目没有 Vercel 特有运行时依赖。构建产物为标准 Vite 静态文件，可直接部署到 Nginx、Docker、Kubernetes、普通 Linux 静态服务器或百度内网静态托管环境。

## 检查项

| 检查项 | 是否存在 | 位置 | 处理结果 |
| --- | --- | --- | --- |
| `vercel.json` | 不存在 | 无 | 无需整改 |
| `https://*.vercel.app` 硬编码 | 不存在 | 无 | 无需整改 |
| `@vercel/analytics` / Speed Insights | 不存在 | `package.json` 未包含 | 无需整改 |
| Vercel Blob / `@vercel/blob` | 不存在 | `package.json` 未包含 | 无需整改 |
| Vercel KV / `@vercel/kv` | 不存在 | `package.json` 未包含 | 无需整改 |
| Edge Runtime / `edge-runtime` | 不存在 | `package.json` 未包含 | 无需整改 |
| Serverless Function 目录 | 不存在 | 未发现 `api/`、`functions/`、`serverless/`、`edge/` 目录 | 无需整改 |
| middleware | 不存在 | 未发现 `middleware.*` | 无需整改 |
| Vercel rewrites / redirects / headers | 不存在 | 未发现 `vercel.json` | 无需整改 |
| `process.env.VERCEL` / `import.meta.env.VERCEL` | 不存在 | 无 | 无需整改 |
| `VERCEL_` 环境变量 | 不存在 | 无 | 无需整改 |
| 写死 Vercel API 地址 | 不存在 | 无 | 无需整改 |
| Vite 配置依赖 Vercel | 不存在 | 当前项目没有 `vite.config.*` | 无需整改 |
| 静态资源写死 Vercel URL | 不存在 | `public/` 和 `src/assets/` 未发现平台 URL | 无需整改 |
| 代码注释含平台绑定表述 | 存在 1 处 | `src/config/appConfig.js` | 已改为多平台环境说明 |

## 误报说明

以下命中不是 Vercel 绑定：

- `package.json` 中的 `preview` 是 Vite 本地预览命令，不是 Vercel Preview。
- `production` 是通用环境名，不是 Vercel Production 特有判断。
- `blob URL` 出现在文件上传说明中，用于说明不会持久化浏览器临时 URL，不是 Vercel Blob。
- `edge` 出现在产品数据中的“边缘安全”等中文业务名称，不是 Edge Runtime。

## 当前部署能力

| 平台 | 状态 | 说明 |
| --- | --- | --- |
| Vercel | 支持 | 按普通 Vite 静态项目部署即可 |
| Nginx | 支持 | `pnpm run build` 后发布 `dist/` |
| Docker | 支持 | 建议 Node 构建 + Nginx 托管 |
| Kubernetes | 支持 | 通过容器镜像、Service、Ingress 发布 |
| 百度内网 | 支持迁移 | 需要配置内网 API 地址并实现 API Repository |

## 未来接入点

- API：实现 `src/repositories/api/` 下的 Repository。
- 文件存储：扩展 `apiFileRepository` 或新增 `FileStorageRepository`。
- SSO：在应用入口和 API 请求层统一接入。
- Nginx 路由：使用 `try_files $uri $uri/ /index.html` 支持 SPA。
