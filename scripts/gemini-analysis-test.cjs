const fs = require("node:fs"), path = require("node:path"), Module = require("node:module"), assert = require("node:assert/strict"), ts = require("typescript");
const root = path.resolve(__dirname, "..");
require("dotenv").config({ path: path.join(root, ".env.local"), quiet: true });
const resolve = Module._resolveFilename, load = Module._load;
let calls = 0, responseText = "", fail = false, lastPrompt = "", temporaryFailures = 0;
const valid = { summary: "Qualified prospect", budget: "$5,000", timeline: "next month", requirements: "CRM integration", intent: "proposal", objections: "None", leadScore: 82, temperature: "Hot", dealProbability: 74 };
const sdk = { GoogleGenAI: class { constructor(options) { assert.equal(options.apiKey, "fake-gemini-test-key"); assert.equal(options.httpOptions.timeout, 15000); assert.equal(options.httpOptions.retryOptions.attempts, 1); this.models = { generateContent: async options => { calls++; lastPrompt = options.contents; assert.equal(options.config.responseMimeType, "application/json"); assert.ok(options.config.responseJsonSchema); assert.ok(options.contents.includes("Transcript:")); if (temporaryFailures > 0) { temporaryFailures--; throw Object.assign(new Error("Temporary capacity"), {status:503}); } if (fail) throw Error("Provider unavailable"); return { text: responseText }; } }; } } };
Module._resolveFilename = function(name, parent, main, options) { return resolve.call(this, name.startsWith("@/") ? path.join(root, "src", name.slice(2)) : name, parent, main, options); };
Module._load = function(name, parent, main) { return name === "server-only" ? {} : name === "@google/genai" ? sdk : name === "@/lib/sync/contact-sync-service" ? { prepareActiveClientSync: async () => {}, getUnifiedLeads: async () => [] } : load.call(this, name, parent, main); };
require.extensions[".ts"] = (mod, filename) => mod._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText, filename);
const { prisma } = require("../src/lib/db/prisma.ts"), { createLeadAnalysis, updateLeadAnalysis, leadAnalysisFailure, withGeminiCapacityRetry } = require("../src/lib/ai/lead-analysis-service.ts");
global.fetch = async () => { throw Error("Live network is forbidden in this test."); };
console.info = () => {};
const marker = `gemini-${Date.now()}`;
delete process.env.FALLBACK_LLM_URL;
delete process.env.FALLBACK_LLM_API_KEY;
delete process.env.FALLBACK_LLM_MODEL;
async function main() {
  assert.match(leadAnalysisFailure(Object.assign(new Error("private-provider-body"), { status: 429 })).safeMessage, /quota limit/);
  assert.match(leadAnalysisFailure(Object.assign(new Error("private-provider-body"), { name: "TimeoutError" })).safeMessage, /too long/);
  assert.match(leadAnalysisFailure({ status: 403 }).safeMessage, /API key/);
  assert.match(leadAnalysisFailure({ status: 404 }).safeMessage, /model is unavailable/);
  assert.doesNotMatch(leadAnalysisFailure(new Error("private-provider-body")).safeMessage, /private-provider-body/);
  let nonRetryableCalls = 0;
  await assert.rejects(withGeminiCapacityRetry(async () => { nonRetryableCalls++; throw { status: 429 }; }));
  assert.equal(nonRetryableCalls, 1);
  let exhaustedCalls = 0;
  await assert.rejects(withGeminiCapacityRetry(async () => { exhaustedCalls++; throw { status: 503 }; }));
  assert.equal(exhaustedCalls, 2);
  let sharedSignal, recoveredCalls = 0;
  assert.equal(await withGeminiCapacityRetry(async signal => {
    recoveredCalls++;
    if (!sharedSignal) { sharedSignal = signal; throw { status: 503 }; }
    assert.equal(signal, sharedSignal);
    return "recovered";
  }), "recovered");
  assert.equal(recoveredCalls, 2);
  const realNow = Date.now;
  let timeReads = 0, lateCalls = 0;
  try {
    Date.now = () => timeReads++ === 0 ? 0 : 12000;
    await assert.rejects(withGeminiCapacityRetry(async () => { lateCalls++; throw { status: 503 }; }));
    assert.equal(lateCalls, 1);
  } finally { Date.now = realNow; }
  // A stalled SDK that ignores AbortSignal must not hold the request open.
  const realSetTimeout = global.setTimeout;
  let stalledSignal;
  try {
    global.setTimeout = (callback, delay, ...args) => realSetTimeout(callback, delay === 15000 ? 1 : delay, ...args);
    await assert.rejects(withGeminiCapacityRetry(signal => { stalledSignal = signal; return new Promise(() => {}); }), /timed out/);
    assert.equal(stalledSignal.aborted, true);
  } finally { global.setTimeout = realSetTimeout; }
  try {
    const org = await prisma.organization.create({ data: { id: marker, name: marker } });
    const client = await prisma.clientAccount.create({ data: { organizationId: org.id, name: marker, brandName: marker } });
    const user = await prisma.user.create({ data: { organizationId: org.id, name: "AI test agent", email: `${marker}@example.test`, role: "AGENT", status: "ACTIVE" } });
    const context = { user, activeClientAccountId: client.id }, input = { transcript: "Ready for a proposal. Our budget is $5,000 for next month." };
    delete process.env.GEMINI_API_KEY;
    await assert.rejects(createLeadAnalysis(context, input, marker), /Gemini key missing/);
    const baseline = await createLeadAnalysis(context, { ...input, engine: "RULES_ENGINE" }, marker);
    assert.equal(baseline.provider, "RULES_ENGINE"); assert.equal(calls, 0);
    process.env.GEMINI_API_KEY = "fake-gemini-test-key"; responseText = JSON.stringify(valid);
    temporaryFailures = 1;
    const beforeRetry = calls;
    const ai = await createLeadAnalysis(context, input, marker);
    assert.equal(calls - beforeRetry, 2);
    assert.equal(await prisma.leadAnalysis.count({ where: { organizationId: org.id, provider: "GEMINI" } }), 1);
    assert.equal(ai.provider, "GEMINI"); assert.equal(ai.leadScore, 82); assert.equal(ai.summary, valid.summary);
    await createLeadAnalysis(context, { transcript: "Opening discussion. ".repeat(900) + "END_OF_CALL_BUDGET_WITHDRAWN" }, marker);
    assert.ok(lastPrompt.includes("END_OF_CALL_BUDGET_WITHDRAWN"));
    const beforeOversized = calls;
    await assert.rejects(createLeadAnalysis(context, { transcript: "x".repeat(100001) }, marker));
    assert.equal(calls, beforeOversized);
    const corrected = await updateLeadAnalysis(context, ai.id, { summary: "Agent correction", leadScore: 61 }, marker);
    assert.equal(corrected.provider, "GEMINI"); assert.equal(corrected.isManualOverride, true);
    fail = true;
    const beforeFailure = await prisma.leadAnalysis.count({where:{organizationId:org.id}});
    await assert.rejects(createLeadAnalysis(context, input, marker), /Gemini analysis failed/);
    assert.equal(await prisma.leadAnalysis.count({where:{organizationId:org.id}}), beforeFailure);
    fail = false;
    for (const invalid of ["not JSON", "null", "[]", "{}", JSON.stringify({summary:"Missing qualification fields"}), JSON.stringify({...valid, dealProbability: 150})] ) {
      responseText = invalid;
      await assert.rejects(createLeadAnalysis(context, input, marker), /Gemini analysis failed/);
    }
    const before = calls;
    await assert.rejects(createLeadAnalysis(context, { ...input, contactId: "foreign-contact" }, marker));
    await assert.rejects(createLeadAnalysis(context, { ...input, interactionId: "foreign-interaction" }, marker));
    assert.equal(calls, before);
    assert.ok(await prisma.auditLog.findFirst({ where: { organizationId: org.id, entityId: ai.id, action: "LEAD_ANALYSIS_CREATED" } }));
    const customClient = await prisma.clientAccount.create({
      data: {
        organizationId: org.id,
        name: `${marker}-custom`,
        brandName: `${marker}-custom`,
        leadScoringConfig: {
          hotMinScore: 90,
          warmMinScore: 70,
          rubricPrompt: "CUSTOM_RUBRIC_EXACT_MATCH",
          intentKeywords: ["vip-signal"],
          objectionKeywords: ["no-budget"],
        },
      },
    });
    const customCtx = { user, activeClientAccountId: customClient.id };
    responseText = JSON.stringify(valid); // leadScore: 82 -> Warm under hotMinScore: 90, warmMinScore: 70
    const customAi = await createLeadAnalysis(customCtx, input, marker);
    assert.ok(lastPrompt.includes("CUSTOM_RUBRIC_EXACT_MATCH"));
    assert.ok(lastPrompt.includes("90"));
    assert.equal(customAi.temperature, "Warm");
    const customRules = await createLeadAnalysis(customCtx, { transcript: "We have vip-signal today.", engine: "RULES_ENGINE" }, marker);
    assert.equal(customRules.intent, "vip-signal");
    assert.equal(customRules.temperature, "Cold");
    // Direct Our LLM mode (skips Gemini) + AUTO 3-tier priority (Gemini -> Our LLM -> Rules)
    const origFetch = global.fetch;
    try {
      process.env.FALLBACK_LLM_URL = "https://colab-demo.trycloudflare.com/v1";
      process.env.FALLBACK_LLM_API_KEY = "test-secret";
      process.env.FALLBACK_LLM_MODEL = "multicrm-script-writer";
      let llmCalls = 0, llmOffline = false;
      global.fetch = async () => {
        llmCalls++;
        if (llmOffline) throw new Error("Offline");
        return { ok: true, status: 200, json: async () => ({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify(valid) } }] }) };
      };
      const geminiBefore = calls;
      const directLlm = await createLeadAnalysis(context, { ...input, engine: "FALLBACK_LLM" }, marker);
      assert.equal(calls, geminiBefore);
      assert.equal(llmCalls, 1);
      assert.equal(directLlm.provider, "FALLBACK_LLM");
      fail = true;
      const autoTier2 = await createLeadAnalysis(context, { ...input, engine: "AUTO" }, marker);
      assert.equal(autoTier2.provider, "FALLBACK_LLM");
      llmOffline = true;
      const autoTier3 = await createLeadAnalysis(context, { ...input, engine: "AUTO" }, marker);
      assert.equal(autoTier3.provider, "RULES_ENGINE");
      fail = false;
    } finally {
      global.fetch = origFetch;
      delete process.env.FALLBACK_LLM_URL;
      delete process.env.FALLBACK_LLM_API_KEY;
      delete process.env.FALLBACK_LLM_MODEL;
    }
    console.log("PASS Gemini persistence/provenance, manual correction, explicit basic mode, missing-key error, provider failure without saved fallback, invalid output and contact/interaction isolation.");
  } finally { await prisma.organization.deleteMany({ where: { id: marker } }); await prisma.$disconnect(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
