# Stage 39A-Prep: Favorite / RecentUsage E2E Baseline Fix Report

## 1. Stage Goal

本轮的目标不是推进 Stage 39 的完整业务闭环，而是先修复 `Favorite` / `RecentUsage` 两个 e2e 测试基线中的契约问题，让现有测试能够稳定反映当前实现。

本轮只做以下事情：

- 修正 `favorite.e2e-spec.ts` 中 `status` 查询缺少 `userKey` 的现有契约问题；
- 修正 `favorite.e2e-spec.ts` 和 `recent-usage.e2e-spec.ts` 中删除 / 恢复相关断言对硬编码 `version` 的依赖；
- 保持生产业务代码不变；
- 不推进 `temporary userKey -> 登录用户 userId` 的真实后端闭环；
- 不做前端 API 接入。

本阶段定位为 **Stage 39A-Prep**，是 Stage 39 进入完整身份闭环之前的测试基线修复准备，不应被理解为 Stage 39 已完成。

## 2. Pre-development Inspection

本轮修改前，先检查了以下内容：

- `docs/backend/STAGE_37_FILE_DOWNLOAD_PREVIEW_REPORT.md` 的章节结构和报告粒度，确保本轮报告风格一致；
- `backend/test/favorite.e2e-spec.ts` 的当前断言和 in-memory repository 实现；
- `backend/test/recent-usage.e2e-spec.ts` 的当前断言和 in-memory repository 实现；
- 已存在的测试基线是否依赖共享 in-memory 状态；
- 现有测试中 `userKey` 的传参方式是否仍沿用临时契约；
- 当前变更是否涉及生产业务代码、schema、migration、seed 或前端。

检查后确认：

- 本轮问题集中在测试契约与测试断言，不在业务实现本身；
- `favorite.e2e-spec.ts` 仍在 `status` 查询中显式传入 `userKey`；
- 两个测试文件都存在对 `version` 的硬编码依赖，容易在共享 in-memory 状态下产生脆弱断言；
- 这轮不需要也不应该修改生产代码。

## 3. Favorite E2E Spec Changes

### 3.1 Status Query Contract

在 `backend/test/favorite.e2e-spec.ts` 中，`status` 查询仍按现有契约显式传入：

- `userKey=${AUTHENTICATED_TEST_USER_ID}`
- `knowledgePackageId=${existingPackageId}`

这说明本轮没有把 `userKey` 改造成基于登录用户 `userId` 的真实闭环，而是继续沿用当前 e2e 测试里已有的临时契约。

### 3.2 Delete / Restore Assertion Update

将删除测试改为使用 `createResponse.body.data.version`，而不是硬编码 `version=1`。

更新后的逻辑是：

- 创建 favorite；
- 从创建响应中读取 `id` 和 `version`；
- 删除时使用该 `version`；
- 恢复时继续使用同一个 `id` 作为验证基准；
- 断言恢复后的 `version` 按业务预期递增。

这使测试不再依赖共享 in-memory 状态下“首次创建一定是 version 1”的隐含假设。

### 3.3 Relevant Current Assertions

当前测试仍然验证了：

- 创建 favorite 成功；
- 列表可查到 favorite；
- 详情接口可读；
- status 接口返回 `isFavorited = true/false`；
- optimistic lock 仍然有效；
- 关键 payload 校验仍然有效。

## 4. RecentUsage E2E Spec Changes

### 4.1 Delete / Restore Assertion Update

在 `backend/test/recent-usage.e2e-spec.ts` 中，同样把删除与恢复测试从硬编码 `version=2` 的写法，调整为使用 `createResponse.body.data.version` 作为基准。

更新后的逻辑是：

- 创建 recent usage；
- 从创建响应中读取 `id` 和 `version`；
- 删除时使用该 `version`；
- 恢复时继续用原始 `id` 验证；
- 断言恢复后的 `useCount`、`deletedAt` 和 `version` 符合预期。

### 4.2 Why This Matters for RecentUsage

RecentUsage 的测试更容易受到共享 in-memory 状态影响，因为同一用户在同一知识包上的重复记录可能触发 touch、restore、soft delete 等不同路径。

使用 create 响应中的版本号后，测试不再依赖“前一个测试跑到什么状态”或“当前仓库内部版本一定是多少”的隐含假设。

### 4.3 Relevant Current Assertions

当前测试仍然验证了：

- 记录 recent usage 成功；
- 重复记录会触发更新而非重复创建；
- 列表和详情正常；
- 删除与恢复后的版本链路正常；
- optimistic lock 行为仍然可验证；
- payload 校验仍然有效。

## 5. userKey Contract Status

本轮明确保持了 `userKey` 的现状，没有做身份闭环迁移。

当前状态是：

