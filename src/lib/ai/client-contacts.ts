import "server-only";
import { prisma } from "@/lib/db/prisma";
import { AppError } from "@/lib/errors/app-error";
import type { RequestContext } from "@/lib/models/canonical";
import { doesContactMatchClient } from "@/lib/client-crm/client-lead-matching";
import { prepareActiveClientSync } from "@/lib/sync/contact-sync-service";

/**
 * Use the same read-only company/brand projection as Client CRM, without
 * loading deals, owners, or interaction histories that AI selectors do not use.
 */
export async function listAiClientContacts(context: RequestContext) {
  await prepareActiveClientSync(context);
  const [client, contacts] = await Promise.all([
    prisma.clientAccount.findFirst({
      where: { id: context.activeClientAccountId, organizationId: context.user.organizationId },
      select: { id: true, name: true, brandName: true },
    }),
    prisma.contact.findMany({
      where: {
        organizationId: context.user.organizationId,
        externalRecords: {
          some: {
            objectType: "CONTACT",
            connection: {
              organizationId: context.user.organizationId,
              ownershipType: "COMPANY",
              provider: "HUBSPOT",
            },
          },
        },
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        company: true,
        crmCompany: { select: { name: true, domain: true, website: true } },
      },
      orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
    }),
  ]);
  if (!client) {
    throw new AppError("CLIENT_ACCESS_DENIED", 403, "Client not found.", "Select an assigned client account.");
  }
  return contacts
    .filter((contact) =>
      doesContactMatchClient(
        { clientAccountId: "", company: contact.company, crmCompany: contact.crmCompany },
        client,
      ).matches,
    )
    .map(({ id, firstName, lastName, email, company }) => ({
      id,
      firstName,
      lastName,
      email,
      company,
    }));
}

export async function requireAiClientContact(context: RequestContext, id: string) {
  const contact = (await listAiClientContacts(context)).find((row) => row.id === id);
  if (!contact) throw new AppError("CONTACT_NOT_FOUND", 404, "Contact does not belong to the selected client's directory.", "Choose a contact associated with the selected client's company or brand.");
  return contact;
}
