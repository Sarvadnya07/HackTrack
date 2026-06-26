import PortalLayout from "@/components/PortalLayout";

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <PortalLayout>
      {children}
    </PortalLayout>
  );
}
