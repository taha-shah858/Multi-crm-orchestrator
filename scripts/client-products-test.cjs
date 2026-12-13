// Database integration coverage for client products, per-agent/product commission rates,
// multi-product deal closure, snapshot immutability, cross-client isolation, CSV & ClickUp output.
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const assert = require("node:assert/strict");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
require("dotenv").config({ path: path.join(root, ".env.local"), quiet: true });
require("dotenv").config({ path: path.join(root, ".env"), quiet: true });
process.env.NODE_ENV = "test";
console.info = () => {};

const resolve = Module._resolveFilename;
const load = Module._load;
Module._resolveFilename = function (request, parent, isMain, options) {
  return resolve.call(this, request.startsWith("@/") ? path.join(root, "src", request.slice(2)) : request, parent, isMain, options);
};
Module._load = function (request, parent, isMain) {
  if (request === "server-only") return {};
  return load.call(this, request, parent, isMain);
};
require.extensions[".ts"] = (mod, filename) =>
  mod._compile(
    ts.transpileModule(fs.readFileSync(filename, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    }).outputText,
    filename,
  );

const { prisma } = require("../src/lib/db/prisma.ts");
const {
  createClientProduct,
  updateClientProduct,
  upsertAgentProductCommissionRate,
  listActiveClientProducts,
} = require("../src/lib/products/product-service.ts");
const { updateAssignmentCommissionRate } = require("../src/lib/admin/admin-service.ts");
const { createAgencyDeal } = require("../src/lib/sync/sales-crm-service.ts");
const { getCommissionReport, commissionReportCsv } = require("../src/lib/operations/commission-report-service.ts");
const { buildClickUpTaskDescription } = require("../src/lib/integrations/clickup/tasks.ts");

const marker = `products-test-${Date.now()}`;
const ids = {
  org: `${marker}-org`,
  admin: `${marker}-admin`,
  agent: `${marker}-agent`,
  clientA: `${marker}-clientA`,
  clientB: `${marker}-clientB`,
};
const admin = { id: ids.admin, organizationId: ids.org, name: "Product Admin", email: `${marker}-admin@example.test`, role: "ADMIN" };
const agent = { id: ids.agent, organizationId: ids.org, name: "Product Agent", email: `${marker}-agent@example.test`, role: "AGENT" };

let checks = 0;
function passed(name) {
  checks++;
  console.log(`PASS ${name}`);
}

