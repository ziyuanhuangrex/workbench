/**
 * ------------------------------------------------------------------
 * File Name   : MaintenanceList.test.js
 * Module      : UI Component Test
 * Description : 验证资料维护列表删除入口传递完整知识包上下文。
 * Responsibilities :
 *   - 防止删除入口丢失 version。
 *   - 不引入额外 React 测试依赖。
 *
 * Dependencies :
 *   - node:test
 *   - node:fs
 *
 * Future :
 *   - 未来可替换为 React Testing Library 的交互测试。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

test('knowledge package delete action passes the full package item', () => {
  const source = readFileSync(new URL('./MaintenanceList.jsx', import.meta.url), 'utf8')

  assert.match(source, /onDeletePackage\(item\)/)
})
