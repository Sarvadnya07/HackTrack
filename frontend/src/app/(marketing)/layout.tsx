import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import WorkOSAuthFeatureProvider from "@/components/auth/WorkOSAuthFeatureProvider";
import { getWorkosAuthStatus } from "@/lib/auth/workos-config";

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const workosAuthStatus = getWorkosAuthStatus();

  return (
    <WorkOSAuthFeatureProvider status={workosAuthStatus}>
      <Navbar />
      <main className="flex-1 w-full relative">
        {children}
      </main>
      <Footer />
    </WorkOSAuthFeatureProvider>
  );
}
