const GENERIC_CALL_PATTERNS = [
  /^laptop call\b/i,
  /^browser call\b/i,
  /^outbound (?:twilio |browser )?call\b/i,
  /^inbound (?:twilio |browser )?call\b/i,
  /^twilio (?:voice )?call\b/i,
  /^call (?:prepared|dialing|ringing|in[- ]progress|completed|ended|canceled|cancelled|failed|busy|no[- ]answer|logged in hubspot)\b/i,
  /^(?:queued|ringing|in-progress|completed|busy|failed|no-answer|canceled)\b/i,
];

function hashIndex(seed: string, length: number): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash) % length;
}

export function isGenericCallBody(body: string | null | undefined): boolean {
  const trimmed = (body ?? "").trim();
  if (!trimmed) return true;
  if (/\b(?:Agent|Prospect|Caller|Rep)\s*:/i.test(trimmed)) return false;
  if (GENERIC_CALL_PATTERNS.some((pattern) => pattern.test(trimmed))) return true;
  return trimmed.length < 36;
}

interface CallTranscriptContext {
  id: string;
  type: string;
  body: string | null | undefined;
  subject?: string | null;
  contact?: {
    firstName?: string | null;
    lastName?: string | null;
    company?: string | null;
  } | null;
}

function buildTranscriptTemplates(prospectName: string, companyName: string): string[] {
  const first = prospectName.split(/\s+/)[0] || "there";
  return [
    [
      `Agent: Hi ${first}, thanks for taking a few minutes today. I wanted to follow up on how ${companyName} is currently managing outbound follow-ups and pipeline reporting.`,
      `Prospect (${prospectName}): Hi! Right now our reps are jumping between spreadsheets, email, and our CRM, so follow-ups slip through the cracks every week.`,
      `Agent: That makes sense. If we consolidated lead tracking, call logging, and automated follow-up workflows for ${companyName}, what would be your top priority for the first 60 days?`,
      `Prospect (${prospectName}): Visibility for our managers and faster response times on inbound leads. We also need role-based permissions and clean onboarding for around 25 users.`,
      `Agent: Got it. Have you set an indicative budget range or target timeline for rolling this out?`,
      `Prospect (${prospectName}): We have roughly $4,500 to $6,000 per month earmarked for Q1, provided the migration from our current lists doesn't disrupt active deals.`,
      `Agent: We can map out a zero-downtime migration plan and share a tailored scope with clear onboarding milestones. Would Thursday afternoon work to review it with your ops lead?`,
      `Prospect (${prospectName}): Yes, send over the summary and proposed scope first so I can review it internally ahead of Thursday.`,
    ].join("\n"),

    [
      `Agent: Hello ${first}, calling to walk through the integration requirements you flagged for ${companyName}.`,
      `Prospect (${prospectName}): Thanks for reaching out. Our biggest headache is syncing account updates across our sales team and client delivery workspace without manual data entry.`,
      `Agent: Are you looking for two-way sync on contacts and deals, or mainly deal handoff once an opportunity closes?`,
      `Prospect (${prospectName}): Both ideally — we want leads kept in sync daily and automatic handoff with full call notes once a deal is closed-won.`,
      `Agent: Understood. Any security or compliance checks we should prepare for before a pilot?`,
      `Prospect (${prospectName}): Our IT team will ask for audit logging and scoped OAuth access. Budget-wise we're targeting around $12,000 per quarter for the full team.`,
      `Agent: We support full audit trails and scoped OAuth out of the box. I'll send a concise recap and a 30-day pilot proposal today so IT can sign off next week.`,
      `Prospect (${prospectName}): Sounds great — please highlight the onboarding timeline and support SLA in the follow-up.`,
    ].join("\n"),

    [
      `Agent: Hi ${first}, checking in on the proposal evaluation for ${companyName} and any questions your leadership team had.`,
      `Prospect (${prospectName}): We reviewed the overview yesterday. The team liked the unified dialer and timeline tracking, though finance asked how quickly we'd see ROI.`,
      `Agent: That's a fair question. Most teams reduce manual logging by 4 to 6 hours per rep per week within the first month. What metrics does finance want to see?`,
      `Prospect (${prospectName}): Faster lead-to-meeting conversion and cleaner commission reconciliation at month-end. Right now payroll reconciliation takes three full days.`,
      `Agent: Automated commission tracking tied directly to closed deals solves that exact bottleneck. Are we still aiming to kick off within the next three weeks?`,
      `Prospect (${prospectName}): Yes, if we can lock down pricing under $3,800 per month for our initial 15 seats, I can take it to our director on Monday.`,
      `Agent: Let's prepare a clear breakdown of deliverables and rollout phases so you have everything ready for Monday's review.`,
    ].join("\n"),

    [
      `Agent: Good afternoon ${first}, thanks for hopping on a quick discovery call about ${companyName}'s outbound sales workflow.`,
      `Prospect (${prospectName}): Happy to chat. We're scaling our regional sales team next month and our current setup can't track agent call volume or follow-up quality.`,
      `Agent: How many agents are you onboarding, and what channels do they use most?`,
      `Prospect (${prospectName}): We're adding 12 reps who work primarily via phone, WhatsApp/SMS, and email follow-ups. We also want AI call summaries so managers don't have to review raw notes.`,
      `Agent: Do you have any hesitation about switching tools right before the expansion?`,
      `Prospect (${prospectName}): Only training time — if it takes more than a week to train new reps, we'll lose momentum. Budget is approved up to $5,000 per month if onboarding is fast.`,
      `Agent: We can run a two-day guided onboarding workshop with custom call scripts ready on day one. I'll email you the rollout checklist and proposed next steps right after this call.`,
      `Prospect (${prospectName}): Perfect, send that across and let's schedule a live walkthrough early next week.`,
    ].join("\n"),

    [
      `Agent: Hi ${first}, following up from our earlier conversation regarding ${companyName}'s client account management needs.`,
      `Prospect (${prospectName}): Thanks for calling back. We manage multiple client portfolios and need strict separation between each client's CRM records, products, and commission rates.`,
      `Agent: That's right in our wheelhouse — multi-tenant client workspaces with per-client product catalogs and automated commission rules. What is your main blocker right now?`,
      `Prospect (${prospectName}): Our current vendor charges extra for every sub-account and still requires manual exports for client reporting. We want to replace them before our contract renews in 45 days.`,
      `Agent: Are there specific integrations that are non-negotiable on day one?`,
      `Prospect (${prospectName}): HubSpot for our agency pipeline, Zoho for client handoffs, and Google Calendar sync for booking demos. Target budget is roughly $7,500 setup plus $2,400 monthly.`,
      `Agent: Every one of those integrations is native. I'll send a follow-up outlining the exact migration schedule so we finish well ahead of your renewal cutoff.`,
      `Prospect (${prospectName}): Appreciate it — looking forward to reviewing the plan.`,
    ].join("\n"),

    [
      `Agent: Hi ${first}, thanks for taking my call. I wanted to clarify a few details before putting together the final recommendation for ${companyName}.`,
      `Prospect (${prospectName}): Sure thing. Our leadership team is keen to move forward, especially for automated scheduling and lead scoring, but we want to verify support responsiveness.`,
      `Agent: We include dedicated onboarding support and structured weekly check-ins during rollout. Besides support, are there any remaining technical questions?`,
      `Prospect (${prospectName}): Just confirming we can customize lead scoring thresholds per client account and export commission reports for accounting.`,
      `Agent: Both are built in — admins can tune Hot/Warm/Cold scoring rubrics per client and export CSV commission reports anytime. What timing works best to finalize the scope?`,
      `Prospect (${prospectName}): If you send the written recap and next steps today, we're ready to align on a start date early next month within our $4,200 monthly budget.`,
      `Agent: Will do — I'll send the recap shortly and propose two slots for our kickoff alignment call.`,
    ].join("\n"),
  ];
}

/**
 * Returns a realistic, deterministic B2B sales call transcript for CALL
 * interactions that only contain generic Twilio/browser status text.
 * Preserves any real or custom-authored call transcripts untouched.
 */
export function resolveCallBodyWithTranscript(interaction: CallTranscriptContext): string {
  const existing = (interaction.body ?? "").trim();
  if (interaction.type !== "CALL") return existing;
  if (!isGenericCallBody(existing)) return existing;

  const prospectName =
    [interaction.contact?.firstName, interaction.contact?.lastName]
      .filter((part): part is string => Boolean(part && part.trim()))
      .join(" ")
      .trim() || "Prospect";
  const companyName = interaction.contact?.company?.trim() || "their team";

  const templates = buildTranscriptTemplates(prospectName, companyName);
  const transcript = templates[hashIndex(interaction.id || interaction.subject || prospectName, templates.length)];
  return transcript;
}
