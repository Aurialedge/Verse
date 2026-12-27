import { PrismaClient } from "@prisma/client";
import {
  ALL_PERMISSIONS,
  DEFAULT_ROLE_PERMISSIONS,
  type RoleKey,
} from "@verse/shared-types";

const prisma = new PrismaClient();

const SYSTEM_ROLES: Array<{ key: RoleKey; label: string; description: string }> = [
  { key: "OWNER", label: "Owner", description: "Complete project control, creation mode policy, and ownership." },
  { key: "ADMIN", label: "Admin", description: "Team management, invitations, and project configuration." },
  { key: "WRITER", label: "Writer", description: "Worlds, arcs, chapters, scenes, dialogue, and story AI where enabled." },
  { key: "ILLUSTRATOR", label: "Illustrator", description: "Character visuals, assets, manga composition, and visual AI where enabled." },
  { key: "EDITOR", label: "Editor", description: "Reviews, comments, approvals, continuity checks, and exports." },
  { key: "VIEWER", label: "Viewer", description: "Read-only access to the project workspace." },
];

async function main() {
  console.log("Seeding VERSE system roles and permissions...");

  const permissionMap = new Map<string, string>();
  for (const perm of ALL_PERMISSIONS) {
    const row = await prisma.permission.upsert({
      where: { key: perm.key },
      update: { category: perm.category },
      create: { key: perm.key, category: perm.category },
    });
    permissionMap.set(row.key, row.id);
  }

  for (const roleDef of SYSTEM_ROLES) {
    const role = await prisma.role.upsert({
      where: { key: roleDef.key },
      update: { label: roleDef.label, description: roleDef.description },
      create: {
        key: roleDef.key,
        label: roleDef.label,
        description: roleDef.description,
        isSystem: true,
      },
    });

    const allowedKeys = DEFAULT_ROLE_PERMISSIONS[roleDef.key];
    for (const permKey of allowedKeys) {
      const permId = permissionMap.get(permKey);
      if (!permId) continue;
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: permId } },
        update: {},
        create: { roleId: role.id, permissionId: permId },
      });
    }
  }

  console.log(
    `Seeded ${SYSTEM_ROLES.length} roles and ${ALL_PERMISSIONS.length} permissions cleanly.`
  );
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
