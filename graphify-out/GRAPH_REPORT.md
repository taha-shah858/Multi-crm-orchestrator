# Graph Report - Multi-crm-orchestrator  (2026-12-07)

## Corpus Check
- 340 files · ~199,430 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 2112 nodes · 5308 edges · 130 communities (121 shown, 9 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 17 edges (avg confidence: 0.71)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `1ae4cdba`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- copilot/page.tsx
- dependencies
- compilerOptions
- ThemeContext.tsx
- devDependencies
- hubspot/client.ts
- crm-boundary-safety-test.cjs
- Design Audit
- Every table and column
- active-time-tracking-test.cjs
- success
- integration-service.ts
- validations.ts
- prepareActiveClientSync
- eslint.config.mjs
- compilerOptions
- postcss.config.mjs
- api-response.ts
- browser-call-controller-test.cjs
- zoho-onboarding-test.cjs
- Network Background Image
- calendar-provider-sync-test.cjs
- calendly-event-types.ts
- request-context.ts
- connection-requests.ts
- auth-merge-integration-test.cjs
- commission-reconciliation-test.cjs
- admin-service.ts
- password-reset-test.cjs
- agent-sales-service.ts
- sales-crm-service.ts
- contact-sync-service.ts
- AdminWorkspacePage.tsx
- phase10-system-test.cjs
- stage2-6-sales-crm-test.cjs
- readApiJson
- ZohoConnectionRequests.tsx
- isAdminWorkspaceRole
- calendar/page.tsx
- sales-operations-service.ts
- document-service.ts
- useClientAccount
- hubspot-sales-sync-service.ts
- documents/page.tsx
- (agent)/operations/page.tsx
- email-service.ts
- stage2-9-agent-clickup-sales-crm-test.cjs
- reconciliation.ts
- prisma.ts
- hubspot/oauth.ts
- gemini-content-test.cjs
- MultiCrmCard.tsx
- documentation/README.md
- [...path]/route.ts
- calendar-connections.ts
- scripts
- check-axel-deals.cjs
- app-error.ts
- stage2-7-agency-client-crm-test.cjs
- time-audit/route.ts
- Q: Trace the existing authentication, RBAC, route layouts, sidebar, and Admin-Agent workspace dependencies for the Stage 2 correction.
- zoho/oauth.ts
- calendar-oauth-pkce-test.cjs
- member-service.ts
- ActiveTimeController
- Current baseline and verification
- .next
- include
- Database reference
- auth-service.ts
- calendar-adapters.ts
- Current architecture
- Module 6.8: calendar connections and meeting sync
- Local Docker workspace
- Project requirements and working memory
- package.json
- stage2-8-agency-hubspot-zoho-client-crm-test.cjs
- signUp
- lead-analysis-service.ts
- twilio-gateway-test.cjs
- zoho/client.ts
- time-tracking-policy.ts
- assertClientAccess
- PostgreSQL persistence audit
- (agent)/page.tsx
- Zoho client connection invitations
- password-reset-service.ts
- activecampaign/client.ts
- Authentication validation integration — 2026-10-07
- Commission reconciliation — modules 6.6 and the financial report portion of 6.7
- gemini-analysis-test.cjs
- Gemini sales content
- interactions/route.ts
- companies/[id]/sync/route.ts
- Documentation
- Q: what is after that which is currently missing also start that
- Q: whichever module is incomplete after this finishes start implementing that
- leads/page.tsx
- Q: yes i do want that
- sales-script-service.ts
- communications/route.ts
- withApiErrorHandling
- time-tracking/route.ts
- build_modules.py
- Automatic active work time — module 6.7
- identities/route.ts
- privacy/page.tsx
- lib
- client-directory-contacts.md
- requests/route.ts
- companies/[id]/route.ts
- lead-scoring-config.ts
- docker-entrypoint.sh
- calendar-scheduling-signals.md
- Twilio gateway (6.2 / 6.3)
- gemini-content.ts
- clickup/oauth.ts
- history/route.ts

## God Nodes (most connected - your core abstractions)
1. `withApiErrorHandling()` - 204 edges
2. `success()` - 163 edges
3. `requireRequestContext()` - 105 edges
4. `requireAuthenticatedUser()` - 91 edges
5. `AppError` - 74 edges
6. `prisma` - 53 edges
7. `prepareActiveClientSync()` - 53 edges
8. `Every table and column` - 42 edges
9. `recordAuditEvent()` - 40 edges
10. `assertClientAccess()` - 38 edges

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

## Communities (130 total, 9 thin omitted)

### Community 0 - "copilot/page.tsx"
Cohesion: 0.25
Nodes (7): Analysis, Contact, CopilotPage(), EditableAnalysis, editableFrom(), Interaction, MultiCrmInnerPanel()

### Community 1 - "dependencies"
Cohesion: 0.08
Nodes (25): @google/genai, lucide-react, next, nodemailer, dependencies, @google/genai, lucide-react, next (+17 more)

### Community 2 - "compilerOptions"
Cohesion: 0.07
Nodes (29): compilerOptions, allowJs, baseUrl, esModuleInterop, incremental, isolatedModules, jsx, lib (+21 more)

### Community 3 - "ThemeContext.tsx"
Cohesion: 0.17
Nodes (9): geistMono, geistSans, metadata, THEME_PRESETS, ThemeColors, ThemeContext, ThemeContextType, ThemeDefinition (+1 more)

### Community 4 - "devDependencies"
Cohesion: 0.09
Nodes (23): eslint, eslint-config-next, devDependencies, eslint, eslint-config-next, prisma, tailwindcss, @tailwindcss/postcss (+15 more)

### Community 5 - "hubspot/client.ts"
Cohesion: 0.06
Nodes (48): activeCampaignAdapter, clickUpAdapter, hubSpotContactAdapter, associationIds(), createHubSpotDeal(), fetchAllObjects(), fetchAllOwners(), fetchHubSpotContacts() (+40 more)

### Community 6 - "crm-boundary-safety-test.cjs"
Cohesion: 0.05
Nodes (36): assert, client, contacts, contactsRoute, directoryContacts, directoryContactsRoute, directoryLoader, fs (+28 more)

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
Cohesion: 0.06
Nodes (49): dynamic, GET(), GET(), PATCH(), dynamic, GET(), POST(), dynamic (+41 more)

### Community 11 - "integration-service.ts"
Cohesion: 0.18
Nodes (22): GET(), GET(), POST(), GET(), encryptedClickUpCredentialData(), encryptedHubSpotCredentialData(), beginClickUpOAuth(), beginHubSpotOAuth() (+14 more)

### Community 12 - "validations.ts"
Cohesion: 0.11
Nodes (16): metadata, metadata, PasswordRecoveryForm(), acceptInviteSchema, createMemberSchema, emailValidator, forgotPasswordSchema, inviteMemberSchema (+8 more)

### Community 13 - "prepareActiveClientSync"
Cohesion: 0.21
Nodes (21): calendarAccessToken(), AppointmentInput, AppointmentStatus, createAppointment(), date(), detectSchedulingIntent(), listCalendarWorkspace(), meetingTimeZone() (+13 more)

### Community 15 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, allowJs, baseUrl, esModuleInterop, incremental, isolatedModules, jsx, module (+8 more)

### Community 17 - "api-response.ts"
Cohesion: 0.07
Nodes (34): dynamic, PATCH(), dynamic, GET(), POST(), dynamic, PATCH(), dynamic (+26 more)

### Community 18 - "browser-call-controller-test.cjs"
Cohesion: 0.10
Nodes (22): assert, { BrowserCallController, browserVoiceError }, deferred(), { EventEmitter }, fs, input, main(), Module (+14 more)

### Community 22 - "zoho-onboarding-test.cjs"
Cohesion: 0.08
Nodes (31): admin, adminApi, agent, assert, callback, clients, confirmation(), connectApi (+23 more)

### Community 30 - "calendar-provider-sync-test.cjs"
Cohesion: 0.07
Nodes (30): assert, { beginCalendarConnection, completeCalendarConnection, disconnectCalendar, listCalendarConnections }, booking(), calls, context, { createAppointment, updateAppointment, listCalendarWorkspace }, { createHash, randomUUID, randomBytes }, { encryptIntegrationSecret, decryptIntegrationSecret } (+22 more)

### Community 31 - "calendly-event-types.ts"
Cohesion: 0.15
Nodes (27): blank, CalendlyEventTypeManager(), days, calendarRequest(), CalendarRequestError, calendlyEventTypes(), calendlyInviteePath(), calendlyResourcePath() (+19 more)

### Community 32 - "request-context.ts"
Cohesion: 0.10
Nodes (21): dynamic, GET(), dynamic, dynamic, POST(), dynamic, POST(), dynamic (+13 more)

### Community 33 - "connection-requests.ts"
Cohesion: 0.18
Nodes (23): GET(), POST(), recordZohoOAuthDenial(), appOrigin(), approveZohoRequest(), beginInvitedZohoOAuth(), createZohoInvitation(), currentConnection() (+15 more)

### Community 34 - "auth-merge-integration-test.cjs"
Cohesion: 0.12
Nodes (19): assert, delivered, emails, fs, inputFor(), invitationFor(), { inviteMember, acceptMemberInvite, revokeMember }, main() (+11 more)

### Community 35 - "commission-reconciliation-test.cjs"
Cohesion: 0.08
Nodes (26): admin, adminExport, agentExport, assert, commissionApi, context, { createHash, randomUUID }, { csvCell } (+18 more)

### Community 36 - "admin-service.ts"
Cohesion: 0.12
Nodes (27): assert, {createManagedUser}, fs, {isValidEmail,isValidNewPassword}, main(), Module, path, pending (+19 more)

### Community 37 - "password-reset-test.cjs"
Cohesion: 0.15
Nodes (14): age(), assert, fs, { hashPassword, createSession, signIn }, main(), messages, Module, { NextRequest } (+6 more)

### Community 38 - "agent-sales-service.ts"
Cohesion: 0.08
Nodes (45): denied(), assert, clickup, fs, {getAgentDashboard}, {hashPassword,createSession}, main(), Module (+37 more)

### Community 39 - "sales-crm-service.ts"
Cohesion: 0.10
Nodes (36): admin, adminContext, assert, context, { createDealHandoffFromAgencyDeal, dispatchHandoffToClientCrm }, deal(), { ensureClosedDealCommission }, fs (+28 more)

### Community 40 - "contact-sync-service.ts"
Cohesion: 0.10
Nodes (28): dynamic, GET(), handleManualSync(), POST(), activeClientIntegrationWhere(), agencyIntegrationWhere(), SYNCABLE_CONNECTION_STATUSES, getCrmAdapter (+20 more)

### Community 41 - "AdminWorkspacePage.tsx"
Cohesion: 0.05
Nodes (16): AdminManageProps, AdminView, AdminWorkspacePage(), AgentsView(), AuditRows(), CommissionsView(), dateTime(), headings (+8 more)

### Community 42 - "phase10-system-test.cjs"
Cohesion: 0.10
Nodes (27): assert(), { createHash, randomBytes }, createStoredTestSession(), { encryptIntegrationSecret, decryptIntegrationSecret }, expectError(), expectSuccess(), { File }, fs (+19 more)

### Community 43 - "stage2-6-sales-crm-test.cjs"
Cohesion: 0.11
Nodes (17): assert(), calls, { encryptIntegrationSecret, decryptIntegrationSecret }, fs, ids, { listInteractions }, main(), Module (+9 more)

### Community 44 - "readApiJson"
Cohesion: 0.12
Nodes (15): assert, fs, main(), { readApiJson }, { streamJsonResponse }, ts, metadata, AdminIntegrationManager() (+7 more)

### Community 45 - "ZohoConnectionRequests.tsx"
Cohesion: 0.25
Nodes (5): ConnectionRequest, Data, statusLabels, ZohoConnectionRequests(), action()

### Community 46 - "isAdminWorkspaceRole"
Cohesion: 0.09
Nodes (29): AcceptInviteContent(), AdminLayout(), AgentLayout(), AuthLayout(), LoginContent(), AdminWorkspaceShell(), ClientAccountSwitcher(), ClientLayoutWrapper() (+21 more)

### Community 47 - "calendar/page.tsx"
Cohesion: 0.12
Nodes (27): addDays(), Appointment, blankForm(), CalendarPage(), Contact, contactName(), displayDateTime(), displayTime() (+19 more)

### Community 48 - "sales-operations-service.ts"
Cohesion: 0.24
Nodes (16): saveRate(), cents(), commissionStatus(), contactFor(), contactSelection, createManualCommission(), createManualTimeLog(), currency() (+8 more)

### Community 49 - "document-service.ts"
Cohesion: 0.23
Nodes (15): createManualDocument(), documentContext(), documentInclude, DocumentKind, DocumentStatus, editableKinds, generatedDocument(), generateDocument() (+7 more)

### Community 50 - "useClientAccount"
Cohesion: 0.15
Nodes (18): ClientCrmPage(), CommunicationIdentity, Contact, SmartDialerPage(), money(), TimeAuditPage(), TimeReport, Contact (+10 more)

### Community 51 - "hubspot-sales-sync-service.ts"
Cohesion: 0.23
Nodes (19): activityDirection(), activityPlainText(), activityText(), applyContactAssociations(), CategoryCounts, clean(), Counts, dealStatus() (+11 more)

### Community 52 - "documents/page.tsx"
Cohesion: 0.12
Nodes (21): Analysis, blankForm(), CallContext, Contact, contactName(), Deal, DocumentRecord, DocumentSource (+13 more)

### Community 53 - "(agent)/operations/page.tsx"
Cohesion: 0.16
Nodes (18): AgentSale, ClickUpConnectionInfo, Commission, CommissionStatus, Contact, contactName(), dateTime(), LedgerEntry (+10 more)

### Community 54 - "email-service.ts"
Cohesion: 0.22
Nodes (15): dynamic, POST(), resendOtpSchema, buildInviteEmailHtml(), buildOtpEmailHtml(), cooldown(), generate6DigitOtp(), PendingSignup (+7 more)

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
Cohesion: 0.18
Nodes (20): dynamic, GET(), dynamic, GET(), getAdminDashboard(), commissionReportCsv(), commissionReportResponse(), getCommissionReport() (+12 more)

### Community 57 - "prisma.ts"
Cohesion: 0.12
Nodes (22): AuditEvent, listClientDirectoryContacts(), ClientAccountTarget, ContactCandidate, doesContactMatchClient(), MatchResult, normalizeCompanyName(), normalizePhone() (+14 more)

### Community 58 - "hubspot/oauth.ts"
Cohesion: 0.25
Nodes (14): decryptIntegrationSecret(), encryptIntegrationSecret(), encryptionKey(), buildHubSpotAuthorizationUrl(), exchangeHubSpotAuthorizationCode(), getValidHubSpotAccessToken(), HUBSPOT_CONTACT_SCOPES, HUBSPOT_SALES_SCOPES (+6 more)

### Community 59 - "gemini-content-test.cjs"
Cohesion: 0.14
Nodes (14): assert, calls, documents, fs, {generateGeminiContent}, main(), Module, pass() (+6 more)

### Community 60 - "MultiCrmCard.tsx"
Cohesion: 0.11
Nodes (20): DealHandoffTarget, TabType, formatDate(), IntegrationPayload, IntegrationsAppCenter(), statusTone(), ContactOption, emptyInteractionForm() (+12 more)

### Community 61 - "documentation/README.md"
Cohesion: 0.23
Nodes (3): Email/password validation — 2026-10-07, Module 6.7: Time Audit and hourly pay, UI, Gemini and backend integration

### Community 62 - "[...path]/route.ts"
Cohesion: 0.25
Nodes (6): DELETE, dynamic, GET, PATCH, POST, PUT

### Community 63 - "calendar-connections.ts"
Cohesion: 0.25
Nodes (14): connect(), GET(), beginCalendarConnection(), completeCalendarConnection(), disconnectCalendar(), listCalendarConnections(), requireCalendarAgent(), calendarAuthorizationUrl() (+6 more)

### Community 64 - "scripts"
Cohesion: 0.08
Nodes (24): scripts, build, dev, lint, prebuild, start, test:auth-credentials, test:browser-call (+16 more)

### Community 65 - "check-axel-deals.cjs"
Cohesion: 0.25
Nodes (6): adapter, dotenv, path, prisma, { PrismaClient }, { PrismaPg }

### Community 66 - "app-error.ts"
Cohesion: 0.13
Nodes (17): assert, context, fs, main(), Module, { parseSchedulingAnalysis, analyzeSchedulingTranscript }, path, persisted (+9 more)

### Community 67 - "stage2-7-agency-client-crm-test.cjs"
Cohesion: 0.12
Nodes (17): { activeCampaignAdapter }, { agencyIntegrationWhere, clientIntegrationWhere }, assert(), { createDealHandoffFromAgencyDeal, dispatchHandoffToClientCrm, retryDealHandoff, listDealHandoffs }, { encryptIntegrationSecret, decryptIntegrationSecret }, { fetchActiveCampaignRecords }, fs, { getActiveClientContacts } (+9 more)

### Community 68 - "time-audit/route.ts"
Cohesion: 0.13
Nodes (14): dynamic, GET(), GET(), POST(), dynamic, GET(), POST(), dynamic (+6 more)

### Community 69 - "Q: Trace the existing authentication, RBAC, route layouts, sidebar, and Admin-Agent workspace dependencies for the Stage 2 correction."
Cohesion: 0.40
Nodes (4): Answer, Outcome, Q: Trace the existing authentication, RBAC, route layouts, sidebar, and Admin-Agent workspace dependencies for the Stage 2 correction., Source Nodes

### Community 70 - "zoho/oauth.ts"
Cohesion: 0.31
Nodes (12): stageZohoConsent(), accountsForApi(), verifyZohoIdentity(), ZOHO_REGIONS, zohoOrigin(), buildZohoAuthorizationUrl(), encryptedZohoCredentialData(), exchangeZohoAuthorizationCode() (+4 more)

### Community 71 - "calendar-oauth-pkce-test.cjs"
Cohesion: 0.14
Nodes (13): assert, { beginCalendarConnection, completeCalendarConnection }, connections, { createHash, randomBytes }, { decryptIntegrationSecret }, exchanges, fs, Module (+5 more)

### Community 72 - "member-service.ts"
Cohesion: 0.18
Nodes (14): dynamic, GET(), POST(), DELETE(), dynamic, DELETE(), dynamic, deleteSession() (+6 more)

### Community 73 - "ActiveTimeController"
Cohesion: 0.34
Nodes (3): ActiveTimeTracker(), ActiveTimeController, TrackingReason

### Community 74 - "Current baseline and verification"
Cohesion: 0.17
Nodes (12): Alignment audit: modules 6.1–6.9, Authentication requirements still open, Calendly OAuth PKCE, 2026-11-10, Completion discipline, Copilot Gemini failures and loading, 2026-11-15, Corrected historical findings, Current baseline and verification, Gemini sales content, 2026-10-24 (+4 more)

### Community 75 - ".next"
Cohesion: 0.20
Nodes (5): nextConfig, .next, metadata, metadata, sections

### Community 76 - "include"
Cohesion: 0.20
Nodes (9): exclude, include, **/*.mts, .next/dev/types/**/*.ts, next-env.d.ts, .next/types/**/*.ts, node_modules, **/*.ts (+1 more)

### Community 77 - "Database reference"
Cohesion: 0.22
Nodes (9): All foreign keys, All indexes, Database reference, Design and implementation, Enum types, Migration history, Primary, unique and check constraints, Table inventory (+1 more)

### Community 78 - "auth-service.ts"
Cohesion: 0.26
Nodes (13): dynamic, POST(), createSession(), duplicateEmail(), findAuthenticatedUser(), normalizeEmail(), scrypt, signIn() (+5 more)

### Community 79 - "calendar-adapters.ts"
Cohesion: 0.20
Nodes (6): adapters, CalendarAdapter, calendarAdapterFor(), CalendarAdapterInput, CalendarAdapterResult, mockCalendarAdapter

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

### Community 86 - "signUp"
Cohesion: 0.38
Nodes (5): dynamic, POST(), dynamic, POST(), signUp()

### Community 87 - "lead-analysis-service.ts"
Cohesion: 0.26
Nodes (14): main(), requireAiClientContact(), activeContact(), AnalysisInput, AnalysisResult, analyzeTranscript(), createLeadAnalysis(), firstMatch() (+6 more)

### Community 88 - "twilio-gateway-test.cjs"
Cohesion: 0.08
Nodes (39): adminRoute, assert, browserRoute, { createHash }, { dispatchCommunication }, fs, main(), Module (+31 more)

### Community 89 - "zoho/client.ts"
Cohesion: 0.21
Nodes (16): createOrUpdateZohoRecord(), fetchZohoModule(), fetchZohoRecords(), getZohoFixtureRecords(), objectValue(), providerRecordId(), resolveZohoCredentials(), textValue() (+8 more)

### Community 90 - "time-tracking-policy.ts"
Cohesion: 0.22
Nodes (15): TIME_LOG_UPDATED_EVENT, ActiveTimeState, ControllerOptions, effectiveTimeSeconds(), summarizeTime(), TIME_HEARTBEAT_MS, TIME_IDLE_MS, TIME_MAX_GAP_MS (+7 more)

### Community 91 - "assertClientAccess"
Cohesion: 0.25
Nodes (19): assertClientAccess(), ClientCrmOutboundStatus, formatClientCrmRecord(), listClientCrmRecords(), syncClientCrm(), updateClientCrmRecord(), assertClientMutationTarget(), ClientCrmProvider (+11 more)

### Community 92 - "PostgreSQL persistence audit"
Cohesion: 0.33
Nodes (6): Conclusion and limits, Concrete gaps and qualifications, Database verification, PostgreSQL persistence audit, Recommended next work, Saved records at the audit snapshot

### Community 93 - "(agent)/page.tsx"
Cohesion: 0.53
Nodes (5): Dashboard, date(), HomeDashboard(), label(), Status()

### Community 94 - "Zoho client connection invitations"
Cohesion: 0.33
Nodes (6): Boundaries and recovery, Removing unwanted managed connections, Setup, Use the workflow, Verification, Zoho client connection invitations

### Community 95 - "password-reset-service.ts"
Cohesion: 0.25
Nodes (12): token(), dynamic, POST(), RecoveryForm(), submit(), invalidLink(), requestPasswordReset(), resetPassword() (+4 more)

### Community 96 - "activecampaign/client.ts"
Cohesion: 0.23
Nodes (14): ActiveCampaignConfig, activeCampaignHeaders(), confirmedActiveCampaignId(), createOrUpdateActiveCampaignRecord(), fetchActiveCampaignRecords(), getFixtureRecords(), resolveActiveCampaignCredentials(), syncHandoffToActiveCampaign() (+6 more)

### Community 97 - "Authentication validation integration — 2026-10-07"
Cohesion: 0.40
Nodes (5): Authentication validation integration — 2026-10-07, Combined behavior, Email configuration, Remaining product requirements, Validation

### Community 100 - "Commission reconciliation — modules 6.6 and the financial report portion of 6.7"
Cohesion: 0.40
Nodes (5): Accounting rules, Checks, Commission reconciliation — modules 6.6 and the financial report portion of 6.7, Remaining scope, Where to use it

### Community 101 - "gemini-analysis-test.cjs"
Cohesion: 0.18
Nodes (10): assert, { createLeadAnalysis, updateLeadAnalysis, leadAnalysisFailure, withGeminiCapacityRetry }, fs, Module, path, { prisma }, root, sdk (+2 more)

### Community 102 - "Gemini sales content"
Cohesion: 0.40
Nodes (5): Document scope fixes — 2026-11-15, Fallback and manual work, Gemini sales content, Setup and use, Verification and remaining work

### Community 103 - "interactions/route.ts"
Cohesion: 0.50
Nodes (4): dynamic, GET(), POST(), createManualInteraction()

### Community 104 - "companies/[id]/sync/route.ts"
Cohesion: 0.40
Nodes (4): POST(), PATCH(), retryActiveClientCompanySync, updateActiveClientDeal

### Community 105 - "Documentation"
Cohesion: 0.40
Nodes (5): Cleanup decisions, Documentation, Feature guides, Project direction, Reference and historical evidence

### Community 106 - "Q: what is after that which is currently missing also start that"
Cohesion: 0.40
Nodes (4): Answer, Outcome, Q: what is after that which is currently missing also start that, Source Nodes

### Community 107 - "Q: whichever module is incomplete after this finishes start implementing that"
Cohesion: 0.40
Nodes (4): Answer, Outcome, Q: whichever module is incomplete after this finishes start implementing that, Source Nodes

### Community 108 - "leads/page.tsx"
Cohesion: 0.22
Nodes (8): AssessmentForm, CompanyForm, DealForm, Lead, LeadsPage(), PersistedContact, PersistedLeadAnalysis, loadAgencyDirectory()

### Community 109 - "Q: yes i do want that"
Cohesion: 0.40
Nodes (4): Answer, Outcome, Q: yes i do want that, Source Nodes

### Community 110 - "sales-script-service.ts"
Cohesion: 0.22
Nodes (12): listAiClientContacts(), writingBrief(), listLeadAnalyses(), listDocuments(), Channel, contextFor(), createManualSalesScript(), generatedContent() (+4 more)

### Community 111 - "communications/route.ts"
Cohesion: 0.70
Nodes (4): admin(), GET(), POST(), browserVoiceConfiguration()

### Community 112 - "withApiErrorHandling"
Cohesion: 0.11
Nodes (17): GET(), POST(), PATCH(), POST(), dynamic, GET(), DELETE(), POST() (+9 more)

### Community 113 - "time-tracking/route.ts"
Cohesion: 0.50
Nodes (4): dynamic, GET(), POST(), parseTrackingInput()

### Community 114 - "build_modules.py"
Cohesion: 0.70
Nodes (4): cell_text(), configure_table(), module_table(), prevent_split()

### Community 115 - "Automatic active work time — module 6.7"
Cohesion: 0.50
Nodes (4): Automatic active work time — module 6.7, Local setup and validation, Tracking rules, Where it appears

### Community 116 - "identities/route.ts"
Cohesion: 0.67
Nodes (3): dynamic, GET(), listCommunicationIdentities()

### Community 118 - "lib"
Cohesion: 0.50
Nodes (4): lib, dom, dom.iterable, esnext

### Community 120 - "requests/route.ts"
Cohesion: 0.31
Nodes (6): POST(), POST(), dynamic, GET(), POST(), assertSameOrigin()

### Community 122 - "lead-scoring-config.ts"
Cohesion: 0.22
Nodes (12): Summary, ClientScoringRulesEditor(), Props, AdminDashboardData, AdminRole, DEFAULT_INTENT_KEYWORDS, DEFAULT_LEAD_SCORING_CONFIG, DEFAULT_OBJECTION_KEYWORDS (+4 more)

### Community 127 - "gemini-content.ts"
Cohesion: 0.28
Nodes (6): ContentKind, generateGeminiContent(), GenerationInfo, guidance, sections, withGeminiCapacityRetry()

### Community 128 - "clickup/oauth.ts"
Cohesion: 0.33
Nodes (8): buildClickUpAuthorizationUrl(), CLICKUP_DEFAULT_API_URL, CLICKUP_DEFAULT_APP_URL, clickUpOauthConfig(), exchangeClickUpAuthorizationCode(), readEnvVar(), refreshClickUpToken(), ClickUpTokenResponse

### Community 129 - "history/route.ts"
Cohesion: 0.67
Nodes (3): dynamic, GET(), getActiveClientSyncHistory()

## Knowledge Gaps
- **843 isolated node(s):** `docker-entrypoint.sh script`, `eslintConfig`, `nextConfig`, `name`, `version` (+838 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `AppError` connect `app-error.ts` to `clickup/oauth.ts`, `hubspot/client.ts`, `success`, `integration-service.ts`, `prepareActiveClientSync`, `api-response.ts`, `calendly-event-types.ts`, `request-context.ts`, `connection-requests.ts`, `admin-service.ts`, `agent-sales-service.ts`, `sales-crm-service.ts`, `contact-sync-service.ts`, `sales-operations-service.ts`, `document-service.ts`, `hubspot-sales-sync-service.ts`, `email-service.ts`, `reconciliation.ts`, `prisma.ts`, `hubspot/oauth.ts`, `calendar-connections.ts`, `time-audit/route.ts`, `zoho/oauth.ts`, `member-service.ts`, `auth-service.ts`, `calendar-adapters.ts`, `lead-analysis-service.ts`, `twilio-gateway-test.cjs`, `zoho/client.ts`, `time-tracking-policy.ts`, `assertClientAccess`, `password-reset-service.ts`, `activecampaign/client.ts`, `sales-script-service.ts`, `communications/route.ts`, `withApiErrorHandling`, `time-tracking/route.ts`, `requests/route.ts`, `lead-scoring-config.ts`, `gemini-content.ts`?**
  _High betweenness centrality (0.057) - this node is a cross-community bridge._
- **Why does `prisma` connect `prisma.ts` to `active-time-tracking-test.cjs`, `integration-service.ts`, `prepareActiveClientSync`, `zoho-onboarding-test.cjs`, `calendar-provider-sync-test.cjs`, `calendly-event-types.ts`, `connection-requests.ts`, `auth-merge-integration-test.cjs`, `commission-reconciliation-test.cjs`, `admin-service.ts`, `password-reset-test.cjs`, `agent-sales-service.ts`, `sales-crm-service.ts`, `contact-sync-service.ts`, `sales-operations-service.ts`, `document-service.ts`, `hubspot-sales-sync-service.ts`, `email-service.ts`, `reconciliation.ts`, `hubspot/oauth.ts`, `gemini-content-test.cjs`, `calendar-connections.ts`, `app-error.ts`, `member-service.ts`, `auth-service.ts`, `lead-analysis-service.ts`, `twilio-gateway-test.cjs`, `zoho/client.ts`, `time-tracking-policy.ts`, `assertClientAccess`, `password-reset-service.ts`, `activecampaign/client.ts`, `gemini-analysis-test.cjs`, `sales-script-service.ts`, `communications/route.ts`, `time-tracking/route.ts`?**
  _High betweenness centrality (0.053) - this node is a cross-community bridge._
- **Why does `withApiErrorHandling()` connect `withApiErrorHandling` to `history/route.ts`, `success`, `integration-service.ts`, `prepareActiveClientSync`, `api-response.ts`, `request-context.ts`, `connection-requests.ts`, `contact-sync-service.ts`, `email-service.ts`, `reconciliation.ts`, `calendar-connections.ts`, `app-error.ts`, `time-audit/route.ts`, `member-service.ts`, `auth-service.ts`, `signUp`, `password-reset-service.ts`, `interactions/route.ts`, `companies/[id]/sync/route.ts`, `communications/route.ts`, `time-tracking/route.ts`, `identities/route.ts`, `requests/route.ts`, `companies/[id]/route.ts`?**
  _High betweenness centrality (0.051) - this node is a cross-community bridge._
- **What connects `docker-entrypoint.sh script`, `eslintConfig`, `nextConfig` to the rest of the system?**
  _843 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.08 - nodes in this community are weakly interconnected._
- **Should `compilerOptions` be split into smaller, more focused modules?**
  _Cohesion score 0.06666666666666667 - nodes in this community are weakly interconnected._
- **Should `devDependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.08695652173913043 - nodes in this community are weakly interconnected._