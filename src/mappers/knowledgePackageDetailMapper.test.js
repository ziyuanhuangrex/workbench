import assert from 'node:assert/strict'
import test from 'node:test'
import { mapKnowledgePackageDetail } from './knowledgePackageDetailMapper.js'

test('maps API detail to stable frontend model without leaking storage fields', () => {
  const result = mapKnowledgePackageDetail({
    id: 'pack-1',
    code: 'gpu-package',
    name: 'GPU 知识包',
    description: 'GPU 售前材料',
    owner: '解决方案组',
    status: 'ACTIVE',
    isEnabled: true,
    businessScene: { id: 'scene-1', code: 'rd', name: '研发域' },
    businessStage: { id: 'stage-1', code: 'solution', name: '方案设计' },
    product: { id: 'product-1', code: 'gpu', name: 'GPU', category: '基础云' },
    materialType: { id: 'material-1', code: 'ppt', name: '方案PPT' },
    files: [
      {
        packageFileId: 'pf-2',
        displayName: '后置文件',
        sortOrder: 2,
        fileAsset: {
          id: 'fa-2',
          name: '后置文件',
          extension: 'pdf',
          size: 1024,
          storageKey: 'should-not-leak',
          storageType: 'bos',
        },
        currentVersion: null,
      },
      {
        packageFileId: 'pf-1',
        displayName: 'GPU 方案 PPT',
        sortOrder: 1,
        isRequired: true,
        note: '客户汇报',
        fileAsset: {
          id: 'fa-1',
          name: 'GPU 方案 PPT',
          originalFilename: 'gpu.pptx',
          extension: 'pptx',
          mimeType: 'pptx',
          size: '2048',
          status: 'ACTIVE',
          isEnabled: true,
          description: 'PPT材料',
          owner: '解决方案组',
          updatedAt: '2026-07-15T00:00:00.000Z',
          storageKey: 'should-not-leak',
          storageType: 'bos',
        },
        currentVersion: {
          id: 'fv-1',
          versionNumber: 1,
          originalFilename: 'gpu-v1.pptx',
          extension: 'pptx',
          mimeType: 'pptx',
          size: '9007199254740993',
          checksum: null,
          changeLog: '初版',
          createdBy: 'dev-system-admin',
          createdAt: '2026-07-15T00:00:00.000Z',
          storageKey: 'should-not-leak',
          storageType: 'bos',
        },
      },
    ],
  })

  assert.equal(result.name, 'GPU 知识包')
  assert.equal(result.sceneName, '研发域')
  assert.equal(result.productName, 'GPU')
  assert.equal(result.files[0].packageFileId, 'pf-1')
  assert.equal(result.files[0].searchTitle, 'GPU 方案 PPT')
  assert.equal(result.files[0].currentFileName, 'gpu-v1.pptx')
  assert.equal(result.files[0].actualFileName, 'gpu-v1.pptx')
  assert.equal(result.files[0].assetDisplayTitle, 'GPU 方案 PPT')
  assert.equal(result.files[0].fileAsset.size, '2048')
  assert.equal(result.files[0].currentVersion.size, '9007199254740993')
  assert.equal(result.files[0].fileAsset.storageKey, undefined)
  assert.equal(result.files[0].currentVersion.storageKey, undefined)
  assert.equal(result.files[1].currentVersion, null)
  assert.equal(result.files[1].storageStatus, 'metadata-only')
  assert.equal(result.fileCount, 2)
})

test('uses the current FileVersion as canonical file identity instead of the FileAsset display title', () => {
  const result = mapKnowledgePackageDetail({
    id: 'pack-identity',
    files: [{
      packageFileId: 'pf-identity',
      fileAssetId: 'fa-identity',
      displayName: 'STAGE60-TITLE-091840',
      note: 'STAGE60-DESCRIPTION-091840',
      tags: ['STAGE60-TAG-091840'],
      fileAsset: {
        id: 'fa-identity',
        name: '截屏2026-07-20 14.20.43.png',
        originalFilename: 'stage38_upload_test_v2.pdf',
      },
      currentVersion: {
        id: 'fv-current',
        versionNumber: 2,
        originalFilename: 'stage38_upload_test_v2.pdf',
        extension: 'pdf',
        mimeType: 'application/pdf',
        size: '1894',
      },
    }],
  })

  assert.equal(result.files[0].packageFileId, 'pf-identity')
  assert.equal(result.files[0].fileAssetId, 'fa-identity')
  assert.equal(result.files[0].searchTitle, 'STAGE60-TITLE-091840')
  assert.equal(result.files[0].currentFileName, 'stage38_upload_test_v2.pdf')
  assert.equal(result.files[0].actualFileName, 'stage38_upload_test_v2.pdf')
  assert.equal(result.files[0].assetDisplayTitle, '截屏2026-07-20 14.20.43.png')
  assert.equal(result.files[0].name, 'stage38_upload_test_v2.pdf')
  assert.equal(result.files[0].title, 'stage38_upload_test_v2.pdf')
  assert.equal(result.files[0].format, 'pdf')
  assert.equal(result.files[0].mimeType, 'application/pdf')
})

test('maps localStorage documents and keeps empty files stable', () => {
  const result = mapKnowledgePackageDetail({
    id: 'local-pack',
    name: '本地知识包',
    scene: { id: 'scene-1', name: '研发域' },
    product: { id: 'product-1', name: '千帆', groupName: '大模型' },
    workflowStage: { id: 'stage-1', name: '方案设计' },
    documents: [
      {
        id: 'doc-1',
        title: '本地文档',
        format: 'pdf',
        owner: '资料维护员',
        updatedAt: '2026-07-15',
        status: 'active',
      },
    ],
  })

  assert.equal(result.files.length, 1)
  assert.equal(result.files[0].title, '本地文档')
  assert.equal(result.files[0].format, 'pdf')
  assert.equal(result.documents, result.files)
})
