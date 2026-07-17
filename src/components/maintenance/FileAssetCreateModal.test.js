/**
 * ------------------------------------------------------------------
 * File Name   : FileAssetCreateModal.test.js
 * Module      : UI Component Test
 * Description : 验证 FileAsset 创建弹窗保留元数据创建边界。
 * Responsibilities :
 *   - 确认创建表单包含关键元数据字段。
 *   - 确认提交按钮具备 loading 防重复提交状态。
 *   - 确认文案明确不上传文件内容和不自动加入知识包。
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

test('FileAsset create modal exposes metadata fields and loading submit guard', () => {
  const source = readFileSync(new URL('./FileAssetCreateModal.jsx', import.meta.url), 'utf8')

  assert.match(source, /文件显示名称/)
  assert.match(source, /原始文件名/)
  assert.match(source, /扩展名/)
  assert.match(source, /MIME 类型/)
  assert.match(source, /文件大小（字节）/)
  assert.match(source, /负责人/)
  assert.match(source, /disabled=\{loading\}/)
  assert.match(source, /不会上传二进制文件/)
  assert.match(source, /不会自动加入知识包/)
})
