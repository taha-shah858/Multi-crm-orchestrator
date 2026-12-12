import ClientLayoutWrapper from "@/components/ClientLayoutWrapper";
import { ClientAccountProvider } from "@/context/ClientAccountContext";
import { getAgentWorkspaceBootstrap } from "@/lib/auth/server-workspace";

export default async function AgentLayout({ children }: { children: React.ReactNode }) {
  const initialSession = await getAgentWorkspaceBootstrap();
  return (
    <ClientAccountProvider initialSession={initialSession}>
      <ClientLayoutWrapper>{children}</ClientLayoutWrapper>
    </ClientAccountProvider>
  );
}
