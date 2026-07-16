import { Prisma, PrismaClient } from '@prisma/client'
import { PERMISSION_DEFINITIONS } from '../src/modules/authorization/permission-catalog'
import { DEVELOPMENT_USER_SEEDS, ROLE_SEED_DEFINITIONS } from '../src/modules/authorization/role-permission-matrix'

const SYSTEM_ACTOR = 'system-seed'

interface SeedSummary {
  permissions: number
  roles: number
  rolePermissionsCreated: number
  rolePermissionsRestored: number
  users: number
  userRolesCreated: number
  userRolesRestored: number
}

export async function seedAuthorizationData(client: PrismaClient): Promise<SeedSummary> {
  const summary: SeedSummary = {
    permissions: 0,
    roles: 0,
    rolePermissionsCreated: 0,
    rolePermissionsRestored: 0,
    users: 0,
    userRolesCreated: 0,
    userRolesRestored: 0,
  }

  await client.$transaction(async (transactionClient) => {
    for (const definition of PERMISSION_DEFINITIONS) {
      await transactionClient.permission.upsert({
        where: {
          code: definition.code,
        },
        update: {
          name: definition.name,
          description: definition.description,
          module: definition.module,
          action: definition.action,
          scope: 'GLOBAL',
          permissionType: 'API',
          isSystem: true,
          isEnabled: true,
          sortOrder: definition.sortOrder,
          deletedAt: null,
        },
        create: {
          code: definition.code,
          name: definition.name,
          description: definition.description,
          module: definition.module,
          action: definition.action,
          scope: 'GLOBAL',
          permissionType: 'API',
          isSystem: true,
          isEnabled: true,
          sortOrder: definition.sortOrder,
        },
      })
      summary.permissions += 1
    }

    for (const role of ROLE_SEED_DEFINITIONS) {
      await transactionClient.role.upsert({
        where: {
          code: role.code,
        },
        update: {
          name: role.name,
          description: role.description,
          roleType: role.roleType,
          isSystem: role.isSystem,
          isEnabled: true,
          sortOrder: role.sortOrder,
          deletedAt: null,
        },
        create: {
          code: role.code,
          name: role.name,
          description: role.description,
          roleType: role.roleType,
          isSystem: role.isSystem,
          isEnabled: true,
          sortOrder: role.sortOrder,
        },
      })
      summary.roles += 1
    }

    const permissions = await transactionClient.permission.findMany({
      where: {
        code: {
          in: PERMISSION_DEFINITIONS.map((definition) => definition.code),
        },
      },
      select: {
        id: true,
        code: true,
      },
    })
    const permissionByCode = new Map(permissions.map((permission) => [permission.code, permission]))

    const roles = await transactionClient.role.findMany({
      where: {
        code: {
          in: ROLE_SEED_DEFINITIONS.map((role) => role.code),
        },
      },
      select: {
        id: true,
        code: true,
      },
    })
    const roleByCode = new Map(roles.map((role) => [role.code, role]))

    for (const role of ROLE_SEED_DEFINITIONS) {
      const roleRecord = roleByCode.get(role.code)

      if (!roleRecord) {
        throw new Error(`Missing seeded role: ${role.code}`)
      }

      for (const permissionCode of role.permissionCodes) {
        const permission = permissionByCode.get(permissionCode)

        if (!permission) {
          throw new Error(`Missing seeded permission: ${permissionCode}`)
        }

        const result = await upsertRolePermission(transactionClient, {
          roleId: roleRecord.id,
          permissionId: permission.id,
          note: `Seeded permission ${permissionCode} for ${role.code}`,
        })

        if (result === 'created') {
          summary.rolePermissionsCreated += 1
        }
        if (result === 'restored') {
          summary.rolePermissionsRestored += 1
        }
      }
    }

    for (const user of DEVELOPMENT_USER_SEEDS) {
      await transactionClient.user.upsert({
        where: {
          username: user.username,
        },
        update: {
          displayName: user.displayName,
          userType: 'DEVELOPMENT',
          status: user.status,
          isSystem: true,
          deletedAt: null,
        },
        create: {
          username: user.username,
          displayName: user.displayName,
          userType: 'DEVELOPMENT',
          status: user.status,
          isSystem: true,
        },
      })
      summary.users += 1
    }

    const users = await transactionClient.user.findMany({
      where: {
        username: {
          in: DEVELOPMENT_USER_SEEDS.map((user) => user.username),
        },
      },
      select: {
        id: true,
        username: true,
      },
    })
    const userByUsername = new Map(users.map((user) => [user.username, user]))

    for (const user of DEVELOPMENT_USER_SEEDS) {
      const userRecord = userByUsername.get(user.username)

      if (!userRecord) {
        throw new Error(`Missing seeded user: ${user.username}`)
      }

      for (const roleCode of user.roleCodes) {
        const role = roleByCode.get(roleCode)

        if (!role) {
          throw new Error(`Missing seeded role for user ${user.username}: ${roleCode}`)
        }

        const result = await upsertUserRole(transactionClient, {
          userId: userRecord.id,
          roleId: role.id,
          note: `Seeded role ${roleCode} for ${user.username}`,
        })

        if (result === 'created') {
          summary.userRolesCreated += 1
        }
        if (result === 'restored') {
          summary.userRolesRestored += 1
        }
      }
    }
  })

  return summary
}

