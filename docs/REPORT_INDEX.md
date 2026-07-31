# Stage 报告统一索引

本索引按各 Stage 的核心目标分类。报告即使同时提到前后端，也优先归入主要技术层；仅真正跨层的综合 E2E 或总体验证归入 `project`。历史测试结果、未执行项和结论均保留在原报告中，本次整理不改写其状态。

## 分类统计

| 分类 | 数量 | 范围 |
| --- | ---: | --- |
| Frontend | 17 | React、Vite、页面交互、前端 Repository 接入、浏览器行为 |
| Backend | 35 | NestJS、Prisma、API、权限、文件后端、审计、seed、认证 |
| Deployment | 18 | Docker、Linux、systemd、Nginx、运行配置、重启持久化、交接治理、备份恢复、Ubuntu 真实验收、监控响应、标准发布与回滚、发布权限归一化、跨平台元数据与激活等待治理 |
| Project | 14 | 跨前后端的综合 E2E、阶段总体验证、业务闭环与最终交接收口 |
| 合计 | 84 | 当前工作区中实际存在的 Stage 报告 |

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
| 61A | [上传后加入知识包流程与文件资产入口精简（PASS）](frontend/STAGE_61A_PACKAGE_FILE_ATTACH_FLOW_AND_FILE_ASSET_ENTRY_SIMPLIFICATION_REPORT.md) |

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
| 56 | [生产交接与凭据治理基础](deployment/STAGE_56_PRODUCTION_HANDOVER_AND_CREDENTIAL_GOVERNANCE_REPORT.md) |
| 57 | [生产备份与安全恢复演练基础](deployment/STAGE_57_PRODUCTION_BACKUP_AND_RECOVERY_REPORT.md) |
| 57B | [Ubuntu 真实备份与恢复验收（PASS）](deployment/STAGE_57B_UBUNTU_BACKUP_RESTORE_ACCEPTANCE_REPORT.md) |
| 58 | [生产运行监控、日志治理与故障响应基础（PASS）](deployment/STAGE_58_MONITORING_LOGGING_AND_INCIDENT_RESPONSE_REPORT.md) |
| 59 | [标准原生发布包、版本一致性与回滚基础（PASS WITH LIMITATIONS）](deployment/STAGE_59_NATIVE_RELEASE_ARTIFACT_AND_ROLLBACK_REPORT.md) |
| 59C | [原生发布权限归一化与 final6 修复（BLOCKED）](deployment/STAGE_59C_NATIVE_RELEASE_PERMISSION_NORMALIZATION_REPORT.md) |
| 59D | [发布包跨平台元数据清理与可信验证基线闭环（PASS WITH LIMITATIONS）](deployment/STAGE_59D_RELEASE_METADATA_AND_TRUSTED_BASELINE_REPORT.md) |
| 59E | [原生发布激活等待、健康探测重试与失败恢复加固（PASS WITH LIMITATIONS）](deployment/STAGE_59E_RELEASE_ACTIVATION_WAIT_AND_RECOVERY_REPORT.md) |
| 59F | [final6-r3 Ubuntu 标准发布与真实激活等待验收（PASS）](deployment/STAGE_59F_FINAL6_R3_UBUNTU_STANDARD_RELEASE_ACCEPTANCE_REPORT.md) |
| 59G | [受控真实 rollback 与 final6-r3 重新激活验收（BLOCKED）](deployment/STAGE_59G_CONTROLLED_ROLLBACK_AND_REACTIVATION_REPORT.md) |
| 59H | [旧版 release 可信兼容基线与受控回滚闭环（PASS）](deployment/STAGE_59H_LEGACY_RELEASE_TRUST_BASELINE_AND_CONTROLLED_ROLLBACK_REPORT.md) |
| 59I | [最新功能集成标准发布、Ubuntu 部署与回滚验收（PASS）](deployment/STAGE_59I_INTEGRATED_STANDARD_RELEASE_AND_UBUNTU_ACCEPTANCE_REPORT.md) |

Stage 59I 已将 Stage 60F、61A、61B、61C 集成发布到 Ubuntu，并通过新备份、标准发布、真实功能验收、final7-r1 -> final6-r3 rollback、final6-r3 在 28 migration schema 上的兼容性检查及 final7-r1 重新激活。Stage 62B 随后以 final7-r1 为基线发布 final8-r1，并完成 final8-r1 -> final7-r1 -> final8-r1 回滚闭环。Stage 63 从 clean commit 构建并发布 final9-r1，完成受控 Ubuntu 重启和 final9-r1 -> final8-r1 -> final9-r1 回滚闭环。Stage 63B 将 Stage 63A 操作日志 UI 补丁发布为 final10-r1，并完成 final10-r1 -> final9-r1 -> final10-r1 回滚闭环；当前 Ubuntu 运行 final10-r1，final7-r1、final8-r1 与 final9-r1 保留。

