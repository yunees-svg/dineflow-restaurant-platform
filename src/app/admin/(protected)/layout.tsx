import { getAdminContext } from "@/lib/auth/restaurant-context";
import { AdminShell } from "@/components/admin/admin-shell";

export const dynamic = "force-dynamic";

export default async function ProtectedAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await getAdminContext();

  return (
    <AdminShell
      restaurant={ctx.restaurant}
      role={ctx.member.role}
      userEmail={ctx.userEmail}
    >
      {children}
    </AdminShell>
  );
}
