import type { ReactNode } from "react";

import { AppSidebar } from "./app-sidebar";
import { ForceAdminDarkTheme } from "./force-admin-dark-theme";

import { requireAdmin } from "@/lib/auth-session";

type PageShellProps = {
  children: ReactNode;
};

export async function PageShell({
  children,
}: PageShellProps) {
  await requireAdmin();

  return (
    <main className="app-shell page-shell" data-theme="dark" data-admin-shell="true">
      <ForceAdminDarkTheme />
      <AppSidebar />

      <section className="main-content">
        {children}
      </section>
    </main>
  );
}
