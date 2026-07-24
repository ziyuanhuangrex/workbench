# Stage 报告统一索引

本索引按各 Stage 的核心目标分类。报告即使同时提到前后端，也优先归入主要技术层；仅真正跨层的综合 E2E 或总体验证归入 `project`。历史测试结果、未执行项和结论均保留在原报告中，本次整理不改写其状态。

## 分类统计

| 分类 | 数量 | 范围 |
| --- | ---: | --- |
| Frontend | 16 | React、Vite、页面交互、前端 Repository 接入、浏览器行为 |
| Backend | 35 | NestJS、Prisma、API、权限、文件后端、审计、seed、认证 |
| Deployment | 6 | Docker、Linux、systemd、Nginx、运行配置、重启持久化 |
| Project | 2 | 跨前后端的综合 E2E 与阶段总体验证 |
| 合计 | 59 | 当前工作区中实际存在的 Stage 报告 |

## Frontend

| Stage | 报告 |
| --- | --- |
| 26 | [Frontend Development Authentication Integration](frontend/STAGE_26_FRONTEND_DEVELOPMENT_AUTHENTICATION_REPORT.md) |
| 28 | [Frontend Search API Integration](frontend/STAGE_28_FRONTEND_SEARCH_API_REPORT.md) |
| 29 | [Knowledge Package Read Integration](frontend/STAGE_29_KNOWLEDGE_PACKAGE_READ_REPORT.md) |
| 31 | [Knowledge Package Create Integration](frontend/STAGE_31_KNOWLEDGE_PACKAGE_CREATE_REPORT.md) |
| 32 | [Knowledge Package Update Integration](frontend/STAGE_32_KNOWLEDGE_PACKAGE_UPDATE_REPORT.md) |
| 33 | [Knowledge Package Delete API Integration](frontend/STAGE_33_KNOWLEDGE_PACKAGE_DELETE_REPORT.md) |
| 34 | [PackageFile Management Integration](frontend/STAGE_34_PACKAGE_FILE_MANAGEMENT_REPORT.md) |
| 34B | [FileAsset Selector Integration](frontend/STAGE_34B_FILE_ASSET_SELECTOR_REPORT.md) |
| 35 | [FileAsset Create](frontend/STAGE_35_FILE_ASSET_CREATE_REPORT.md) |
| 38 | [FileVersion Management](frontend/STAGE_38_FILE_VERSION_MANAGEMENT_REPORT.md) |
| 38B | [File Upload Binding Clarification](frontend/STAGE_38B_FILE_UPLOAD_BINDING_CLARIFICATION_REPORT.md) |
| 41 | [文件上传弹窗 UI 统一优化](frontend/STAGE_41_FILE_UPLOAD_MODAL_UI_REPORT.md) |
| 42 | [知识包操作按钮与维护页导航对齐优化](frontend/STAGE_42_UI_ALIGNMENT_POLISH_REPORT.md) |
| 44 | [前端真实权限可见性闭环](frontend/STAGE_44_FRONTEND_PERMISSION_VISIBILITY_CLOSURE_REPORT.md) |
| 45 | [前端登录失效与 401 状态统一处理闭环](frontend/STAGE_45_FRONTEND_SESSION_EXPIRY_401_CLOSURE_REPORT.md) |
| 46 | [操作日志详情查看闭环](frontend/STAGE_46_OPERATION_AUDIT_DETAIL_VIEW_REPORT.md) |

## Backend

