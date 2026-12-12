# Graph Report - Multi-crm-orchestrator  (2026-12-12)

## Corpus Check
- 355 files · ~212,370 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 2215 nodes · 5668 edges · 111 communities (104 shown, 7 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 17 edges (avg confidence: 0.71)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `68f027a5`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- documents/page.tsx
- dependencies
- compilerOptions
- useClientAccount
- devDependencies
- contact-sync-service.ts
- crm-boundary-safety-test.cjs
- Design Audit
- Every table and column
- active-time-tracking-test.cjs
- withApiErrorHandling
- integration-service.ts
- validations.ts
- calendar-service.ts
- eslint.config.mjs
- compilerOptions
- postcss.config.mjs
- success
- browser-call-controller-test.cjs
- zoho-onboarding-test.cjs
- Network Background Image
- calendar-provider-sync-test.cjs
- calendly-event-types.ts
- sales-script-service.ts
- connection-requests.ts
- auth-merge-integration-test.cjs
- admin-service.ts
- auth-credentials-test.cjs
- hubspot-sales-sync-service.ts
- clickup/client.ts
- sales-crm-service.ts
- request-context.ts
- AdminWorkspacePage.tsx
- phase10-system-test.cjs
- stage2-6-sales-crm-test.cjs
- readApiJson
- assertClientAccess
- ThemeContext.tsx
- calendar/page.tsx
- member-service.ts
- document-service.ts
- time-tracking-policy.ts
- requireAdmin
- google-oauth.ts
- Design System Master File
- listAiClientContacts
- stage2-9-agent-clickup-sales-crm-test.cjs
- agent-sales/route.ts
- app-error.ts
- email-service.ts
- activecampaign/client.ts
- DesignSystem.tsx
- documentation/README.md
- [...path]/route.ts
- calendar-connections.ts
- scripts
- check-axel-deals.cjs
- scheduling-analysis-test.cjs
- stage2-7-agency-client-crm-test.cjs
- client-crm/page.tsx
- Q: Trace the existing authentication, RBAC, route layouts, sidebar, and Admin-Agent workspace dependencies for the Stage 2 correction.
- zoho/oauth.ts
- time-tracking/route.ts
- password-reset-test.cjs
- copilot-stream-test.cjs
- Current baseline and verification
- signUp
- interactions/route.ts
- Database reference
- invitations/[id]/route.ts
- Current architecture
- Module 6.8: calendar connections and meeting sync
- Local Docker workspace
- Project requirements and working memory
- package.json
- stage2-8-agency-hubspot-zoho-client-crm-test.cjs
- lead-analysis-service.ts
- twilio-gateway-test.cjs
- zoho/client.ts
- time-tracking-service.ts
- PostgreSQL persistence audit
- calendar-oauth-pkce-test.cjs
- Zoho client connection invitations
- members/route.ts
- Authentication validation integration — 2026-10-07
- Commission reconciliation — modules 6.6 and the financial report portion of 6.7
- Gemini sales content
- Documentation
- Q: what is after that which is currently missing also start that
- Q: whichever module is incomplete after this finishes start implementing that
- Q: yes i do want that
- build_modules.py
- Automatic active work time — module 6.7
- client-directory-contacts.md
- docker-entrypoint.sh
- calendar-scheduling-signals.md
- Twilio gateway (6.2 / 6.3)

## God Nodes (most connected - your core abstractions)
1. `withApiErrorHandling()` - 209 edges
2. `success()` - 165 edges
3. `requireRequestContext()` - 106 edges
4. `requireAuthenticatedUser()` - 93 edges
5. `AppError` - 77 edges
6. `prepareActiveClientSync()` - 58 edges
7. `prisma` - 54 edges
8. `Every table and column` - 42 edges
9. `recordAuditEvent()` - 40 edges
10. `useClientAccount()` - 37 edges

## Surprising Connections (you probably didn't know these)
- `track()` --calls--> `trackActiveTime()`  [EXTRACTED]
  scripts/active-time-tracking-test.cjs → src/lib/operations/time-tracking-service.ts
- `databaseChecks()` --calls--> `getAdminDashboard()`  [EXTRACTED]
  scripts/active-time-tracking-test.cjs → src/lib/admin/admin-service.ts
- `databaseChecks()` --calls--> `listSalesOperations()`  [EXTRACTED]
  scripts/active-time-tracking-test.cjs → src/lib/operations/sales-operations-service.ts
- `databaseChecks()` --calls--> `getTimeAudit()`  [EXTRACTED]
  scripts/active-time-tracking-test.cjs → src/lib/operations/time-audit-service.ts
- `databaseChecks()` --calls--> `saveHourlyRate()`  [EXTRACTED]
  scripts/active-time-tracking-test.cjs → src/lib/operations/time-audit-service.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Static Assets** — public_file_svg, public_globe_svg, public_next_svg, public_vercel_svg, public_window_svg [INFERRED 0.90]

## Communities (111 total, 7 thin omitted)

### Community 0 - "documents/page.tsx"
Cohesion: 0.12
Nodes (23): Analysis, blankForm(), CallContext, Contact, contactName(), Deal, DocumentRecord, DocumentSource (+15 more)

### Community 1 - "dependencies"
Cohesion: 0.08
Nodes (25): @google/genai, lucide-react, next, nodemailer, dependencies, @google/genai, lucide-react, next (+17 more)

### Community 2 - "compilerOptions"
Cohesion: 0.07
Nodes (29): compilerOptions, allowJs, baseUrl, esModuleInterop, incremental, isolatedModules, jsx, lib (+21 more)

### Community 3 - "useClientAccount"
Cohesion: 0.08
Nodes (44): Analysis, Contact, CopilotPage(), EditableAnalysis, editableFrom(), Interaction, CommunicationIdentity, Contact (+36 more)

### Community 4 - "devDependencies"
Cohesion: 0.09
Nodes (23): eslint, eslint-config-next, devDependencies, eslint, eslint-config-next, prisma, tailwindcss, @tailwindcss/postcss (+15 more)

### Community 5 - "contact-sync-service.ts"
Cohesion: 0.05
Nodes (62): activeCampaignAdapter, clickUpAdapter, activeClientIntegrationWhere(), hubSpotContactAdapter, associationIds(), createHubSpotDeal(), fetchAllObjects(), fetchAllOwners() (+54 more)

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
Cohesion: 0.07
Nodes (49): { ActiveTimeController }, admin, assert, auditApi, base, browserChecks(), browserFixture(), context (+41 more)

### Community 10 - "withApiErrorHandling"
Cohesion: 0.07
Nodes (39): GET(), PATCH(), POST(), PATCH(), POST(), dynamic, GET(), POST() (+31 more)

### Community 11 - "integration-service.ts"
Cohesion: 0.12
Nodes (38): GET(), GET(), GET(), isAdminWorkspaceRole(), isAppError(), encryptedClickUpCredentialData(), buildHubSpotAuthorizationUrl(), encryptedHubSpotCredentialData() (+30 more)

### Community 12 - "validations.ts"
Cohesion: 0.10
Nodes (17): metadata, metadata, PasswordRecoveryForm(), acceptInviteSchema, createMemberSchema, emailValidator, forgotPasswordSchema, inviteMemberSchema (+9 more)

### Community 13 - "calendar-service.ts"
Cohesion: 0.21
Nodes (19): calendarAdapterFor(), calendarAccessToken(), AppointmentInput, AppointmentStatus, createAppointment(), date(), detectSchedulingIntent(), listCalendarWorkspace() (+11 more)

### Community 15 - "compilerOptions"
Cohesion: 0.04
Nodes (38): nextConfig, .next, metadata, metadata, metadata, sections, metadata, sections (+30 more)

### Community 17 - "success"
Cohesion: 0.07
Nodes (47): dynamic, PATCH(), dynamic, GET(), POST(), dynamic, PATCH(), dynamic (+39 more)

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
Cohesion: 0.18
Nodes (24): GET(), calendarRequest(), CalendarRequestError, calendlyEventTypes(), calendlyInviteePath(), calendlyResourcePath(), eventPayload(), origins (+16 more)

### Community 32 - "sales-script-service.ts"
Cohesion: 0.13
Nodes (20): dynamic, POST(), dynamic, PATCH(), dynamic, GET(), POST(), dynamic (+12 more)

### Community 33 - "connection-requests.ts"
Cohesion: 0.19
Nodes (23): POST(), POST(), appOrigin(), approveZohoRequest(), assertSameOrigin(), beginInvitedZohoOAuth(), createZohoInvitation(), currentConnection() (+15 more)

### Community 34 - "auth-merge-integration-test.cjs"
Cohesion: 0.10
Nodes (23): assert, delivered, emails, fs, inputFor(), invitationFor(), { inviteMember, acceptMemberInvite, revokeMember }, main() (+15 more)

### Community 35 - "admin-service.ts"
Cohesion: 0.07
Nodes (51): admin, adminExport, agentExport, assert, commissionApi, context, { createHash, randomUUID }, { csvCell } (+43 more)

### Community 36 - "auth-credentials-test.cjs"
Cohesion: 0.14
Nodes (19): assert, {createManagedUser}, fs, {isValidEmail,isValidNewPassword}, main(), Module, path, pending (+11 more)

### Community 37 - "hubspot-sales-sync-service.ts"
Cohesion: 0.20
Nodes (21): activityDirection(), activityPlainText(), activityText(), applyContactAssociations(), CategoryCounts, clean(), Counts, dealStatus() (+13 more)

### Community 38 - "clickup/client.ts"
Cohesion: 0.07
Nodes (49): denied(), assert, clickup, fs, {getAgentDashboard}, {hashPassword,createSession}, main(), Module (+41 more)

### Community 39 - "sales-crm-service.ts"
Cohesion: 0.10
Nodes (42): admin, adminContext, assert, context, { createDealHandoffFromAgencyDeal, dispatchHandoffToClientCrm }, deal(), { ensureClosedDealCommission }, fs (+34 more)

### Community 40 - "request-context.ts"
Cohesion: 0.10
Nodes (24): dynamic, GET(), dynamic, POST(), dynamic, GET(), handleManualSync(), POST() (+16 more)

### Community 41 - "AdminWorkspacePage.tsx"
Cohesion: 0.04
Nodes (40): AgentSale, ClickUpConnectionInfo, Commission, CommissionStatus, Contact, contactName(), dateTime(), LedgerEntry (+32 more)

### Community 42 - "phase10-system-test.cjs"
Cohesion: 0.10
Nodes (27): assert(), { createHash, randomBytes }, createStoredTestSession(), { encryptIntegrationSecret, decryptIntegrationSecret }, expectError(), expectSuccess(), { File }, fs (+19 more)

### Community 43 - "stage2-6-sales-crm-test.cjs"
Cohesion: 0.11
Nodes (17): assert(), calls, { encryptIntegrationSecret, decryptIntegrationSecret }, fs, ids, { listInteractions }, main(), Module (+9 more)

### Community 44 - "readApiJson"
Cohesion: 0.09
Nodes (26): connectionTone(), formatDate(), IntegrationPayload, IntegrationsAppCenter(), AdminIntegrationManager(), TwilioSetup(), ConnectionRequest, Data (+18 more)

### Community 45 - "assertClientAccess"
Cohesion: 0.20
Nodes (16): dynamic, POST(), assertClientAccess(), ClientCrmOutboundStatus, formatClientCrmRecord(), listClientCrmRecords(), syncClientCrm(), updateClientCrmRecord() (+8 more)

### Community 46 - "ThemeContext.tsx"
Cohesion: 0.15
Nodes (12): geistMono, geistSans, metadata, LINEAR_DARK_COLORS, readStoredTheme(), SWISS_LIGHT_COLORS, THEME_PRESETS, ThemeColors (+4 more)

### Community 47 - "calendar/page.tsx"
Cohesion: 0.08
Nodes (33): addDays(), Appointment, blankForm(), CalendarPage(), Contact, contactName(), displayDateTime(), displayTime() (+25 more)

### Community 48 - "member-service.ts"
Cohesion: 0.19
Nodes (15): dynamic, GET(), POST(), dynamic, POST(), DELETE(), dynamic, generateCryptoToken() (+7 more)

### Community 49 - "document-service.ts"
Cohesion: 0.12
Nodes (25): POST(), GET(), PATCH(), dynamic, GET(), POST(), dynamic, POST() (+17 more)

### Community 50 - "time-tracking-policy.ts"
Cohesion: 0.15
Nodes (14): ActiveTimeTracker(), Contact, EditableLog, localDate(), TimeLedgerEditor(), ActiveTimeController, ActiveTimeState, ControllerOptions (+6 more)

### Community 51 - "requireAdmin"
Cohesion: 0.47
Nodes (6): createManagedClient(), requireAdmin(), text(), updateAssignmentCommissionRate(), updateManagedClient(), updateManagedUser()

### Community 52 - "google-oauth.ts"
Cohesion: 0.06
Nodes (56): AcceptInviteContent(), AdminLayout(), dynamic, errorRedirect(), GET(), dynamic, GET(), POST() (+48 more)

### Community 53 - "Design System Master File"
Cohesion: 0.11
Nodes (17): Additional Forbidden Patterns, Anti-Patterns (Do NOT Use), Buttons, Cards, Color Palette, Component Specs, Design System Master File, Global Rules (+9 more)

### Community 54 - "listAiClientContacts"
Cohesion: 0.17
Nodes (14): main(), dynamic, GET(), dynamic, PATCH(), dynamic, GET(), POST() (+6 more)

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

### Community 56 - "agent-sales/route.ts"
Cohesion: 0.12
Nodes (17): dynamic, GET(), dynamic, GET(), GET(), POST(), dynamic, GET() (+9 more)

### Community 57 - "app-error.ts"
Cohesion: 0.08
Nodes (38): admin(), GET(), POST(), AuditEvent, scrypt, verifyPassword(), EMAIL_REQUIREMENTS, SchedulingAnalysis (+30 more)

### Community 58 - "email-service.ts"
Cohesion: 0.22
Nodes (15): dynamic, POST(), resendOtpSchema, buildInviteEmailHtml(), buildOtpEmailHtml(), cooldown(), generate6DigitOtp(), PendingSignup (+7 more)

### Community 59 - "activecampaign/client.ts"
Cohesion: 0.23
Nodes (14): ActiveCampaignConfig, activeCampaignHeaders(), confirmedActiveCampaignId(), createOrUpdateActiveCampaignRecord(), fetchActiveCampaignRecords(), getFixtureRecords(), resolveActiveCampaignCredentials(), syncHandoffToActiveCampaign() (+6 more)

### Community 60 - "DesignSystem.tsx"
Cohesion: 0.09
Nodes (30): AssessmentForm, CompanyForm, DealForm, Lead, LeadsPage(), PersistedContact, PersistedLeadAnalysis, money() (+22 more)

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

### Community 66 - "scheduling-analysis-test.cjs"
Cohesion: 0.16
Nodes (14): assert, context, fs, main(), Module, { parseSchedulingAnalysis, analyzeSchedulingTranscript }, path, persisted (+6 more)

### Community 67 - "stage2-7-agency-client-crm-test.cjs"
Cohesion: 0.12
Nodes (17): { activeCampaignAdapter }, { agencyIntegrationWhere, clientIntegrationWhere }, assert(), { createDealHandoffFromAgencyDeal, dispatchHandoffToClientCrm, retryDealHandoff, listDealHandoffs }, { encryptIntegrationSecret, decryptIntegrationSecret }, { fetchActiveCampaignRecords }, fs, { getActiveClientContacts } (+9 more)

### Community 68 - "client-crm/page.tsx"
Cohesion: 0.22
Nodes (7): ClientCrmPage(), DealHandoffTarget, TabType, MultiCrmCard(), MultiCrmCardProps, MultiCrmTag(), MultiCrmTagVariant

### Community 69 - "Q: Trace the existing authentication, RBAC, route layouts, sidebar, and Admin-Agent workspace dependencies for the Stage 2 correction."
Cohesion: 0.40
Nodes (4): Answer, Outcome, Q: Trace the existing authentication, RBAC, route layouts, sidebar, and Admin-Agent workspace dependencies for the Stage 2 correction., Source Nodes

### Community 70 - "zoho/oauth.ts"
Cohesion: 0.28
Nodes (13): stageZohoConsent(), accountsForApi(), verifyZohoIdentity(), ZOHO_REGIONS, zohoOrigin(), buildZohoAuthorizationUrl(), encryptedZohoCredentialData(), exchangeZohoAuthorizationCode() (+5 more)

### Community 71 - "time-tracking/route.ts"
Cohesion: 0.50
Nodes (4): dynamic, GET(), POST(), parseTrackingInput()

### Community 72 - "password-reset-test.cjs"
Cohesion: 0.12
Nodes (24): token(), age(), assert, fs, { hashPassword, createSession, signIn }, main(), messages, Module (+16 more)

### Community 73 - "copilot-stream-test.cjs"
Cohesion: 0.28
Nodes (7): assert, fs, main(), { readApiJson }, { streamJsonResponse }, ts, streamJsonResponse()

### Community 74 - "Current baseline and verification"
Cohesion: 0.17
Nodes (12): Alignment audit: modules 6.1–6.9, Authentication requirements still open, Calendly OAuth PKCE, 2026-11-10, Completion discipline, Copilot Gemini failures and loading, 2026-11-15, Corrected historical findings, Current baseline and verification, Gemini sales content, 2026-10-24 (+4 more)

### Community 75 - "signUp"
Cohesion: 0.38
Nodes (5): dynamic, POST(), dynamic, POST(), signUp()

### Community 76 - "interactions/route.ts"
Cohesion: 0.47
Nodes (5): dynamic, GET(), POST(), createManualInteraction(), listInteractions()

### Community 77 - "Database reference"
Cohesion: 0.22
Nodes (9): All foreign keys, All indexes, Database reference, Design and implementation, Enum types, Migration history, Primary, unique and check constraints, Table inventory (+1 more)

### Community 78 - "invitations/[id]/route.ts"
Cohesion: 0.67
Nodes (3): DELETE(), dynamic, revokeInvitation()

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
Cohesion: 0.05
Nodes (48): assert, { createLeadAnalysis, updateLeadAnalysis, leadAnalysisFailure, withGeminiCapacityRetry }, fs, Module, path, { prisma }, root, sdk (+40 more)

### Community 88 - "twilio-gateway-test.cjs"
Cohesion: 0.08
Nodes (37): adminRoute, assert, browserRoute, { createHash }, { dispatchCommunication }, fs, main(), Module (+29 more)

### Community 89 - "zoho/client.ts"
Cohesion: 0.18
Nodes (20): decryptIntegrationSecret(), encryptIntegrationSecret(), encryptionKey(), createOrUpdateZohoRecord(), fetchZohoModule(), fetchZohoRecords(), getZohoFixtureRecords(), objectValue() (+12 more)

### Community 90 - "time-tracking-service.ts"
Cohesion: 0.52
Nodes (6): TIME_MAX_GAP_MS, accessibleClient(), createSegment(), creditInterval(), snapshot(), trackActiveTime()

### Community 92 - "PostgreSQL persistence audit"
Cohesion: 0.33
Nodes (6): Conclusion and limits, Concrete gaps and qualifications, Database verification, PostgreSQL persistence audit, Recommended next work, Saved records at the audit snapshot

### Community 93 - "calendar-oauth-pkce-test.cjs"
Cohesion: 0.14
Nodes (13): assert, { beginCalendarConnection, completeCalendarConnection }, connections, { createHash, randomBytes }, { decryptIntegrationSecret }, exchanges, fs, Module (+5 more)

### Community 94 - "Zoho client connection invitations"
Cohesion: 0.33
Nodes (6): Boundaries and recovery, Removing unwanted managed connections, Setup, Use the workflow, Verification, Zoho client connection invitations

### Community 95 - "members/route.ts"
Cohesion: 0.50
Nodes (4): dynamic, GET(), POST(), listOrganizationMembers()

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

### Community 114 - "build_modules.py"
Cohesion: 0.70
Nodes (4): cell_text(), configure_table(), module_table(), prevent_split()

### Community 115 - "Automatic active work time — module 6.7"
Cohesion: 0.50
Nodes (4): Automatic active work time — module 6.7, Local setup and validation, Tracking rules, Where it appears

## Knowledge Gaps
- **873 isolated node(s):** `docker-entrypoint.sh script`, `eslintConfig`, `nextConfig`, `name`, `version` (+868 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `AppError` connect `app-error.ts` to `contact-sync-service.ts`, `active-time-tracking-test.cjs`, `withApiErrorHandling`, `integration-service.ts`, `calendar-service.ts`, `success`, `calendly-event-types.ts`, `sales-script-service.ts`, `connection-requests.ts`, `admin-service.ts`, `hubspot-sales-sync-service.ts`, `clickup/client.ts`, `sales-crm-service.ts`, `request-context.ts`, `assertClientAccess`, `calendar/page.tsx`, `member-service.ts`, `document-service.ts`, `google-oauth.ts`, `agent-sales/route.ts`, `email-service.ts`, `activecampaign/client.ts`, `calendar-connections.ts`, `zoho/oauth.ts`, `time-tracking/route.ts`, `password-reset-test.cjs`, `lead-analysis-service.ts`, `zoho/client.ts`, `time-tracking-service.ts`?**
  _High betweenness centrality (0.055) - this node is a cross-community bridge._
- **Why does `withApiErrorHandling()` connect `withApiErrorHandling` to `integration-service.ts`, `success`, `calendly-event-types.ts`, `sales-script-service.ts`, `connection-requests.ts`, `auth-merge-integration-test.cjs`, `admin-service.ts`, `request-context.ts`, `assertClientAccess`, `member-service.ts`, `document-service.ts`, `google-oauth.ts`, `listAiClientContacts`, `agent-sales/route.ts`, `app-error.ts`, `email-service.ts`, `calendar-connections.ts`, `scheduling-analysis-test.cjs`, `time-tracking/route.ts`, `password-reset-test.cjs`, `signUp`, `interactions/route.ts`, `invitations/[id]/route.ts`, `members/route.ts`?**
  _High betweenness centrality (0.050) - this node is a cross-community bridge._
- **Why does `prisma` connect `app-error.ts` to `contact-sync-service.ts`, `active-time-tracking-test.cjs`, `integration-service.ts`, `calendar-service.ts`, `zoho-onboarding-test.cjs`, `calendar-provider-sync-test.cjs`, `calendly-event-types.ts`, `sales-script-service.ts`, `connection-requests.ts`, `auth-merge-integration-test.cjs`, `admin-service.ts`, `hubspot-sales-sync-service.ts`, `clickup/client.ts`, `sales-crm-service.ts`, `assertClientAccess`, `member-service.ts`, `document-service.ts`, `google-oauth.ts`, `email-service.ts`, `activecampaign/client.ts`, `calendar-connections.ts`, `time-tracking/route.ts`, `password-reset-test.cjs`, `lead-analysis-service.ts`, `twilio-gateway-test.cjs`, `zoho/client.ts`, `time-tracking-service.ts`?**
  _High betweenness centrality (0.050) - this node is a cross-community bridge._
- **What connects `docker-entrypoint.sh script`, `eslintConfig`, `nextConfig` to the rest of the system?**
  _873 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `documents/page.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.12 - nodes in this community are weakly interconnected._
- **Should `dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.08 - nodes in this community are weakly interconnected._
- **Should `compilerOptions` be split into smaller, more focused modules?**
  _Cohesion score 0.06666666666666667 - nodes in this community are weakly interconnected._