async function main() {
  await prisma.organization.create({ data: { id: ids.org, name: marker } });
  await prisma.user.createMany({
    data: [
      { id: ids.admin, organizationId: ids.org, name: admin.name, email: admin.email, role: "ADMIN", status: "ACTIVE" },
      { id: ids.agent, organizationId: ids.org, name: agent.name, email: agent.email, role: "AGENT", status: "ACTIVE", defaultCommissionRate: 10 },
    ],
  });
  await prisma.clientAccount.createMany({
    data: [
      { id: ids.clientA, organizationId: ids.org, name: "Client A", brandName: "Client A", status: "ACTIVE" },
      { id: ids.clientB, organizationId: ids.org, name: "Client B", brandName: "Client B", status: "ACTIVE" },
    ],
  });
  await prisma.clientAssignment.createMany({
    data: [
      { clientAccountId: ids.clientA, userId: ids.agent },
      { clientAccountId: ids.clientB, userId: ids.agent },
    ],
  });

  // 1. Admin creates products for Client A
  const p1 = await createClientProduct(admin, {
    clientAccountId: ids.clientA,
    name: "Enterprise Retainer",
    sku: "ENT-01",
    unitPrice: 1000,
    currency: "USD",
    defaultCommissionRate: 15,
  });
  const p2 = await createClientProduct(admin, {
    clientAccountId: ids.clientA,
    name: "Onboarding Package",
    sku: "ONB-01",
    unitPrice: 500,
    currency: "USD",
  });
  assert.equal(p1.unitPriceCents, 100000);
  assert.equal(p1.defaultCommissionRate, 15);
  assert.equal(p2.defaultCommissionRate, null);
  passed("Admin creates client-scoped products with pricing and optional default commission");

  // 2. Admin sets client assignment fallback (12%) and per-product override (22% on p1)
  await updateAssignmentCommissionRate(admin, { userId: ids.agent, clientAccountId: ids.clientA, commissionRate: 12 });
  await upsertAgentProductCommissionRate(admin, { userId: ids.agent, productId: p1.id, commissionRate: 22 });

  const agentProducts = await listActiveClientProducts({ user: agent, activeClientAccountId: ids.clientA });
  const ap1 = agentProducts.find((p) => p.id === p1.id);
  const ap2 = agentProducts.find((p) => p.id === p2.id);
  assert.equal(ap1.effectiveCommissionRate, 22);
  assert.equal(ap2.effectiveCommissionRate, 12);
  passed("Rate hierarchy resolves Agent+Client+Product (22%) over Product default (15%) and Client assignment (12%)");

  // 3. Cross-client isolation: Client A product rejected on Client B deal
  await assert.rejects(
    () =>
      createAgencyDeal(
        { user: agent, activeClientAccountId: ids.clientB },
        { title: "Cross-client attempt", amount: 1000, products: [{ productId: p1.id, quantity: 1 }] },
        `${marker}-cross`,
      ),
    (err) => err.status === 404,
  );
  passed("Cross-client product attachment is blocked");

  // 4. Multi-product closed deal computes exact per-line commissions & blended rate
  const closed = await createAgencyDeal(
    { user: agent, activeClientAccountId: ids.clientA },
    {
      title: "Multi-Product Closed Deal",
      status: "CLOSED_WON",
      products: [
        { productId: p1.id, quantity: 2 }, // $2,000 @ 22% = $440
        { productId: p2.id, quantity: 1 }, // $500   @ 12% = $60
      ],
    },
    `${marker}-close`,
  );
  assert.equal(closed.deal.valueCents, 250000);
  assert.equal(closed.deal.commissionRate, 20);
  assert.equal(closed.deal.expectedRevenueCents, 50000);
  assert.equal(closed.deal.dealProducts.length, 2);

  const commissionRecord = await prisma.commissionRecord.findUnique({ where: { dealId: closed.deal.id } });
  assert.equal(commissionRecord.expectedCents, 50000);
  passed("Multi-product Closed Won deal sums line totals ($2,500) and per-product commissions ($440 + $60 = $500)");

  // 5. Historical snapshot immutability when admin changes price & rate later
  await updateClientProduct(admin, p1.id, { unitPrice: 9999, defaultCommissionRate: 5 });
  await upsertAgentProductCommissionRate(admin, { userId: ids.agent, productId: p1.id, commissionRate: 5 });
  const persistedDeal = await prisma.deal.findUnique({ where: { id: closed.deal.id }, include: { dealProducts: true } });
  const persistedComm = await prisma.commissionRecord.findUnique({ where: { dealId: closed.deal.id } });
  assert.equal(persistedDeal.valueCents, 250000);
  assert.equal(persistedComm.expectedCents, 50000);
  assert.equal(persistedDeal.dealProducts.find((d) => d.productId === p1.id).commissionRateSnapshot, 22);
  passed("Admin price/rate changes do not retroactively alter closed deal snapshots or commissions");

  // 6. Commission CSV & ClickUp Markdown include product breakdowns
  const report = await getCommissionReport(admin, ids.clientA);
  const csv = commissionReportCsv(report);
  assert.ok(csv.includes("Products"));
  assert.ok(csv.includes("2x Enterprise Retainer; Onboarding Package"));

  const clickUpMd = buildClickUpTaskDescription({
    dealId: closed.deal.id,
    dealTitle: closed.deal.title,
    dealValueCents: closed.deal.valueCents,
    currency: "USD",
    commissionRate: 20,
    expectedRevenueCents: 50000,
    closedAt: new Date(),
    customerName: "Acme Corp",
    clientAccountName: "Client A",
    clientAccountId: ids.clientA,
    agentName: agent.name,
    handoffStatus: "SYNCED",
    clientCrmProvider: "ZOHO",
    products: closed.deal.dealProducts.map((d) => ({
      name: d.productNameSnapshot,
      sku: d.skuSnapshot,
      quantity: d.quantity,
      unitPriceCents: d.unitPriceCents,
      lineTotalCents: d.lineTotalCents,
      commissionRate: d.commissionRateSnapshot,
      expectedCommissionCents: d.expectedCommissionCents,
    })),
  });
  assert.ok(clickUpMd.includes("### Products & Commission Breakdown"));
  assert.ok(clickUpMd.includes("Enterprise Retainer"));
  assert.ok(clickUpMd.includes("22%"));
  passed("Commission CSV export and ClickUp task description include product & commission breakdown");

  console.log(`${checks} product integration checks passed.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.organization.deleteMany({ where: { id: ids.org } });
    await prisma.$disconnect();
  });