| Stage | 报告 |
| --- | --- |
| 02 | [后端检查](backend/STAGE_02_INSPECTION_REPORT.md) |
| 03 | [配置体系与外部能力适配层](backend/STAGE_03_INFRASTRUCTURE_REPORT.md) |
| 04 | [API 基础规范与通用请求处理](backend/STAGE_04_API_FOUNDATION_REPORT.md) |
| 05 | [数据库基础设施](backend/STAGE_05_DATABASE_FOUNDATION_REPORT.md) |
| 06 | [Business Scene Module](backend/STAGE_06_BUSINESS_SCENE_REPORT.md) |
| 07 | [Product Module](backend/STAGE_07_PRODUCT_MODULE_REPORT.md) |
| 08 | [Business Stage Module](backend/STAGE_08_BUSINESS_STAGE_REPORT.md) |
| 09 | [Material Type Module](backend/STAGE_09_MATERIAL_TYPE_REPORT.md) |
| 10 | [Knowledge Package Module](backend/STAGE_10_KNOWLEDGE_PACKAGE_REPORT.md) |
| 11 | [File Asset](backend/STAGE_11_FILE_ASSET_REPORT.md) |
| 12 | [File Version](backend/STAGE_12_FILE_VERSION_REPORT.md) |
| 13 | [Package File Relation](backend/STAGE_13_PACKAGE_FILE_REPORT.md) |
| 14 | [Search Module](backend/STAGE_14_SEARCH_REPORT.md) |
| 15 | [Favorite Module](backend/STAGE_15_FAVORITE_REPORT.md) |
| 16 | [Recent Usage Module](backend/STAGE_16_RECENT_USAGE_REPORT.md) |
| 17 | [Department Module](backend/STAGE_17_DEPARTMENT_REPORT.md) |
| 18 | [Role Module](backend/STAGE_18_ROLE_REPORT.md) |
| 19 | [Permission Module](backend/STAGE_19_PERMISSION_REPORT.md) |
| 20 | [Role Permission Module](backend/STAGE_20_ROLE_PERMISSION_REPORT.md) |
| 21 | [User Module](backend/STAGE_21_USER_REPORT.md) |
| 22 | [User Role Module](backend/STAGE_22_USER_ROLE_REPORT.md) |
| 23 | [Authentication Foundation](backend/STAGE_23_AUTHENTICATION_FOUNDATION_REPORT.md) |
| 24 | [Permission Guard](backend/STAGE_24_PERMISSION_GUARD_REPORT.md) |
| 25 | [Permission Seed and API Protection](backend/STAGE_25_PERMISSION_SEED_AND_API_PROTECTION_REPORT.md) |
| 30 | [Business Demo Data Seed](backend/STAGE_30_BUSINESS_DEMO_SEED_REPORT.md) |
| 36 | [File Upload Foundation](backend/STAGE_36_FILE_UPLOAD_FOUNDATION_REPORT.md) |
| 36B | [File Upload Hardening](backend/STAGE_36B_FILE_UPLOAD_HARDENING_REPORT.md) |
| 37 | [File Download, Preview and Access Logging](backend/STAGE_37_FILE_DOWNLOAD_PREVIEW_REPORT.md) |
| 38D | [Search E2E Parallel Timeout Hardening](backend/STAGE_38D_SEARCH_E2E_PARALLEL_TIMEOUT_HARDENING_REPORT.md) |
| 39 | [Favorite / RecentUsage 登录用户闭环](backend/STAGE_39_FAVORITE_RECENT_USAGE_AUTHENTICATED_USER_CLOSURE_REPORT.md) |
| 40 | [核心操作审计日志](backend/STAGE_40_OPERATION_AUDIT_LOG_REPORT.md) |
| 47 | [演示知识包安全恢复与重置闭环](backend/STAGE_47_DEMO_KNOWLEDGE_PACKAGE_SAFE_RESET_REPORT.md) |
| 48 | [操作日志分页、排序与筛选一致性加固](backend/STAGE_48_OPERATION_AUDIT_PAGINATION_HARDENING_REPORT.md) |
| 49 | [操作日志筛选结果安全导出闭环](backend/STAGE_49_OPERATION_AUDIT_CSV_EXPORT_REPORT.md) |
| 51 | [生产认证适配器边界与 SSO 接入准备](backend/STAGE_51_AUTH_PROVIDER_ADAPTER_FOUNDATION_REPORT.md) |

## Deployment

| Stage | 报告 |
| --- | --- |
| 43 | [内网部署与容器化基础](deployment/STAGE_43_INTRANET_CONTAINER_DEPLOYMENT_FOUNDATION_REPORT.md) |
| 50 | [内网部署前运行配置校验与安全自检](deployment/STAGE_50_RUNTIME_CONFIGURATION_VALIDATION_REPORT.md) |
| 52 | [非 Docker 原生内网部署基础](deployment/STAGE_52_NATIVE_LINUX_DEPLOYMENT_FOUNDATION_REPORT.md) |
| 53 | [原生 Linux 后端启动链路修正](deployment/STAGE_53_NATIVE_LINUX_ARTIFACT_PATH_CORRECTION_REPORT.md) |
| 54 | [前端生产构建与 Nginx 接入](deployment/STAGE_54_FRONTEND_NGINX_INTEGRATION_REPORT.md) |
| 55 | [原生部署重启、上传下载与数据持久化验收](deployment/STAGE_55_NATIVE_DEPLOYMENT_RESTART_PERSISTENCE_ACCEPTANCE_REPORT.md) |

## Project

| Stage | 报告 |
| --- | --- |
| 27 | [Development Authentication E2E](project/STAGE_27_DEVELOPMENT_AUTH_E2E_REPORT.md) |
| 38C | [Stage 38 Verification and Hardening](project/STAGE_38C_STAGE_38_VERIFICATION_AND_HARDENING_REPORT.md) |

## 盘点说明

- 本轮未发现目标目录同名但内容不同的冲突。
- `docs/backend/STAGE_39A_PREP_FAVORITE_RECENT_USAGE_E2E_BASELINE_REPORT.md` 在本轮开始前已处于用户删除状态，未恢复、未纳入 59 份现存报告统计。
- Stage 报告之外的部署指南、API 文档、README、环境模板、源码和测试文件均未移动。
