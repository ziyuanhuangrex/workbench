/**
 * ------------------------------------------------------------------
 * File Name   : MaintenanceEditor.test.js
 * Module      : UI Component Test
 * Description : 验证资料维护编辑器中知识包 Code 的只读规则。
 * Responsibilities :
 *   - 防止编辑状态下误开放 Code 输入。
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

test('knowledge package code input is read-only after package is saved', () => {
  const source = readFileSync(new URL('./MaintenanceEditor.jsx', import.meta.url), 'utf8')

  assert.match(source, /value=\{editingPackage\.code\}[\s\S]*readOnly=\{isPackageSaved\}/)
})
