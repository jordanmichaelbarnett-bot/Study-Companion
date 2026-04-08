import { Sidebar } from "@/components/layout/sidebar";
import { AuthProvider } from "@/components/auth/auth-provider";

/**
 * Authenticated app layout — includes sidebar navigation.
 */
export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthProvider>
      <Sidebar />
      <main className="flex flex-1 flex-col overflow-hidden">{children}</main>
    </AuthProvider>
  );
}
