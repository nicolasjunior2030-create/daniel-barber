import type { Metadata } from "next";
import { getStaff } from "@/lib/auth";
import { AdminShell } from "@/components/admin/AdminShell";
import { NoAccess } from "@/components/admin/NoAccess";
import { getSettings } from "@/lib/booking";

export const metadata: Metadata = { title: "Painel", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const staff = await getStaff();
  if (!staff) return <NoAccess />;
  const settings = await getSettings();
  return (
    <AdminShell
      me={{ name: staff.name, role: staff.role, email: staff.user.email ?? "", professionalId: staff.professionalId }}
      timezone={settings.timezone}
    >
      {children}
    </AdminShell>
  );
}
