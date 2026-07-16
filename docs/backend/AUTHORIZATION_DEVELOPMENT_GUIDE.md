# Authorization Development Guide

## 当前阶段说明

Stage 25 使用开发阶段身份 Header 进行后端权限验证：

```text
x-dev-user: <username>
```

这只是开发阶段临时输入方式。正式接入百度 SSO 后，用户身份应由认证适配器从请求上下文中解析，客户端不再直接传入用户标识。

Production 环境禁止使用 DevelopmentAuthAdapter，这一限制已由 Stage 23 实现。

## 开发测试用户

Seed 会创建以下开发用户：

| Username | 状态 | 角色 | 用途 |
| --- | --- | --- | --- |
| dev-system-admin | ACTIVE | system-admin | 系统管理和全量权限验证 |
| dev-knowledge-admin | ACTIVE | knowledge-admin | 知识资产和业务配置管理 |
| dev-knowledge-user | ACTIVE | knowledge-user | 只读检索与个人行为能力 |
| dev-no-permission | ACTIVE | 无 | 验证 403 |
| dev-disabled-user | DISABLED | 无 | 验证禁用用户 403 |
| dev-locked-user | LOCKED | 无 | 验证锁定用户 403 |

这些用户不包含密码、Token、Cookie、SSO 票据或真实员工信息。

## 调用示例

系统管理员读取产品：

```bash
curl \
  -H "x-dev-user: dev-system-admin" \
  http://localhost:3000/api/v1/products
```

知识管理员创建知识包：

```bash
curl \
  -X POST \
  -H "Content-Type: application/json" \
  -H "x-dev-user: dev-knowledge-admin" \
  http://localhost:3000/api/v1/knowledge-packages \
  -d '{ "...": "..." }'
```

知识使用者执行检索：

```bash
curl \
  -H "x-dev-user: dev-knowledge-user" \
  "http://localhost:3000/api/v1/search/knowledge-packages?keyword=GPU"
```

无权限用户访问业务接口：

```bash
curl \
  -H "x-dev-user: dev-no-permission" \
  http://localhost:3000/api/v1/products
```

预期返回 403。

缺少 Header：

```bash
curl http://localhost:3000/api/v1/products
```

预期返回 401。

## 401 与 403

- 401：请求没有有效身份，例如缺少 `x-dev-user`、用户不存在、用户已软删除。
- 403：身份存在但不可用或权限不足，例如 DISABLED、LOCKED、无对应权限。

## 仍保持公开的接口

- `GET /health`
- `GET /api/v1/system/ping`
- `GET /api/v1/system/pagination-demo`

`GET /api/v1/auth/me` 需要认证，但不需要业务权限，且不会返回 roles 或 permissions。

## 前端兼容性提醒

当前前端尚未统一携带 `x-dev-user`。因此 Stage 25 后，前端直接调用受保护业务接口会收到 401。

本阶段不修改前端业务代码。后续接入真实认证或开发代理 Header 时，再统一处理前端请求封装。

## 当前保留的技术债务

- Favorite / RecentUsage 仍使用 `userKey` 请求字段，尚未迁移到 `CurrentUser.id`。
- 未实现部门数据范围、行级权限或字段级权限。
- 未启用 Redis 权限缓存。
- 未接入真实百度 SSO、JWT、Session 或 Cookie 登录。
