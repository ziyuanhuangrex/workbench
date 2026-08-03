# Stage 54：前端生产构建与 Nginx 接入报告

## 1. Stage 54 目标

为已在 UTM Ubuntu 24.04 ARM64 正常运行的 NestJS后端补齐前端生产静态构建与 Nginx同源接入，使 `/opt/enterprise-knowledge-workbench/current/dist` 提供工作台，浏览器通过同源 `/api/v1` 访问 `127.0.0.1:3000` 后端。本报告只确认代码和模板验证；Ubuntu部署及 Mac浏览器验收尚未执行。

## 2. 开始前检查结果

- 根目录 `pnpm run build` 实际执行 `vite build`。
- Vite默认输出项目根目录 `dist/`。
- 前端通过 `src/config/appConfig.js` 和 `runtimeConfigValidation.js` 读取 `VITE_API_BASE_URL`，API client在该 base URL后拼接资源路径。
- `/api/v1` 是有效 root-relative生产配置，不需要也不允许把 `127.0.0.1:3000` 放进浏览器代码。
- Nginx已有 SPA fallback、静态缓存、API代理、健康代理及安全响应头，但 `server_name` 仍是占位值。
- release在目标目录构建前端，但原先未显式断言 `$TARGET/dist/index.html`。
- rollback已经检查 `$TARGET/dist/index.html` 及 Stage 53正确后端入口，无需修改。
- preflight原先未检查 `frontend.env` 可读性。
- 没有 `/health/live` 旧路径；当前真实路径为 `/health` 和 `/health/ready`。

## 3. 前端真实构建命令

在项目根目录加载公开 frontend环境后执行：

```bash
set -a
source deploy/env/frontend.demo.env.example
set +a
pnpm run build
```

等价于 Ubuntu从 `/etc/enterprise-knowledge-workbench/frontend.env` 加载变量后运行 `vite build`。没有使用 `vite preview`。

## 4. 前端实际环境变量契约

受控 demo使用：

```dotenv
VITE_API_BASE_URL=/api/v1
VITE_APP_ENV=production
VITE_DATA_SOURCE=api
VITE_FILE_UPLOAD_MODE=api
VITE_AUTH_PROVIDER=development
VITE_ENABLE_MOCK_API=false
```

构建变量全部是浏览器可见的公开配置，不包含数据库URL、密码、Token、Cookie或后端环境文件。

定向检查发现旧前端认证配置把 `VITE_APP_ENV=production` 一律视为禁止 development身份，这与本阶段明确的“优化生产构建 + 受控 demo development auth”组合冲突。已最小调整为：只有显式选择 `VITE_AUTH_PROVIDER=development` 时才启用受白名单约束的开发身份；`baidu-sso` 不发送 development Header。正式 production模板仍选择 `baidu-sso`，后端 `NODE_ENV=production` 禁止 development auth的 fail-closed边界未修改。

## 5. Vite 真实输出目录

真实构建生成：

```text
dist/index.html
dist/assets/index-<hash>.css
dist/assets/index-<hash>.js
```

本轮 `test -f dist/index.html` 通过。前端由 Nginx直接提供，不运行 Node静态服务器。

## 6. Nginx root 与 release 目录对应关系

最终配置：

```nginx
listen 80;
server_name _;
root /opt/enterprise-knowledge-workbench/current/dist;
index index.html;
```

当前 `current` 指向 `/opt/enterprise-knowledge-workbench/releases/20260724-initial`，因此 root最终解析到该 release的 `dist`。release脚本在切换 current前检查 `$TARGET/dist/index.html`；rollback继续检查目标 release的前后端产物。

## 7. `/api/v1` 反向代理设计

```nginx
location /api/v1/ {
    proxy_pass http://127.0.0.1:3000;
}
```

`proxy_pass` 没有URI尾部，因此 Nginx保留完整 `/api/v1/...` 路径。配置继续转发 Host、X-Real-IP、X-Forwarded-For、X-Forwarded-Proto与X-Request-Id；关闭API缓存和代理缓冲。浏览器bundle只包含 `/api/v1`，不包含 `127.0.0.1:3000`。

## 8. SPA 刷新处理

非静态文件请求使用：

```nginx
try_files $uri $uri/ /index.html;
```

因此前端路径刷新会回退到 index。`/api/v1/` 和健康检查有更具体 location，不会被SPA fallback吞掉。

## 9. 缓存和上传限制

- `index.html`：`no-cache, no-store, must-revalidate`；
- hash静态资源：一年 `public, immutable`；
- API及健康响应：`no-store`；
- `client_max_body_size 55m`，覆盖后端50 MiB上限；
- 上传/下载代理读写超时300秒；
- 没有 uploads alias或autoindex；
- 保留 X-Content-Type-Options、Referrer-Policy、X-Frame-Options；
- 本阶段没有 HTTPS或虚假证书配置，也没有未经确认的 allowlist。

## 10. 修改文件清单

- `deploy/env/frontend.demo.env.example`
- `deploy/nginx/enterprise-knowledge-workbench.conf`
- `deploy/scripts/preflight.sh`
- `deploy/scripts/release.sh`
- `docs/deployment/NATIVE_LINUX_DEPLOYMENT_GUIDE.md`
- `src/auth/authConfig.js`
- `src/auth/authConfig.test.js`
- `src/auth/developmentIdentityProvider.js`
- `src/auth/developmentIdentityProvider.test.js`

## 11. 新增文件清单

- `docs/reports/stages/stage-50-59/STAGE_54_FRONTEND_NGINX_INTEGRATION_REPORT.md`

## 12. 所有测试和静态检查的真实结果

执行日期：2026-07-24。

