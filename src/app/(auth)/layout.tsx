import { redirect } from "next/navigation";
import { workspaceHomeForRole } from "@/lib/auth/roles";
import { getPageUser } from "@/lib/auth/server-workspace";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const user = await getPageUser();
  if (user) redirect(workspaceHomeForRole(user.role));

  return (
    <main className="relative z-10 flex min-h-screen w-full flex-col items-center justify-center bg-[#F7F8F9]">
      {children}
    </main>
  );
}