async function upsertRolePermission(
  client: Prisma.TransactionClient,
  params: {
    roleId: string
    permissionId: string
    note: string
  },
): Promise<'existing' | 'created' | 'restored'> {
  const existing = await client.rolePermission.findFirst({
    where: {
      roleId: params.roleId,
      permissionId: params.permissionId,
    },
    orderBy: {
      updatedAt: 'desc',
    },
  })

  if (existing?.deletedAt === null) {
    return 'existing'
  }

  if (existing?.deletedAt) {
    await client.rolePermission.update({
      where: {
        id: existing.id,
      },
      data: {
        grantedBy: SYSTEM_ACTOR,
        note: params.note,
        deletedAt: null,
        version: {
          increment: 1,
        },
      },
    })

    return 'restored'
  }

  await client.rolePermission.create({
    data: {
      roleId: params.roleId,
      permissionId: params.permissionId,
      grantedBy: SYSTEM_ACTOR,
      note: params.note,
    },
  })

  return 'created'
}

async function upsertUserRole(
  client: Prisma.TransactionClient,
  params: {
    userId: string
    roleId: string
    note: string
  },
): Promise<'existing' | 'created' | 'restored'> {
  const existing = await client.userRole.findFirst({
    where: {
      userId: params.userId,
      roleId: params.roleId,
    },
    orderBy: {
      updatedAt: 'desc',
    },
  })

  if (existing?.deletedAt === null) {
    return 'existing'
  }

  if (existing?.deletedAt) {
    await client.userRole.update({
      where: {
        id: existing.id,
      },
      data: {
        assignedBy: SYSTEM_ACTOR,
        note: params.note,
        expiresAt: null,
        deletedAt: null,
        version: {
          increment: 1,
        },
      },
    })

    return 'restored'
  }

  await client.userRole.create({
    data: {
      userId: params.userId,
      roleId: params.roleId,
      assignedBy: SYSTEM_ACTOR,
      note: params.note,
    },
  })

  return 'created'
}

async function main(): Promise<void> {
  const prisma = new PrismaClient()

  try {
    const summary = await seedAuthorizationData(prisma)
    console.log(
      JSON.stringify({
        message: 'Authorization seed completed',
        ...summary,
      }),
    )
  } finally {
    await prisma.$disconnect()
  }
}

if (require.main === module) {
  void main().catch((error: unknown) => {
    console.error(error)
    process.exitCode = 1
  })
}