| 命令或检查 | 真实结果 |
| --- | --- |
| `pnpm test` | 通过：135 tests，0 failed |
| 加载 demo frontend变量后 `pnpm run build` | 通过：Vite 8.1.3，120 modules transformed |
| `test -f dist/index.html` | 通过 |
| 检查 `dist` 不含 `127.0.0.1:3000` | 通过，无匹配 |
| 检查 bundle包含 `/api/v1` | 通过 |
| 检查 bundle包含受控 `x-dev-user` 支持 | 通过 |
| 检查 bundle不含旧的“production禁止development身份”阻塞错误 | 通过 |
| `bash -n deploy/scripts/preflight.sh` | 通过 |
| `bash -n deploy/scripts/release.sh` | 通过 |
| `bash -n deploy/scripts/rollback.sh` | 通过 |
| 精确检查 Nginx listen/server_name/root/proxy_pass/try_files | 通过 |
| 检查脚本无 `rm -rf`、危险 Prisma命令或自动seed | 通过 |
| 检查无 `/health/live`、uploads alias/autoindex | 通过 |
| `git diff --check` | 通过 |

## 13. 未执行或失败的验证

当前 Codex/macOS环境没有 `nginx` 可执行文件，因此 `nginx -t` 未执行，没有伪造通过。未连接 Ubuntu、未执行 systemctl、未修改 `/etc/nginx`、未启动 Nginx站点。

Ubuntu静态部署、Nginx真实解析、Mac浏览器页面、SPA刷新和同源API调用均待用户人工验收。按用户规则，这些未完成前不能把 Stage 54最终判定为通过。

## 14. 是否修改业务代码

未修改知识包、收藏、最近使用、操作日志、上传等业务功能，也未修改页面UI。仅调整受控 demo的前端认证配置派生，使用户明确要求的 `production + api + development provider` 构建能够发送既有白名单 `x-dev-user`；正式生产仍由 baidu-sso模板和后端 fail-closed保护。

## 15. 是否修改数据库、migration 或 seed

没有。未连接数据库，未修改 Prisma schema或migration，未执行seed、db push、migrate dev或migrate reset。

## 16. 是否执行 Git 操作

只执行了只读状态/差异检查；未执行 commit或push。

## 17. Ubuntu 上仍需执行的准确命令

```bash
cd /home/ziyuanhuang/workbench-source
pnpm install --frozen-lockfile
set -a
source /etc/enterprise-knowledge-workbench/frontend.env
set +a
pnpm test
pnpm run build
test -f dist/index.html

sudo install -d -o root -g knowledge-workbench -m 0755 \
  /opt/enterprise-knowledge-workbench/releases/20260724-initial/dist
sudo cp -a dist/. /opt/enterprise-knowledge-workbench/releases/20260724-initial/dist/
sudo chown -R root:knowledge-workbench \
  /opt/enterprise-knowledge-workbench/releases/20260724-initial/dist
sudo find /opt/enterprise-knowledge-workbench/releases/20260724-initial/dist \
  -type d -exec chmod 0755 {} +
sudo find /opt/enterprise-knowledge-workbench/releases/20260724-initial/dist \
  -type f -exec chmod 0644 {} +
test -f /opt/enterprise-knowledge-workbench/current/dist/index.html

sudo install -m 0644 deploy/nginx/enterprise-knowledge-workbench.conf \
  /etc/nginx/sites-available/enterprise-knowledge-workbench.conf
if [ -e /etc/nginx/sites-enabled/default ] || [ -L /etc/nginx/sites-enabled/default ]; then
  sudo unlink /etc/nginx/sites-enabled/default
fi
sudo ln -sfn /etc/nginx/sites-available/enterprise-knowledge-workbench.conf \
  /etc/nginx/sites-enabled/enterprise-knowledge-workbench.conf
sudo nginx -t
sudo systemctl reload nginx

curl -fsS http://127.0.0.1/ >/dev/null
curl -fsS http://127.0.0.1/health
curl -fsS http://127.0.0.1/health/ready
curl -i http://127.0.0.1/api/v1/auth/me
```

`frontend.env` 必须与本报告第4节一致。不要把后端env或数据库秘密source进前端构建。

## 18. Mac 浏览器人工验收步骤

1. 打开 `http://192.168.64.3`，确认不是 Nginx欢迎页。
2. 确认工作台页面、样式和静态资源正常加载。
3. 打开浏览器网络面板，确认请求使用 `http://192.168.64.3/api/v1/...`。
4. 确认没有浏览器请求指向 `127.0.0.1:3000`。
5. 切换受控 development用户，确认 `/auth/me` 与权限结果正常。
6. 进入资料维护等页面后刷新，确认SPA fallback不返回404。
7. 验证列表、搜索和一次允许的管理操作，确认同源代理可用。
8. 出错时检查 `systemctl status nginx`、`journalctl -u nginx`、`/var/log/nginx/error.log` 及后端systemd日志。

## 19. 已知限制

- 仍是受网络边界保护的 development auth demo，不是正式生产认证；
- 未配置 HTTPS、正式域名或百度 SSO；
- Codex环境没有执行真实 `nginx -t`；
- 当前手工复制不会删除旧hash资源，但 index只引用本次hash文件，不影响运行；后续正式release由release脚本生成独立目录；
- Ubuntu部署与 Mac浏览器验收尚未完成。

## 20. 是否建议 Stage 54 通过

代码、构建、Nginx模板和部署脚本验证已完成，没有当前代码级阻塞。建议同步到 Ubuntu执行第17节命令并完成第18节验收。

**当前结论：Stage 54 条件完成，等待 Ubuntu Nginx真实部署和 Mac浏览器人工验收；在用户确认前不得标记为最终验收通过，也不进入 Stage 55。**
