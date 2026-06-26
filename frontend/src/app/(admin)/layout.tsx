import { AdminShell } from "@/components/admin/layout/AdminShell";

export const metadata = {
  title: "Ops Console | HackTrack",
  description: "Enterprise Operations Infrastructure",
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AdminShell>{children}</AdminShell>;
}
