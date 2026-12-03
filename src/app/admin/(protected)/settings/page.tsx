import { getAdminContext } from "@/lib/auth/restaurant-context";
import { SettingsForm } from "@/components/admin/settings-form";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const ctx = await getAdminContext(["owner", "manager"]);

  return (
    <SettingsForm restaurant={ctx.restaurant} settings={ctx.settings} />
  );
}