- e2e 测试里仍显式使用 `userKey` 查询参数；
- `userKey` 仍是当前测试契约的一部分；
- 尚未迁移成基于登录用户 `userId` 的真实后端身份闭环；
- 这意味着 Stage 39 的核心身份改造仍未开始完成。

换句话说：本轮只是让测试基线可稳定运行，并未改变业务身份模型。

## 6. Root Cause of the Hardcoded Version Problem

硬编码 `version` 问题的根因是，测试直接假设了 repository 内部状态一定处于固定初始版本。

具体表现为：

- Favorite 旧测试默认删除时使用固定版本 `1`；
- RecentUsage 旧测试默认删除时使用固定版本 `2`；
- 但当前 e2e 用的是共享 in-memory repository，测试之间存在状态影响的可能；
- 一旦前置步骤、重复创建、恢复、touch 或其他路径发生变化，硬编码版本就会失真。

因此，这个问题本质上不是业务版本生成逻辑错误，而是测试断言把内部实现细节写死了。

## 7. Why Use the Version from the Create Response

改成使用 create 响应中的 `version`，原因如下：

- `create` 响应就是当前对象的真实初始版本来源；
- 它是对外契约的一部分，比测试内部假设更稳定；
- 可以避免测试依赖共享 in-memory 状态的隐式前置条件；
- 更符合“先创建、再删除、再恢复”的自然业务流程；
- 断言更接近真实 API 使用方式，而不是测试私有实现细节。

这次修改不是为了掩盖业务问题，而是为了让测试只依赖可观察契约，不依赖内部假设。

## 8. Files Added

- `docs/backend/STAGE_39A_PREP_FAVORITE_RECENT_USAGE_E2E_BASELINE_REPORT.md`

## 9. Files Modified

本轮没有修改生产业务代码。

本轮实际涉及的测试文件为：

- `backend/test/favorite.e2e-spec.ts`
- `backend/test/recent-usage.e2e-spec.ts`

## 10. Production Code Status

本轮**未修改生产业务代码**。

具体来说，本轮没有改动：

- `backend/src/modules/favorite/*`
- `backend/src/modules/recent-usage/*`
- 任何 controller/service/repository 的生产实现
- 任何 schema、migration、seed
- 任何前端 repository/service/component/hook

因此，本轮只是测试基线修复，不是产品行为变更。

## 11. Executed Test Command

本轮实际执行的验证命令如下：

```bash
cd backend
pnpm exec jest --config test/jest-e2e.config.cjs --runInBand --runTestsByPath test/favorite.e2e-spec.ts test/recent-usage.e2e-spec.ts
```

## 12. Real Test Results

真实执行结果：

```text
Test Suites: 2 passed, 2 total
Tests: 11 passed, 11 total
```

这说明本轮仅针对 `Favorite` / `RecentUsage` 的 e2e 基线修复已通过验证。

## 13. Untested Items in This Round

本轮没有执行以下验证：

- `pnpm prisma format`
- `pnpm db:generate`
- `pnpm build`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`
- `pnpm test:e2e` 全量执行
- `pnpm prisma migrate status`
- 前端构建或前端测试

这些未执行项并不表示失败，而是因为本轮目标明确限定为报告整理与两个 e2e 基线修复回顾，不涉及新功能开发或数据库变更。

## 14. Unfinished Stage 39 Work

本轮没有完成 Stage 39 的完整内容，尚未完成的部分包括：

- 将 `temporary userKey` 迁移为基于登录用户 `userId` 的真实后端闭环；
- 清理或重构仍依赖临时 userKey 的接口契约；
- 完成后端身份与权限链路的正式联通；
- 完成前端 API 接入；
- 补充 Stage 39 对应的业务验证和阶段报告。

也就是说，Stage 39 的主体工作仍然待做，本轮只是把测试基线先校正到真实可用状态。

## 15. Next Round Recommendation

下一轮建议优先推进以下内容：

1. 明确 Stage 39 的身份闭环范围；
2. 将 `userKey` 的临时契约逐步迁移到登录用户 `userId`；
3. 检查 `favorite` 和 `recent-usage` 后端接口是否需要一起调整输入、查询和权限上下文；
4. 只有在后端契约稳定后，再补前端 API 接入；
5. 完成后再补一份覆盖真实身份链路的正式阶段报告。

## 16. Acceptance Conclusion

本轮验收结论是：

- `Favorite` / `RecentUsage` 两个 e2e 基线修复已完成；
- 相关测试已真实通过；
- 生产业务代码未被修改；
- 仍然保留当前的 `userKey` 临时契约；
- Stage 39 的真实身份闭环与前端 API 接入仍未完成。

**Stage 39A-Prep 验收通过，仅完成 Favorite / RecentUsage E2E 基线修复。Stage 39 整体尚未完成，仍需将 temporary userKey 迁移为基于登录用户 userId 的真实后端闭环。**
