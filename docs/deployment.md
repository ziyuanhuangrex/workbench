# 部署说明

本项目是 React + Vite 静态前端应用，构建产物位于 `dist/`。当前没有依赖任何特定云平台运行时，构建后可以部署到 Vercel、Nginx、Docker、Kubernetes、普通 Linux 静态服务器或百度内网静态资源服务。

## 当前支持

- Vercel：可继续按静态 Vite 项目部署。
- Nginx：执行 `pnpm run build` 后，将 `dist/` 内容发布到 Nginx 静态目录。
- Docker：使用 Node 镜像构建，再用 Nginx 镜像托管 `dist/`。
- Kubernetes：通过容器镜像发布，Service/Ingress 负责流量入口。
- 百度内网：将 `dist/` 放入内网静态托管环境，API 地址通过环境变量切换。

## 环境配置

部署到不同平台时优先修改 `.env.*` 或平台环境变量：

```bash
VITE_APP_ENV=production
VITE_DATA_SOURCE=api
VITE_API_BASE_URL=https://your-internal-api.example.com/api/v1
VITE_ENABLE_DEMO_DATA=false
VITE_ENABLE_MOCK_API=false
VITE_ENABLE_RESET_BUTTON=false
VITE_ENABLE_DEV_TOOLS=false
```

说明：

- `VITE_API_BASE_URL`：后端 API 地址。迁移百度内网时主要修改此项。
- `VITE_DATA_SOURCE`：当前数据源。`local` 使用浏览器本地存储，`api` 预留给内网接口仓储。
- `VITE_ENABLE_DEMO_DATA`：是否启用演示数据。
- `VITE_ENABLE_MOCK_API`：是否允许本地 mock 写操作。
- `VITE_FILE_UPLOAD_MODE`：当前为 `metadata-only`，未来可切换为后端签发凭证直传。
- `VITE_MAX_UPLOAD_SIZE` / `VITE_ALLOWED_FILE_TYPES`：仅用于浏览器端提示和基础校验，不代表安全边界。

所有 `VITE_` 变量都会暴露给浏览器。对象存储永久密钥、SSO 密钥和任何后端凭证必须由后端保管，不能写入前端环境变量。

## API Repository 替换位置

页面层统一调用 `documentService`，服务层通过 Repository Factory 切换数据源。接入百度内网 API 时，主要实现：

- `src/repositories/api/apiKnowledgePackageRepository.js`
- `src/repositories/api/apiProductRepository.js`
- `src/repositories/api/apiFileRepository.js`
- 必要时调整 `src/repositories/repositoryFactory.js` 的数据源选择策略。

页面、筛选逻辑和资料维护表单不需要直接感知 API 地址。

## 对象存储替换位置

当前文件上传仍是前端演示模式，只保存文件元数据，不保存真实文件内容。未来接入百度 OSS、MinIO、S3、NAS 或公司文件服务时，建议新增或扩展文件存储仓储：

- 文件元数据：`src/repositories/api/apiFileRepository.js`
- 文件内容上传：可新增 `FileStorageRepository`，由 API Repository 调用内网文件服务。
- 资料维护页面仍只调用 service/repository，不直接写对象存储逻辑。

## SSO 接入位置

当前项目未接入登录和鉴权。未来接入公司 SSO 时建议：

- 在应用入口层增加认证状态 Provider。
- 在 API Repository 请求层统一添加 token 或 cookie 认证。
- 不在具体页面组件中散落鉴权请求。

## Nginx 配置建议

SPA 静态部署需要将路由回退到 `index.html`：

```nginx
server {
  listen 80;
  server_name your-domain.example.com;

  root /usr/share/nginx/html;
  index index.html;

  location / {
    try_files $uri $uri/ /index.html;
  }

  location /api/ {
    proxy_pass https://your-internal-api.example.com/api/v1/;
  }
}
```

如果 API 使用独立域名，也可以不配置 `/api/` 代理，直接将 `VITE_API_BASE_URL` 配置为完整内网 API 地址。

## Docker 部署建议

推荐多阶段构建：

```dockerfile
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN corepack enable && pnpm install --frozen-lockfile
COPY . .
RUN pnpm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
```

## Kubernetes 部署建议

- 使用 Docker 镜像发布静态站点。
- 通过 ConfigMap 管理 Nginx 配置。
- 通过 Ingress 暴露域名。
- API 地址建议在构建阶段通过 `.env.production` 注入；如果需要运行时切换，可后续增加运行时配置文件加载机制。

## 平台无关原则

- 不在代码中写死平台域名。
- 不在页面中直接读取平台环境变量。
- API 访问统一走 `appConfig.apiBaseUrl` 和 Repository。
- 文件存储统一走 Repository，不绑定特定云厂商。
