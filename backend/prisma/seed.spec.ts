import {
  BUSINESS_DEMO_FILE_ASSETS,
  BUSINESS_DEMO_FILE_VERSIONS,
  BUSINESS_DEMO_KNOWLEDGE_PACKAGES,
  BUSINESS_DEMO_MATERIAL_TYPES,
  BUSINESS_DEMO_PACKAGE_FILES,
  BUSINESS_DEMO_PRODUCTS,
  BUSINESS_DEMO_SCENES,
  BUSINESS_DEMO_STAGES,
} from './seed'
import { DEVELOPMENT_USER_SEEDS, ROLE_SEED_DEFINITIONS } from '../src/modules/authorization/role-permission-matrix'

function expectUnique(values: readonly string[]): void {
  expect(new Set(values).size).toBe(values.length)
}

describe('Business demo seed definitions', () => {
  it('uses unique stable codes and storage identifiers', () => {
    expectUnique(BUSINESS_DEMO_SCENES.map((item) => item.code))
    expectUnique(BUSINESS_DEMO_STAGES.map((item) => item.code))
    expectUnique(BUSINESS_DEMO_PRODUCTS.map((item) => item.code))
    expectUnique(BUSINESS_DEMO_MATERIAL_TYPES.map((item) => item.code))
    expectUnique(BUSINESS_DEMO_KNOWLEDGE_PACKAGES.map((item) => item.code))
    expectUnique(BUSINESS_DEMO_FILE_ASSETS.map((item) => item.key))
    expectUnique(BUSINESS_DEMO_FILE_ASSETS.map((item) => item.storageKey))
    expectUnique(BUSINESS_DEMO_FILE_VERSIONS.map((item) => item.storageKey))
  })

  it('keeps each knowledge package connected to at least one package file', () => {
    const packageFileCounts = new Map<string, number>()

    for (const packageFile of BUSINESS_DEMO_PACKAGE_FILES) {
      packageFileCounts.set(
        packageFile.knowledgePackageCode,
        (packageFileCounts.get(packageFile.knowledgePackageCode) ?? 0) + 1,
      )
    }

    expect(BUSINESS_DEMO_KNOWLEDGE_PACKAGES.every((item) => (packageFileCounts.get(item.code) ?? 0) >= 1)).toBe(true)
  })

  it('keeps package file relations unique and connected to known assets', () => {
    const packageFileKeys = BUSINESS_DEMO_PACKAGE_FILES.map(
      (item) => `${item.knowledgePackageCode}:${item.fileAssetKey}`,
    )
    const fileAssetKeys = new Set(BUSINESS_DEMO_FILE_ASSETS.map((item) => item.key))

    expectUnique(packageFileKeys)
    expect(BUSINESS_DEMO_PACKAGE_FILES.every((item) => fileAssetKeys.has(item.fileAssetKey))).toBe(true)
  })

  it('keeps file versions unique and has at most one current version for each asset', () => {
    const versionKeys = BUSINESS_DEMO_FILE_VERSIONS.map(
      (item) => `${item.fileAssetKey}:${item.versionNumber}`,
    )
    const currentVersionCounts = new Map<string, number>()

    for (const version of BUSINESS_DEMO_FILE_VERSIONS) {
      if (!version.isCurrent) continue
      currentVersionCounts.set(version.fileAssetKey, (currentVersionCounts.get(version.fileAssetKey) ?? 0) + 1)
    }

    expectUnique(versionKeys)
    expect(BUSINESS_DEMO_FILE_ASSETS.every((item) => (currentVersionCounts.get(item.key) ?? 0) === 1)).toBe(true)
  })

  it('stores only metadata and no sensitive object storage secrets', () => {
    const serialized = JSON.stringify({
      fileAssets: BUSINESS_DEMO_FILE_ASSETS,
      fileVersions: BUSINESS_DEMO_FILE_VERSIONS.map((version) => ({
        ...version,
        size: version.size.toString(),
      })),
    })

    expect(serialized).not.toMatch(/AccessKey|SecretKey|AKIA|BEGIN PRIVATE KEY|localhost\/Users/i)
    expect(BUSINESS_DEMO_FILE_ASSETS.every((item) => item.storageType === 'DEMO_METADATA')).toBe(true)
    expect(BUSINESS_DEMO_FILE_ASSETS.every((item) => item.storageKey.startsWith('demo/business/'))).toBe(true)
  })

  it('keeps authorization seed userType valid and unchanged', () => {
    expect(DEVELOPMENT_USER_SEEDS).toHaveLength(6)
    expect(DEVELOPMENT_USER_SEEDS.every((user) => user.userType === 'INTERNAL')).toBe(true)
    expect(DEVELOPMENT_USER_SEEDS.map((user) => user.userType)).not.toContain('DEVELOPMENT')
    expect(ROLE_SEED_DEFINITIONS.length).toBeGreaterThanOrEqual(3)
  })
})