### 交接文档

- [生产交接指南](deployment/PRODUCTION_HANDOVER_GUIDE.md)
- [生产凭据清单模板](deployment/PRODUCTION_CREDENTIAL_INVENTORY_TEMPLATE.md)
- [生产交接验收清单](deployment/PRODUCTION_HANDOVER_CHECKLIST.md)
- [生产备份与安全恢复指南](deployment/BACKUP_AND_RECOVERY_GUIDE.md)
- [生产监控、日志治理与故障响应指南](deployment/MONITORING_AND_INCIDENT_RESPONSE_GUIDE.md)
- [工作台事故记录模板](deployment/INCIDENT_RECORD_TEMPLATE.md)
- [原生 Linux 标准发布与回滚指南](deployment/NATIVE_RELEASE_AND_ROLLBACK_GUIDE.md)

## Project

| Stage | 报告 |
| --- | --- |
| 27 | [Development Authentication E2E](project/STAGE_27_DEVELOPMENT_AUTH_E2E_REPORT.md) |
| 38C | [Stage 38 Verification and Hardening](project/STAGE_38C_STAGE_38_VERIFICATION_AND_HARDENING_REPORT.md) |
| 60 | [文件检索元数据交互重构与工作流检索闭环（PASS WITH LIMITATIONS）](deployment/STAGE_60_METADATA_SEARCH_UX_AND_WORKFLOW_CLOSURE_REPORT.md) |
| 60 | [元数据关系与工作产出检索闭环（PASS WITH LIMITATIONS）](deployment/STAGE_60_METADATA_RELATION_AND_WORKFLOW_SEARCH_CLOSURE_REPORT.md) |
| 60B | [元数据关系与工作产出检索真实 API、PostgreSQL 和浏览器验收（BLOCKED）](deployment/STAGE_60B_REAL_API_AND_BROWSER_ACCEPTANCE_REPORT.md) |
| 60C | [知识检索与伪 AI 推荐清理验收（PASS）](deployment/STAGE_60C_SEARCH_AND_RECOMMENDATION_CLEANUP_REPORT.md) |
| 60D | [搜索结果定位、文件命中解释与卡片布局优化（PASS WITH LIMITATIONS）](deployment/STAGE_60D_SEARCH_RESULT_NAVIGATION_AND_CARD_LAYOUT_REPORT.md) |
| 60E | [PackageFile、FileAsset 与搜索命中身份一致性（PASS）](deployment/STAGE_60E_FILE_IDENTITY_AND_SEARCH_CONSISTENCY_REPORT.md) |
| 60F | [真实文件身份、搜索字段语义与错误命中修复（PASS）](deployment/STAGE_60F_CANONICAL_FILE_IDENTITY_AND_SEARCH_CORRECTION_REPORT.md) |
| 61B | [文件资产安全删除与同名上传冲突处理（PASS）](project/STAGE_61B_FILE_ASSET_SAFE_DELETE_AND_DUPLICATE_UPLOAD_CONFLICT_REPORT.md) |
| 61C | [重复文件继续上传语义与冲突弹窗布局修复（PASS）](project/STAGE_61C_DUPLICATE_UPLOAD_OVERRIDE_AND_CONFLICT_MODAL_LAYOUT_REPORT.md) |
| 62A | [Office 文档安全预览基础与本地闭环（PASS WITH LIMITATIONS）](project/STAGE_62A_OFFICE_DOCUMENT_PREVIEW_FOUNDATION_REPORT.md) |
| 62B | [Office 文档预览 Ubuntu 生产加固、标准发布与完整验收（PASS）](project/STAGE_62B_OFFICE_PREVIEW_UBUNTU_HARDENED_RELEASE_AND_ACCEPTANCE_REPORT.md) |
| 63 | [最终收口、可追溯标准发布与管理员交接（PASS）](project/STAGE_63_FINAL_HANDOFF_TRACEABLE_RELEASE_AND_OPERATIONAL_CLOSURE_REPORT.md) |
| 63A | [操作日志筛选区与导出按钮 UI 一致性优化（PASS）](project/STAGE_63A_OPERATION_LOG_TOOLBAR_UI_POLISH_REPORT.md) |
| 63B | [操作日志 UI 补丁 final10 发布与验收（PASS）](project/STAGE_63B_OPERATION_LOG_UI_FINAL10_RELEASE_AND_ACCEPTANCE_REPORT.md) |

## 盘点说明

- 本轮未发现目标目录同名但内容不同的冲突。
- `docs/backend/STAGE_39A_PREP_FAVORITE_RECENT_USAGE_E2E_BASELINE_REPORT.md` 在本轮开始前已处于用户删除状态，未恢复、未纳入 59 份现存报告统计。
- Stage 报告之外的部署指南、API 文档、README、环境模板、源码和测试文件均未移动。
