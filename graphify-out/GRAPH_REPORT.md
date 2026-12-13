# Graph Report - Multi-crm-orchestrator  (2026-12-13)

## Corpus Check
- 365 files · ~219,882 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 2284 nodes · 5888 edges · 114 communities (106 shown, 8 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 17 edges (avg confidence: 0.71)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `91859044`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- DesignSystem.tsx
- dependencies
- compilerOptions
- documents/page.tsx
- devDependencies
- hubspot/client.ts
- crm-boundary-safety-test.cjs
- Design Audit
- Every table and column
- active-time-tracking-test.cjs
- success
- integration-service.ts
- validations.ts
- calendar-service.ts
- eslint.config.mjs
- compilerOptions
- postcss.config.mjs
- withApiErrorHandling
- browser-call-controller-test.cjs
- zoho-onboarding-test.cjs
- Network Background Image
- calendar-provider-sync-test.cjs
- calendly-event-types.ts
- document-service.ts
- connection-requests.ts
- auth-merge-integration-test.cjs
- commission-reconciliation-test.cjs
- admin-service.ts
- hubspot-sales-sync-service.ts
- agent-sales-service.ts
- sales-crm-service.ts
- contact-sync-service.ts
- AdminWorkspacePage.tsx
- phase10-system-test.cjs
- stage2-6-sales-crm-test.cjs
- readApiJson
- assertClientAccess
- ThemeContext.tsx
- calendar/page.tsx
- member-service.ts
- product-service.ts
- ActiveTimeController
- lead-scoring-config.ts
- google-oauth.ts
- Design System Master File
- handoffs/route.ts
- stage2-9-agent-clickup-sales-crm-test.cjs
- reconciliation.ts
- app-error.ts
- email-service.ts
- calendar-adapters.ts
- (agent)/operations/page.tsx
- documentation/README.md
- [...path]/route.ts
- calendar-connections.ts
- scripts
- check-axel-deals.cjs
- signals/route.ts
- stage2-7-agency-client-crm-test.cjs
- useClientAccount
- Q: Trace the existing authentication, RBAC, route layouts, sidebar, and Admin-Agent workspace dependencies for the Stage 2 correction.
- zoho/oauth.ts
- time-tracking/route.ts
- password-reset-test.cjs
- request-context.ts
- Current baseline and verification
- auth-service.ts
- roles.ts
- Database reference
- admin/products/route.ts
- sales-operations-service.ts
- Current architecture
- Module 6.8: calendar connections and meeting sync
- Local Docker workspace
- Project requirements and working memory
- package.json
- stage2-8-agency-hubspot-zoho-client-crm-test.cjs
- clickup/disconnect/route.ts
- lead-analysis-service.ts
- twilio-gateway-test.cjs
- zoho/client.ts
- time-tracking-policy.ts
- PostgreSQL persistence audit
- calendar-oauth-pkce-test.cjs
- Zoho client connection invitations
- time-audit-service.ts
- Authentication validation integration — 2026-10-07
- Commission reconciliation — modules 6.6 and the financial report portion of 6.7
- Gemini sales content
- Documentation
- Q: what is after that which is currently missing also start that
- Q: whichever module is incomplete after this finishes start implementing that
- Q: yes i do want that
- communications/route.ts
- build_modules.py
- Automatic active work time — module 6.7
- client-directory-contacts.md
- docker-entrypoint.sh
- calendar-scheduling-signals.md
- Twilio gateway (6.2 / 6.3)

## God Nodes (most connected - your core abstractions)
1. `withApiErrorHandling()` - 218 edges
2. `success()` - 174 edges
3. `requireRequestContext()` - 108 edges
4. `requireAuthenticatedUser()` - 100 edges
5. `AppError` - 78 edges
6. `prepareActiveClientSync()` - 60 edges
7. `prisma` - 56 edges
8. `Every table and column` - 42 edges
9. `recordAuditEvent()` - 40 edges
10. `useClientAccount()` - 37 edges

## Surprising Connections (you probably didn't know these)
- `main()` --indirect_call--> `email()`  [INFERRED]
  scripts/password-reset-test.cjs → src/lib/admin/admin-service.ts
- `track()` --calls--> `trackActiveTime()`  [EXTRACTED]
  scripts/active-time-tracking-test.cjs → src/lib/operations/time-tracking-service.ts
- `databaseChecks()` --calls--> `getAdminDashboard()`  [EXTRACTED]
  scripts/active-time-tracking-test.cjs → src/lib/admin/admin-service.ts
- `databaseChecks()` --calls--> `createManualTimeLog()`  [EXTRACTED]
  scripts/active-time-tracking-test.cjs → src/lib/operations/sales-operations-service.ts
- `databaseChecks()` --calls--> `listSalesOperations()`  [EXTRACTED]
  scripts/active-time-tracking-test.cjs → src/lib/operations/sales-operations-service.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Static Assets** — public_file_svg, public_globe_svg, public_next_svg, public_vercel_svg, public_window_svg [INFERRED 0.90]

## Communities (114 total, 8 thin omitted)

### Community 0 - "DesignSystem.tsx"
Cohesion: 0.07
Nodes (44): Analysis, Contact, CopilotPage(), EditableAnalysis, editableFrom(), Interaction, CommunicationIdentity, Contact (+36 more)

### Community 1 - "dependencies"
Cohesion: 0.08
Nodes (25): @google/genai, lucide-react, next, nodemailer, dependencies, @google/genai, lucide-react, next (+17 more)

### Community 2 - "compilerOptions"
Cohesion: 0.07
Nodes (29): compilerOptions, allowJs, baseUrl, esModuleInterop, incremental, isolatedModules, jsx, lib (+21 more)

### Community 3 - "documents/page.tsx"
Cohesion: 0.11
Nodes (24): Analysis, blankForm(), CallContext, Contact, contactName(), Deal, DocumentRecord, DocumentSource (+16 more)

### Community 4 - "devDependencies"
Cohesion: 0.09
Nodes (23): eslint, eslint-config-next, devDependencies, eslint, eslint-config-next, prisma, tailwindcss, @tailwindcss/postcss (+15 more)

### Community 5 - "hubspot/client.ts"
Cohesion: 0.05
Nodes (59): activeCampaignAdapter, clickUpAdapter, hubSpotContactAdapter, associationIds(), createHubSpotDeal(), fetchAllObjects(), fetchAllOwners(), fetchHubSpotContacts() (+51 more)

### Community 6 - "crm-boundary-safety-test.cjs"
Cohesion: 0.05
Nodes (37): assert, client, contacts, contactsRoute, denied(), directoryContacts, directoryContactsRoute, directoryLoader (+29 more)

### Community 7 - "Design Audit"
Cohesion: 0.10
Nodes (19): Code Quality, Color and Surfaces, Component Patterns, Content, Design Audit, Fix Priority, How This Works, Iconography (+11 more)

### Community 8 - "Every table and column"
Cohesion: 0.05
Nodes (42): AgentClickUpRecord, Appointment, AuditLog, AuthOAuthAttempt, AuthSession, CalendarConnection, CalendarOAuthState, ClientAccount (+34 more)

### Community 9 - "active-time-tracking-test.cjs"
Cohesion: 0.08
Nodes (34): { ActiveTimeController }, admin, assert, auditApi, base, browserChecks(), browserFixture(), context (+26 more)

### Community 10 - "success"
Cohesion: 0.05
Nodes (73): dynamic, GET(), POST(), GET(), PATCH(), GET(), POST(), PATCH() (+65 more)

### Community 11 - "integration-service.ts"
Cohesion: 0.10
Nodes (39): dynamic, POST(), GET(), GET(), POST(), GET(), GET(), POST() (+31 more)

### Community 12 - "validations.ts"
Cohesion: 0.10
Nodes (20): metadata, metadata, PasswordRecoveryForm(), EMAIL_REQUIREMENTS, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, PASSWORD_REQUIREMENTS, createMemberSchema (+12 more)

### Community 13 - "calendar-service.ts"
Cohesion: 0.23
Nodes (18): calendarAdapterFor(), AppointmentInput, AppointmentStatus, createAppointment(), date(), detectSchedulingIntent(), listCalendarWorkspace(), meetingTimeZone() (+10 more)

### Community 15 - "compilerOptions"
Cohesion: 0.04
Nodes (38): nextConfig, .next, metadata, metadata, metadata, sections, metadata, sections (+30 more)

### Community 17 - "withApiErrorHandling"
Cohesion: 0.06
Nodes (48): dynamic, PATCH(), dynamic, GET(), POST(), dynamic, PATCH(), dynamic (+40 more)

### Community 18 - "browser-call-controller-test.cjs"
Cohesion: 0.10
Nodes (22): assert, { BrowserCallController, browserVoiceError }, deferred(), { EventEmitter }, fs, input, main(), Module (+14 more)

### Community 22 - "zoho-onboarding-test.cjs"
Cohesion: 0.08
Nodes (31): admin, adminApi, agent, assert, callback, clients, confirmation(), connectApi (+23 more)

### Community 30 - "calendar-provider-sync-test.cjs"
Cohesion: 0.07
Nodes (31): assert, { beginCalendarConnection, completeCalendarConnection, disconnectCalendar, listCalendarConnections }, booking(), calls, context, { createAppointment, updateAppointment, listCalendarWorkspace }, { createHash, randomUUID, randomBytes }, { encryptIntegrationSecret, decryptIntegrationSecret } (+23 more)

### Community 31 - "calendly-event-types.ts"
Cohesion: 0.23
Nodes (21): calendarRequest(), calendlyEventTypes(), calendlyInviteePath(), calendlyResourcePath(), eventPayload(), origins, pushCalendarAppointment(), readCalendarAppointment() (+13 more)

### Community 32 - "document-service.ts"
Cohesion: 0.07
Nodes (40): assert, calls, documents, fs, {generateGeminiContent}, main(), Module, pass() (+32 more)

### Community 33 - "connection-requests.ts"
Cohesion: 0.19
Nodes (21): POST(), approveZohoRequest(), beginInvitedZohoOAuth(), createZohoInvitation(), currentConnection(), Db, emptySecrets, expireZohoRequests() (+13 more)

### Community 34 - "auth-merge-integration-test.cjs"
Cohesion: 0.10
Nodes (23): assert, delivered, emails, fs, inputFor(), invitationFor(), { inviteMember, acceptMemberInvite, revokeMember }, main() (+15 more)

### Community 35 - "commission-reconciliation-test.cjs"
Cohesion: 0.08
Nodes (26): admin, adminExport, agentExport, assert, commissionApi, context, { createHash, randomUUID }, { csvCell } (+18 more)

### Community 36 - "admin-service.ts"
Cohesion: 0.13
Nodes (26): assert, {createManagedUser}, fs, {isValidEmail,isValidNewPassword}, main(), Module, path, pending (+18 more)

### Community 37 - "hubspot-sales-sync-service.ts"
Cohesion: 0.18
Nodes (22): listInteractions(), activityDirection(), activityPlainText(), activityText(), applyContactAssociations(), CategoryCounts, clean(), Counts (+14 more)

### Community 38 - "agent-sales-service.ts"
Cohesion: 0.07
Nodes (54): assert, clickup, fs, {getAgentDashboard}, {hashPassword,createSession}, main(), Module, {NextRequest} (+46 more)

### Community 39 - "sales-crm-service.ts"
Cohesion: 0.10
Nodes (41): admin, adminContext, assert, context, { createDealHandoffFromAgencyDeal, dispatchHandoffToClientCrm }, deal(), { ensureClosedDealCommission }, fs (+33 more)

### Community 40 - "contact-sync-service.ts"
Cohesion: 0.10
Nodes (33): dynamic, GET(), handleManualSync(), POST(), listAiClientContacts(), listLeadAnalyses(), isClientAccessVerified(), markClientAccessVerified() (+25 more)

### Community 41 - "AdminWorkspacePage.tsx"
Cohesion: 0.04
Nodes (23): AdminManageProps, AdminView, AdminWorkspacePage(), AgentsView(), AnalyticsView(), AuditRows(), CommissionsView(), dateTime() (+15 more)

### Community 42 - "phase10-system-test.cjs"
Cohesion: 0.10
Nodes (27): assert(), { createHash, randomBytes }, createStoredTestSession(), { encryptIntegrationSecret, decryptIntegrationSecret }, expectError(), expectSuccess(), { File }, fs (+19 more)

### Community 43 - "stage2-6-sales-crm-test.cjs"
Cohesion: 0.11
Nodes (17): assert(), calls, { encryptIntegrationSecret, decryptIntegrationSecret }, fs, ids, { listInteractions }, main(), Module (+9 more)

### Community 44 - "readApiJson"
Cohesion: 0.08
Nodes (29): assert, fs, main(), { readApiJson }, { streamJsonResponse }, ts, TwilioSetup(), ConnectionRequest (+21 more)

### Community 45 - "assertClientAccess"
Cohesion: 0.14
Nodes (29): assertClientAccess(), ClientCrmOutboundStatus, formatClientCrmRecord(), listClientCrmRecords(), syncClientCrm(), updateClientCrmRecord(), ClientCrmProvider, hasVerifiedProviderMapping() (+21 more)

### Community 46 - "ThemeContext.tsx"
Cohesion: 0.15
Nodes (12): geistMono, geistSans, metadata, LINEAR_DARK_COLORS, readStoredTheme(), SWISS_LIGHT_COLORS, THEME_PRESETS, ThemeColors (+4 more)

### Community 47 - "calendar/page.tsx"
Cohesion: 0.12
Nodes (27): addDays(), Appointment, blankForm(), CalendarPage(), Contact, contactName(), displayDateTime(), displayTime() (+19 more)

### Community 48 - "member-service.ts"
Cohesion: 0.19
Nodes (20): token(), dynamic, GET(), POST(), RecoveryForm(), submit(), deleteSession(), hashPassword() (+12 more)

### Community 49 - "product-service.ts"
Cohesion: 0.10
Nodes (34): admin, agent, assert, { buildClickUpTaskDescription }, { createAgencyDeal }, {
  createClientProduct,
  updateClientProduct,
  upsertAgentProductCommissionRate,
  listActiveClientProducts,
}, fs, { getCommissionReport, commissionReportCsv } (+26 more)

### Community 50 - "ActiveTimeController"
Cohesion: 0.34
Nodes (3): ActiveTimeTracker(), ActiveTimeController, TrackingReason

### Community 51 - "lead-scoring-config.ts"
Cohesion: 0.21
Nodes (13): Summary, ClientScoringRulesEditor(), Props, AdminDashboardData, AdminRole, DEFAULT_INTENT_KEYWORDS, DEFAULT_LEAD_SCORING_CONFIG, DEFAULT_OBJECTION_KEYWORDS (+5 more)

### Community 52 - "google-oauth.ts"
Cohesion: 0.17
Nodes (23): dynamic, errorRedirect(), GET(), dynamic, GET(), POST(), dynamic, GET() (+15 more)

### Community 53 - "Design System Master File"
Cohesion: 0.11
Nodes (17): Additional Forbidden Patterns, Anti-Patterns (Do NOT Use), Buttons, Cards, Color Palette, Component Specs, Design System Master File, Global Rules (+9 more)

### Community 54 - "handoffs/route.ts"
Cohesion: 0.50
Nodes (4): dynamic, GET(), POST(), listDealHandoffs()

### Community 55 - "stage2-9-agent-clickup-sales-crm-test.cjs"
Cohesion: 0.12
Nodes (17): assert(), { buildClickUpTaskTitle, buildClickUpTaskDescription }, {
  calculateEffectiveCommissionRate,
  calculateExpectedRevenueCents,
  snapshotDealCommission,
  syncDealToClickUp,
  listAgentSales,
}, { clickUpAdapter }, {
  connectClickUp,
  disconnectClickUp,
  getClickUpConnectionStatus,
  beginClickUpOAuth,
  completeClickUpOAuth,
  disconnectIntegration,
  connectZoho,
}, { createDealHandoffFromAgencyDeal }, { encryptIntegrationSecret, decryptIntegrationSecret }, fs (+9 more)

### Community 56 - "reconciliation.ts"
Cohesion: 0.30
Nodes (11): dynamic, GET(), dynamic, GET(), commissionReportCsv(), commissionReportResponse(), getCommissionReport(), Balance (+3 more)

### Community 57 - "app-error.ts"
Cohesion: 0.09
Nodes (33): dynamic, AuditEvent, CalendarRequestError, listClientDirectoryContacts(), ClientAccountTarget, ContactCandidate, doesContactMatchClient(), MatchResult (+25 more)

### Community 58 - "email-service.ts"
Cohesion: 0.22
Nodes (15): dynamic, POST(), resendOtpSchema, buildInviteEmailHtml(), buildOtpEmailHtml(), cooldown(), generate6DigitOtp(), PendingSignup (+7 more)

### Community 59 - "calendar-adapters.ts"
Cohesion: 0.22
Nodes (5): adapters, CalendarAdapter, CalendarAdapterInput, CalendarAdapterResult, mockCalendarAdapter

### Community 60 - "(agent)/operations/page.tsx"
Cohesion: 0.08
Nodes (38): ClientCrmPage(), DealHandoffTarget, TabType, AssessmentForm, CompanyForm, DealForm, Lead, LeadsPage() (+30 more)

### Community 61 - "documentation/README.md"
Cohesion: 0.23
Nodes (3): Email/password validation — 2026-10-07, Module 6.7: Time Audit and hourly pay, UI, Gemini and backend integration

### Community 62 - "[...path]/route.ts"
Cohesion: 0.25
Nodes (6): DELETE, dynamic, GET, PATCH, POST, PUT

### Community 63 - "calendar-connections.ts"
Cohesion: 0.21
Nodes (18): connect(), GET(), beginCalendarConnection(), calendarAccessToken(), completeCalendarConnection(), disconnectCalendar(), listCalendarConnections(), requireCalendarAgent() (+10 more)

### Community 64 - "scripts"
Cohesion: 0.08
Nodes (25): scripts, build, dev, lint, prebuild, start, test:auth-credentials, test:browser-call (+17 more)

### Community 65 - "check-axel-deals.cjs"
Cohesion: 0.25
Nodes (6): adapter, dotenv, path, prisma, { PrismaClient }, { PrismaPg }

### Community 66 - "signals/route.ts"
Cohesion: 0.16
Nodes (15): assert, context, fs, main(), Module, { parseSchedulingAnalysis, analyzeSchedulingTranscript }, path, persisted (+7 more)

### Community 67 - "stage2-7-agency-client-crm-test.cjs"
Cohesion: 0.12
Nodes (17): { activeCampaignAdapter }, { agencyIntegrationWhere, clientIntegrationWhere }, assert(), { createDealHandoffFromAgencyDeal, dispatchHandoffToClientCrm, retryDealHandoff, listDealHandoffs }, { encryptIntegrationSecret, decryptIntegrationSecret }, { fetchActiveCampaignRecords }, fs, { getActiveClientContacts } (+9 more)

### Community 68 - "useClientAccount"
Cohesion: 0.14
Nodes (23): AgentLayout(), adminNavGroups, AdminWorkspaceContext, AdminWorkspaceShell(), flatNavigation, ClientAccountSwitcher(), ClientLayoutWrapper(), CommandPalette() (+15 more)

### Community 69 - "Q: Trace the existing authentication, RBAC, route layouts, sidebar, and Admin-Agent workspace dependencies for the Stage 2 correction."
Cohesion: 0.40
Nodes (4): Answer, Outcome, Q: Trace the existing authentication, RBAC, route layouts, sidebar, and Admin-Agent workspace dependencies for the Stage 2 correction., Source Nodes

### Community 70 - "zoho/oauth.ts"
Cohesion: 0.31
Nodes (12): stageZohoConsent(), accountsForApi(), verifyZohoIdentity(), ZOHO_REGIONS, zohoOrigin(), buildZohoAuthorizationUrl(), encryptedZohoCredentialData(), exchangeZohoAuthorizationCode() (+4 more)

### Community 71 - "time-tracking/route.ts"
Cohesion: 0.35
Nodes (9): dynamic, POST(), TIME_MAX_GAP_MS, accessibleClient(), createSegment(), creditInterval(), parseTrackingInput(), snapshot() (+1 more)

### Community 72 - "password-reset-test.cjs"
Cohesion: 0.15
Nodes (15): age(), assert, fs, { hashPassword, createSession, signIn }, main(), messages, Module, { NextRequest } (+7 more)

### Community 73 - "request-context.ts"
Cohesion: 0.09
Nodes (24): dynamic, GET(), dynamic, POST(), dynamic, POST(), dynamic, POST() (+16 more)

### Community 74 - "Current baseline and verification"
Cohesion: 0.17
Nodes (12): Alignment audit: modules 6.1–6.9, Authentication requirements still open, Calendly OAuth PKCE, 2026-11-10, Completion discipline, Copilot Gemini failures and loading, 2026-11-15, Corrected historical findings, Current baseline and verification, Gemini sales content, 2026-10-24 (+4 more)

### Community 75 - "auth-service.ts"
Cohesion: 0.18
Nodes (15): dynamic, POST(), dynamic, POST(), dynamic, POST(), duplicateEmail(), findAuthenticatedUser() (+7 more)

### Community 76 - "roles.ts"
Cohesion: 0.14
Nodes (16): AcceptInviteContent(), AdminLayout(), AuthLayout(), LoginContent(), BrandIcon(), PasswordInput, PasswordInputProps, GoogleOAuthCookiePayload (+8 more)

### Community 77 - "Database reference"
Cohesion: 0.22
Nodes (9): All foreign keys, All indexes, Database reference, Design and implementation, Enum types, Migration history, Primary, unique and check constraints, Table inventory (+1 more)

### Community 78 - "admin/products/route.ts"
Cohesion: 0.40
Nodes (5): dynamic, GET(), POST(), listOrganizationProducts(), requireElevated()

### Community 79 - "sales-operations-service.ts"
Cohesion: 0.17
Nodes (24): saveRate(), dynamic, GET(), getAdminDashboard(), commissionPeriodWhere(), reconciliationDateRange(), summarizeCommissions(), cents() (+16 more)

### Community 80 - "Current architecture"
Cohesion: 0.29
Nodes (7): Authentication and boundaries, Current architecture, Integrations and consistency, Local deployment and verification, Other implemented workflows, Ownership and provider routing, Runtime and repository

### Community 81 - "Module 6.8: calendar connections and meeting sync"
Cohesion: 0.29
Nodes (7): Local credential setup, Manage Calendly event types, Module 6.8: calendar connections and meeting sync, Provider behavior, Recovery, privacy and boundaries, Scope still separate, Validation

### Community 82 - "Local Docker workspace"
Cohesion: 0.29
Nodes (6): Before sharing the repository, Connect a personal test CRM account, Local Docker workspace, Receive project updates, Reset only your local test database, Start a fresh workspace

### Community 83 - "Project requirements and working memory"
Cohesion: 0.29
Nodes (7): Confirmed architecture and account ownership, Current implementation boundary, How future work must follow these requirements, Integrated acceptance scenario, Interpretation that needs precision, Project requirements and working memory, Required modules

### Community 84 - "package.json"
Cohesion: 0.50
Nodes (3): name, private, version

### Community 85 - "stage2-8-agency-hubspot-zoho-client-crm-test.cjs"
Cohesion: 0.12
Nodes (17): { agencyIntegrationWhere, clientIntegrationWhere }, assert(), { connectZoho }, { createDealHandoffFromAgencyDeal, dispatchHandoffToClientCrm, retryDealHandoff, listDealHandoffs }, { encryptIntegrationSecret, decryptIntegrationSecret }, { fetchZohoRecords, syncHandoffToZoho, resolveZohoCredentials, createOrUpdateZohoRecord }, fs, { getActiveClientContacts } (+9 more)

### Community 87 - "lead-analysis-service.ts"
Cohesion: 0.12
Nodes (25): assert, { createLeadAnalysis, updateLeadAnalysis, leadAnalysisFailure, withGeminiCapacityRetry }, fs, main(), Module, path, { prisma }, root (+17 more)

### Community 88 - "twilio-gateway-test.cjs"
Cohesion: 0.08
Nodes (37): adminRoute, assert, browserRoute, { createHash }, { dispatchCommunication }, fs, main(), Module (+29 more)

### Community 89 - "zoho/client.ts"
Cohesion: 0.20
Nodes (17): createOrUpdateZohoRecord(), fetchZohoModule(), fetchZohoRecords(), getZohoFixtureRecords(), objectValue(), providerRecordId(), resolveZohoCredentials(), syncHandoffToZoho() (+9 more)

### Community 90 - "time-tracking-policy.ts"
Cohesion: 0.19
Nodes (15): money(), TimeAuditPage(), TimeReport, TIME_LOG_UPDATED_EVENT, Contact, EditableLog, localDate(), TimeLedgerEditor() (+7 more)

### Community 92 - "PostgreSQL persistence audit"
Cohesion: 0.33
Nodes (6): Conclusion and limits, Concrete gaps and qualifications, Database verification, PostgreSQL persistence audit, Recommended next work, Saved records at the audit snapshot

### Community 93 - "calendar-oauth-pkce-test.cjs"
Cohesion: 0.14
Nodes (13): assert, { beginCalendarConnection, completeCalendarConnection }, connections, { createHash, randomBytes }, { decryptIntegrationSecret }, exchanges, fs, Module (+5 more)

### Community 94 - "Zoho client connection invitations"
Cohesion: 0.33
Nodes (6): Boundaries and recovery, Removing unwanted managed connections, Setup, Use the workflow, Verification, Zoho client connection invitations

### Community 96 - "time-audit-service.ts"
Cohesion: 0.36
Nodes (9): dynamic, GET(), PATCH(), agentOnly(), getTimeAudit(), saveHourlyRate(), timeAuditCsv(), effectiveTimeSeconds() (+1 more)

### Community 97 - "Authentication validation integration — 2026-10-07"
Cohesion: 0.40
Nodes (5): Authentication validation integration — 2026-10-07, Combined behavior, Email configuration, Remaining product requirements, Validation

### Community 100 - "Commission reconciliation — modules 6.6 and the financial report portion of 6.7"
Cohesion: 0.40
Nodes (5): Accounting rules, Checks, Commission reconciliation — modules 6.6 and the financial report portion of 6.7, Remaining scope, Where to use it

### Community 102 - "Gemini sales content"
Cohesion: 0.40
Nodes (5): Document scope fixes — 2026-11-15, Fallback and manual work, Gemini sales content, Setup and use, Verification and remaining work

### Community 105 - "Documentation"
Cohesion: 0.40
Nodes (5): Cleanup decisions, Documentation, Feature guides, Project direction, Reference and historical evidence

### Community 106 - "Q: what is after that which is currently missing also start that"
Cohesion: 0.40
Nodes (4): Answer, Outcome, Q: what is after that which is currently missing also start that, Source Nodes

### Community 107 - "Q: whichever module is incomplete after this finishes start implementing that"
Cohesion: 0.40
Nodes (4): Answer, Outcome, Q: whichever module is incomplete after this finishes start implementing that, Source Nodes

### Community 109 - "Q: yes i do want that"
Cohesion: 0.40
Nodes (4): Answer, Outcome, Q: yes i do want that, Source Nodes

### Community 113 - "communications/route.ts"
Cohesion: 0.70
Nodes (4): admin(), GET(), POST(), browserVoiceConfiguration()

### Community 114 - "build_modules.py"
Cohesion: 0.70
Nodes (4): cell_text(), configure_table(), module_table(), prevent_split()

### Community 115 - "Automatic active work time — module 6.7"
Cohesion: 0.50
Nodes (4): Automatic active work time — module 6.7, Local setup and validation, Tracking rules, Where it appears

## Knowledge Gaps
- **898 isolated node(s):** `docker-entrypoint.sh script`, `eslintConfig`, `nextConfig`, `name`, `version` (+893 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `prisma` connect `app-error.ts` to `hubspot/client.ts`, `active-time-tracking-test.cjs`, `integration-service.ts`, `calendar-service.ts`, `zoho-onboarding-test.cjs`, `calendar-provider-sync-test.cjs`, `calendly-event-types.ts`, `document-service.ts`, `connection-requests.ts`, `auth-merge-integration-test.cjs`, `commission-reconciliation-test.cjs`, `admin-service.ts`, `hubspot-sales-sync-service.ts`, `agent-sales-service.ts`, `sales-crm-service.ts`, `contact-sync-service.ts`, `assertClientAccess`, `member-service.ts`, `product-service.ts`, `google-oauth.ts`, `reconciliation.ts`, `email-service.ts`, `calendar-connections.ts`, `signals/route.ts`, `time-tracking/route.ts`, `password-reset-test.cjs`, `auth-service.ts`, `sales-operations-service.ts`, `lead-analysis-service.ts`, `twilio-gateway-test.cjs`, `zoho/client.ts`, `time-audit-service.ts`, `communications/route.ts`?**
  _High betweenness centrality (0.053) - this node is a cross-community bridge._
- **Why does `withApiErrorHandling()` connect `withApiErrorHandling` to `success`, `integration-service.ts`, `connection-requests.ts`, `auth-merge-integration-test.cjs`, `agent-sales-service.ts`, `contact-sync-service.ts`, `member-service.ts`, `google-oauth.ts`, `handoffs/route.ts`, `reconciliation.ts`, `app-error.ts`, `email-service.ts`, `calendar-connections.ts`, `signals/route.ts`, `time-tracking/route.ts`, `request-context.ts`, `auth-service.ts`, `admin/products/route.ts`, `sales-operations-service.ts`, `clickup/disconnect/route.ts`, `time-audit-service.ts`, `communications/route.ts`?**
  _High betweenness centrality (0.044) - this node is a cross-community bridge._
- **Why does `AppError` connect `app-error.ts` to `hubspot/client.ts`, `success`, `integration-service.ts`, `calendar-service.ts`, `withApiErrorHandling`, `calendly-event-types.ts`, `document-service.ts`, `connection-requests.ts`, `admin-service.ts`, `hubspot-sales-sync-service.ts`, `agent-sales-service.ts`, `sales-crm-service.ts`, `contact-sync-service.ts`, `assertClientAccess`, `member-service.ts`, `product-service.ts`, `lead-scoring-config.ts`, `google-oauth.ts`, `handoffs/route.ts`, `reconciliation.ts`, `email-service.ts`, `calendar-adapters.ts`, `calendar-connections.ts`, `signals/route.ts`, `zoho/oauth.ts`, `time-tracking/route.ts`, `request-context.ts`, `auth-service.ts`, `sales-operations-service.ts`, `lead-analysis-service.ts`, `zoho/client.ts`, `time-audit-service.ts`, `communications/route.ts`?**
  _High betweenness centrality (0.037) - this node is a cross-community bridge._
- **What connects `docker-entrypoint.sh script`, `eslintConfig`, `nextConfig` to the rest of the system?**
  _898 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `DesignSystem.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06801346801346801 - nodes in this community are weakly interconnected._
- **Should `dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.08 - nodes in this community are weakly interconnected._
- **Should `compilerOptions` be split into smaller, more focused modules?**
  _Cohesion score 0.06666666666666667 - nodes in this community are weakly interconnected._