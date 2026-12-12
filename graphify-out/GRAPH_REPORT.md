# Graph Report - Multi-crm-orchestrator  (2026-12-12)

## Corpus Check
- 352 files · ~208,576 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 2201 nodes · 5595 edges · 122 communities (112 shown, 10 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 17 edges (avg confidence: 0.71)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `9edc761e`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- documents/page.tsx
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
- canonical.ts
- connection-requests.ts
- auth-merge-integration-test.cjs
- commission-reconciliation-test.cjs
- admin-service.ts
- password-reset-test.cjs
- agent-sales-service.ts
- closed-deal-commission-test.cjs
- contact-sync-service.ts
- AdminWorkspacePage.tsx
- phase10-system-test.cjs
- stage2-6-sales-crm-test.cjs
- readApiJson
- email-service.ts
- useClientAccount
- calendar/page.tsx
- sales-operations-service.ts
- prepareActiveClientSync
- time-audit/page.tsx
- hubspot-sales-sync-service.ts
- roles.ts
- Design System Master File
- time-audit-service.ts
- stage2-9-agent-clickup-sales-crm-test.cjs
- reconciliation.ts
- app-error.ts
- hubspot/oauth.ts
- gemini-content-test.cjs
- MultiCrmCard.tsx
- documentation/README.md
- [...path]/route.ts
- calendar-connections.ts
- scripts
- check-axel-deals.cjs
- signals/route.ts
- stage2-7-agency-client-crm-test.cjs
- api-response.ts
- Q: Trace the existing authentication, RBAC, route layouts, sidebar, and Admin-Agent workspace dependencies for the Stage 2 correction.
- zoho/oauth.ts
- client-directory-contacts.ts
- member-service.ts
- ActiveTimeController
- Current baseline and verification
- .next
- include
- Database reference
- google-oauth.ts
- calendar-types.ts
- Current architecture
- Module 6.8: calendar connections and meeting sync
- Local Docker workspace
- Project requirements and working memory
- package.json
- stage2-8-agency-hubspot-zoho-client-crm-test.cjs
- auth-service.ts
- gemini-analysis-test.cjs
- twilio-gateway-test.cjs
- zoho/client.ts
- time-tracking-policy.ts
- assertClientAccess
- PostgreSQL persistence audit
- calendar-oauth-pkce-test.cjs
- Zoho client connection invitations
- remove/route.ts
- ZohoConnectionRequests.tsx
- Authentication validation integration — 2026-10-07
- Commission reconciliation — modules 6.6 and the financial report portion of 6.7
- clickup/connect/route.ts
- Gemini sales content
- connect-zoho/page.tsx
- request-context.ts
- Documentation
- Q: what is after that which is currently missing also start that
- Q: whichever module is incomplete after this finishes start implementing that
- Q: yes i do want that
- integrations/route.ts
- browser-call/route.ts
- build_modules.py
- Automatic active work time — module 6.7
- lib
- client-directory-contacts.md
- lead-scoring-config.ts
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
10. `useClientAccount()` - 35 edges

## Surprising Connections (you probably didn't know these)
- `submit()` --indirect_call--> `token()`  [INFERRED]
  src/components/auth/PasswordRecoveryForm.tsx → scripts/calendar-provider-sync-test.cjs
- `main()` --indirect_call--> `email()`  [INFERRED]
  scripts/password-reset-test.cjs → src/lib/admin/admin-service.ts
- `track()` --calls--> `trackActiveTime()`  [EXTRACTED]
  scripts/active-time-tracking-test.cjs → src/lib/operations/time-tracking-service.ts
- `databaseChecks()` --calls--> `getAdminDashboard()`  [EXTRACTED]
  scripts/active-time-tracking-test.cjs → src/lib/admin/admin-service.ts
- `databaseChecks()` --calls--> `createManualTimeLog()`  [EXTRACTED]
  scripts/active-time-tracking-test.cjs → src/lib/operations/sales-operations-service.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Static Assets** — public_file_svg, public_globe_svg, public_next_svg, public_vercel_svg, public_window_svg [INFERRED 0.90]

## Communities (122 total, 10 thin omitted)

### Community 0 - "documents/page.tsx"
Cohesion: 0.08
Nodes (43): Analysis, Contact, CopilotPage(), EditableAnalysis, editableFrom(), Interaction, CommunicationIdentity, Contact (+35 more)

### Community 1 - "dependencies"
Cohesion: 0.08
Nodes (25): @google/genai, lucide-react, next, nodemailer, dependencies, @google/genai, lucide-react, next (+17 more)

### Community 2 - "compilerOptions"
Cohesion: 0.07
Nodes (29): compilerOptions, allowJs, baseUrl, esModuleInterop, incremental, isolatedModules, jsx, lib (+21 more)

### Community 3 - "ThemeContext.tsx"
Cohesion: 0.15
Nodes (10): geistMono, geistSans, metadata, ENTERPRISE_LIGHT_COLORS, THEME_PRESETS, ThemeColors, ThemeContext, ThemeContextType (+2 more)

### Community 4 - "devDependencies"
Cohesion: 0.09
Nodes (23): eslint, eslint-config-next, devDependencies, eslint, eslint-config-next, prisma, tailwindcss, @tailwindcss/postcss (+15 more)

### Community 5 - "hubspot/client.ts"
Cohesion: 0.05
Nodes (59): activeCampaignAdapter, ActiveCampaignConfig, activeCampaignHeaders(), confirmedActiveCampaignId(), createOrUpdateActiveCampaignRecord(), fetchActiveCampaignRecords(), getFixtureRecords(), resolveActiveCampaignCredentials() (+51 more)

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
Cohesion: 0.05
Nodes (60): GET(), POST(), dynamic, GET(), GET(), PATCH(), POST(), PATCH() (+52 more)

### Community 11 - "integration-service.ts"
Cohesion: 0.18
Nodes (25): GET(), GET(), GET(), requireElevated(), isAdminWorkspaceRole(), isAppError(), encryptedClickUpCredentialData(), HUBSPOT_CONTACT_SCOPES (+17 more)

### Community 12 - "validations.ts"
Cohesion: 0.10
Nodes (17): metadata, metadata, PasswordRecoveryForm(), acceptInviteSchema, createMemberSchema, emailValidator, forgotPasswordSchema, inviteMemberSchema (+9 more)

### Community 13 - "calendar-service.ts"
Cohesion: 0.23
Nodes (18): calendarAdapterFor(), AppointmentInput, AppointmentStatus, createAppointment(), date(), detectSchedulingIntent(), listCalendarWorkspace(), meetingTimeZone() (+10 more)

### Community 15 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, allowJs, baseUrl, esModuleInterop, incremental, isolatedModules, jsx, module (+8 more)

### Community 17 - "withApiErrorHandling"
Cohesion: 0.06
Nodes (45): dynamic, PATCH(), dynamic, GET(), POST(), dynamic, PATCH(), dynamic (+37 more)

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
Cohesion: 0.20
Nodes (24): GET(), calendarAccessToken(), calendarRequest(), calendlyEventTypes(), calendlyInviteePath(), calendlyResourcePath(), eventPayload(), origins (+16 more)

### Community 32 - "canonical.ts"
Cohesion: 0.14
Nodes (24): createDealHandoffFromAgencyDeal(), hubspotConnectionWhere(), SYNCABLE_CONNECTION_STATUSES, adapters, getIntegrationAdapter(), CanonicalContact, ClientRecordType, CrmConnectionSummary (+16 more)

### Community 33 - "connection-requests.ts"
Cohesion: 0.17
Nodes (25): POST(), dynamic, POST(), POST(), approveZohoRequest(), assertSameOrigin(), beginInvitedZohoOAuth(), createZohoInvitation() (+17 more)

### Community 34 - "auth-merge-integration-test.cjs"
Cohesion: 0.11
Nodes (22): assert, delivered, emails, fs, inputFor(), invitationFor(), { inviteMember, acceptMemberInvite, revokeMember }, main() (+14 more)

### Community 35 - "commission-reconciliation-test.cjs"
Cohesion: 0.08
Nodes (28): admin, adminExport, agentExport, assert, commissionApi, context, { createHash, randomUUID }, { csvCell } (+20 more)

### Community 36 - "admin-service.ts"
Cohesion: 0.13
Nodes (25): assert, {createManagedUser}, fs, {isValidEmail,isValidNewPassword}, main(), Module, path, pending (+17 more)

### Community 37 - "password-reset-test.cjs"
Cohesion: 0.15
Nodes (14): age(), assert, fs, { hashPassword, createSession, signIn }, main(), messages, Module, { NextRequest } (+6 more)

### Community 38 - "agent-sales-service.ts"
Cohesion: 0.07
Nodes (54): denied(), assert, clickup, fs, {getAgentDashboard}, {hashPassword,createSession}, main(), Module (+46 more)

### Community 39 - "closed-deal-commission-test.cjs"
Cohesion: 0.10
Nodes (21): admin, adminContext, assert, context, { createDealHandoffFromAgencyDeal, dispatchHandoffToClientCrm }, deal(), { ensureClosedDealCommission }, fs (+13 more)

### Community 40 - "contact-sync-service.ts"
Cohesion: 0.12
Nodes (25): dynamic, GET(), handleManualSync(), POST(), isClientAccessVerified(), markClientAccessVerified(), activeClientIntegrationWhere(), agencyIntegrationWhere() (+17 more)

### Community 41 - "AdminWorkspacePage.tsx"
Cohesion: 0.04
Nodes (33): AgentSale, ClickUpConnectionInfo, Commission, CommissionStatus, Contact, contactName(), dateTime(), LedgerEntry (+25 more)

### Community 42 - "phase10-system-test.cjs"
Cohesion: 0.10
Nodes (27): assert(), { createHash, randomBytes }, createStoredTestSession(), { encryptIntegrationSecret, decryptIntegrationSecret }, expectError(), expectSuccess(), { File }, fs (+19 more)

### Community 43 - "stage2-6-sales-crm-test.cjs"
Cohesion: 0.11
Nodes (17): assert(), calls, { encryptIntegrationSecret, decryptIntegrationSecret }, fs, ids, { listInteractions }, main(), Module (+9 more)

### Community 44 - "readApiJson"
Cohesion: 0.11
Nodes (22): assert, fs, main(), { readApiJson }, { streamJsonResponse }, ts, TwilioSetup(), labels (+14 more)

### Community 45 - "email-service.ts"
Cohesion: 0.22
Nodes (15): dynamic, POST(), resendOtpSchema, buildInviteEmailHtml(), buildOtpEmailHtml(), cooldown(), generate6DigitOtp(), PendingSignup (+7 more)

### Community 46 - "useClientAccount"
Cohesion: 0.14
Nodes (20): AgentLayout(), Dashboard, formatDate(), formatLabel(), HomeDashboard(), statusTone(), ClientAccountSwitcher(), ClientLayoutWrapper() (+12 more)

### Community 47 - "calendar/page.tsx"
Cohesion: 0.15
Nodes (20): addDays(), Appointment, blankForm(), CalendarPage(), Contact, contactName(), displayDateTime(), displayTime() (+12 more)

### Community 48 - "sales-operations-service.ts"
Cohesion: 0.22
Nodes (17): dynamic, GET(), cents(), commissionStatus(), contactFor(), contactSelection, createManualCommission(), createManualTimeLog() (+9 more)

### Community 49 - "prepareActiveClientSync"
Cohesion: 0.09
Nodes (52): main(), main(), listAiClientContacts(), requireAiClientContact(), ContentKind, generateGeminiContent(), GenerationInfo, guidance (+44 more)

### Community 50 - "time-audit/page.tsx"
Cohesion: 0.17
Nodes (14): money(), TimeAuditPage(), saveRate(), TimeReport, OperationsView(), TIME_LOG_UPDATED_EVENT, Contact, EditableLog (+6 more)

### Community 51 - "hubspot-sales-sync-service.ts"
Cohesion: 0.23
Nodes (19): activityDirection(), activityPlainText(), activityText(), applyContactAssociations(), CategoryCounts, clean(), Counts, dealStatus() (+11 more)

### Community 52 - "roles.ts"
Cohesion: 0.11
Nodes (20): AcceptInviteContent(), AdminLayout(), AuthLayout(), LoginContent(), adminNavGroups, AdminWorkspaceContext, AdminWorkspaceShell(), flatNavigation (+12 more)

### Community 53 - "Design System Master File"
Cohesion: 0.11
Nodes (17): Additional Forbidden Patterns, Anti-Patterns (Do NOT Use), Buttons, Cards, Color Palette, Component Specs, Design System Master File, Global Rules (+9 more)

### Community 54 - "time-audit-service.ts"
Cohesion: 0.40
Nodes (8): dynamic, GET(), agentOnly(), getTimeAudit(), saveHourlyRate(), timeAuditCsv(), effectiveTimeSeconds(), expectedHourlyPayCents()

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
Cohesion: 0.19
Nodes (18): dynamic, GET(), dynamic, GET(), dynamic, GET(), dynamic, GET() (+10 more)

### Community 57 - "app-error.ts"
Cohesion: 0.12
Nodes (22): admin(), GET(), POST(), AuditEvent, CalendarRequestError, browserVoiceConfiguration(), normalizePhone(), prepareBrowserCall() (+14 more)

### Community 58 - "hubspot/oauth.ts"
Cohesion: 0.24
Nodes (15): decryptIntegrationSecret(), encryptIntegrationSecret(), encryptionKey(), buildHubSpotAuthorizationUrl(), encryptedHubSpotCredentialData(), exchangeHubSpotAuthorizationCode(), getValidHubSpotAccessToken(), HUBSPOT_SALES_SCOPES (+7 more)

### Community 59 - "gemini-content-test.cjs"
Cohesion: 0.14
Nodes (13): assert, calls, documents, fs, {generateGeminiContent}, Module, pass(), path (+5 more)

### Community 60 - "MultiCrmCard.tsx"
Cohesion: 0.07
Nodes (32): ClientCrmPage(), DealHandoffTarget, TabType, formatDate(), IntegrationPayload, IntegrationsAppCenter(), statusTone(), AssessmentForm (+24 more)

### Community 61 - "documentation/README.md"
Cohesion: 0.23
Nodes (3): Email/password validation — 2026-10-07, Module 6.7: Time Audit and hourly pay, UI, Gemini and backend integration

### Community 62 - "[...path]/route.ts"
Cohesion: 0.25
Nodes (6): DELETE, dynamic, GET, PATCH, POST, PUT

### Community 63 - "calendar-connections.ts"
Cohesion: 0.23
Nodes (15): connect(), GET(), beginCalendarConnection(), completeCalendarConnection(), disconnectCalendar(), listCalendarConnections(), requireCalendarAgent(), calendarAuthorizationUrl() (+7 more)

### Community 64 - "scripts"
Cohesion: 0.08
Nodes (24): scripts, build, dev, lint, prebuild, start, test:auth-credentials, test:browser-call (+16 more)

### Community 65 - "check-axel-deals.cjs"
Cohesion: 0.25
Nodes (6): adapter, dotenv, path, prisma, { PrismaClient }, { PrismaPg }

### Community 66 - "signals/route.ts"
Cohesion: 0.16
Nodes (15): assert, context, fs, main(), Module, { parseSchedulingAnalysis, analyzeSchedulingTranscript }, path, persisted (+7 more)

### Community 67 - "stage2-7-agency-client-crm-test.cjs"
Cohesion: 0.12
Nodes (17): { activeCampaignAdapter }, { agencyIntegrationWhere, clientIntegrationWhere }, assert(), { createDealHandoffFromAgencyDeal, dispatchHandoffToClientCrm, retryDealHandoff, listDealHandoffs }, { encryptIntegrationSecret, decryptIntegrationSecret }, { fetchActiveCampaignRecords }, fs, { getActiveClientContacts } (+9 more)

### Community 68 - "api-response.ts"
Cohesion: 0.09
Nodes (14): POST(), dynamic, POST(), dynamic, POST(), dynamic, POST(), dynamic (+6 more)

### Community 69 - "Q: Trace the existing authentication, RBAC, route layouts, sidebar, and Admin-Agent workspace dependencies for the Stage 2 correction."
Cohesion: 0.40
Nodes (4): Answer, Outcome, Q: Trace the existing authentication, RBAC, route layouts, sidebar, and Admin-Agent workspace dependencies for the Stage 2 correction., Source Nodes

### Community 70 - "zoho/oauth.ts"
Cohesion: 0.31
Nodes (12): stageZohoConsent(), accountsForApi(), verifyZohoIdentity(), ZOHO_REGIONS, zohoOrigin(), buildZohoAuthorizationUrl(), encryptedZohoCredentialData(), exchangeZohoAuthorizationCode() (+4 more)

### Community 71 - "client-directory-contacts.ts"
Cohesion: 0.23
Nodes (10): listClientDirectoryContacts(), ClientAccountTarget, ContactCandidate, doesContactMatchClient(), MatchResult, normalizeCompanyName(), ClientCrmRecordSummary, getActiveClientContacts() (+2 more)

### Community 72 - "member-service.ts"
Cohesion: 0.27
Nodes (15): RecoveryForm(), submit(), hashPassword(), invalidLink(), requestPasswordReset(), resetPassword(), formatZodError(), generateCryptoToken() (+7 more)

### Community 74 - "Current baseline and verification"
Cohesion: 0.17
Nodes (12): Alignment audit: modules 6.1–6.9, Authentication requirements still open, Calendly OAuth PKCE, 2026-11-10, Completion discipline, Copilot Gemini failures and loading, 2026-11-15, Corrected historical findings, Current baseline and verification, Gemini sales content, 2026-10-24 (+4 more)

### Community 75 - ".next"
Cohesion: 0.14
Nodes (7): nextConfig, .next, metadata, metadata, sections, metadata, sections

### Community 76 - "include"
Cohesion: 0.20
Nodes (9): exclude, include, **/*.mts, .next/dev/types/**/*.ts, next-env.d.ts, .next/types/**/*.ts, node_modules, **/*.ts (+1 more)

### Community 77 - "Database reference"
Cohesion: 0.22
Nodes (9): All foreign keys, All indexes, Database reference, Design and implementation, Enum types, Migration history, Primary, unique and check constraints, Table inventory (+1 more)

### Community 78 - "google-oauth.ts"
Cohesion: 0.10
Nodes (35): dynamic, errorRedirect(), GET(), dynamic, GET(), POST(), dynamic, GET() (+27 more)

### Community 79 - "calendar-types.ts"
Cohesion: 0.17
Nodes (10): BookingFields, adapters, CalendarAdapter, CalendarAdapterInput, CalendarAdapterResult, mockCalendarAdapter, CalendarConnectionSummary, CalendlyEventType (+2 more)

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

### Community 86 - "auth-service.ts"
Cohesion: 0.32
Nodes (12): createSession(), duplicateEmail(), findAuthenticatedUser(), findAuthenticatedUserWithClientAccess(), normalizeEmail(), scrypt, signIn(), toAuthenticatedUser() (+4 more)

### Community 87 - "gemini-analysis-test.cjs"
Cohesion: 0.18
Nodes (10): assert, { createLeadAnalysis, updateLeadAnalysis, leadAnalysisFailure, withGeminiCapacityRetry }, fs, Module, path, { prisma }, root, sdk (+2 more)

### Community 88 - "twilio-gateway-test.cjs"
Cohesion: 0.08
Nodes (36): adminRoute, assert, browserRoute, { createHash }, { dispatchCommunication }, fs, main(), Module (+28 more)

### Community 89 - "zoho/client.ts"
Cohesion: 0.21
Nodes (15): createOrUpdateZohoRecord(), fetchZohoModule(), fetchZohoRecords(), getZohoFixtureRecords(), objectValue(), providerRecordId(), textValue(), ZohoAuthContext (+7 more)

### Community 90 - "time-tracking-policy.ts"
Cohesion: 0.20
Nodes (17): dynamic, POST(), ActiveTimeState, ControllerOptions, summarizeTime(), TIME_HEARTBEAT_MS, TIME_IDLE_MS, TIME_MAX_GAP_MS (+9 more)

### Community 91 - "assertClientAccess"
Cohesion: 0.25
Nodes (19): assertClientAccess(), ClientCrmOutboundStatus, formatClientCrmRecord(), listClientCrmRecords(), syncClientCrm(), updateClientCrmRecord(), assertClientMutationTarget(), ClientCrmProvider (+11 more)

### Community 92 - "PostgreSQL persistence audit"
Cohesion: 0.33
Nodes (6): Conclusion and limits, Concrete gaps and qualifications, Database verification, PostgreSQL persistence audit, Recommended next work, Saved records at the audit snapshot

### Community 93 - "calendar-oauth-pkce-test.cjs"
Cohesion: 0.14
Nodes (13): assert, { beginCalendarConnection, completeCalendarConnection }, connections, { createHash, randomBytes }, { decryptIntegrationSecret }, exchanges, fs, Module (+5 more)

### Community 94 - "Zoho client connection invitations"
Cohesion: 0.33
Nodes (6): Boundaries and recovery, Removing unwanted managed connections, Setup, Use the workflow, Verification, Zoho client connection invitations

### Community 95 - "remove/route.ts"
Cohesion: 0.20
Nodes (9): POST(), POST(), POST(), DELETE(), POST(), disconnectIntegration(), getAuthorizedConnection(), removeIntegration() (+1 more)

### Community 96 - "ZohoConnectionRequests.tsx"
Cohesion: 0.25
Nodes (5): ConnectionRequest, Data, statusLabels, ZohoConnectionRequests(), action()

### Community 97 - "Authentication validation integration — 2026-10-07"
Cohesion: 0.40
Nodes (5): Authentication validation integration — 2026-10-07, Combined behavior, Email configuration, Remaining product requirements, Validation

### Community 100 - "Commission reconciliation — modules 6.6 and the financial report portion of 6.7"
Cohesion: 0.40
Nodes (5): Accounting rules, Checks, Commission reconciliation — modules 6.6 and the financial report portion of 6.7, Remaining scope, Where to use it

### Community 101 - "clickup/connect/route.ts"
Cohesion: 0.70
Nodes (4): GET(), POST(), beginClickUpOAuth(), connectClickUp()

### Community 102 - "Gemini sales content"
Cohesion: 0.40
Nodes (5): Document scope fixes — 2026-11-15, Fallback and manual work, Gemini sales content, Setup and use, Verification and remaining work

### Community 104 - "request-context.ts"
Cohesion: 0.11
Nodes (13): dynamic, POST(), dynamic, GET(), dynamic, PATCH(), PATCH(), POST() (+5 more)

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

### Community 112 - "browser-call/route.ts"
Cohesion: 0.50
Nodes (4): DELETE(), POST(), runtime, cancelPreparedBrowserCall()

### Community 114 - "build_modules.py"
Cohesion: 0.70
Nodes (4): cell_text(), configure_table(), module_table(), prevent_split()

### Community 115 - "Automatic active work time — module 6.7"
Cohesion: 0.50
Nodes (4): Automatic active work time — module 6.7, Local setup and validation, Tracking rules, Where it appears

### Community 118 - "lib"
Cohesion: 0.50
Nodes (4): lib, dom, dom.iterable, esnext

### Community 122 - "lead-scoring-config.ts"
Cohesion: 0.21
Nodes (13): Summary, ClientScoringRulesEditor(), Props, AdminDashboardData, AdminRole, DEFAULT_INTENT_KEYWORDS, DEFAULT_LEAD_SCORING_CONFIG, DEFAULT_OBJECTION_KEYWORDS (+5 more)

## Knowledge Gaps
- **869 isolated node(s):** `docker-entrypoint.sh script`, `eslintConfig`, `nextConfig`, `name`, `version` (+864 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **10 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `AppError` connect `app-error.ts` to `hubspot/client.ts`, `success`, `integration-service.ts`, `calendar-service.ts`, `withApiErrorHandling`, `calendly-event-types.ts`, `canonical.ts`, `connection-requests.ts`, `admin-service.ts`, `agent-sales-service.ts`, `contact-sync-service.ts`, `email-service.ts`, `sales-operations-service.ts`, `prepareActiveClientSync`, `hubspot-sales-sync-service.ts`, `time-audit-service.ts`, `reconciliation.ts`, `hubspot/oauth.ts`, `calendar-connections.ts`, `signals/route.ts`, `zoho/oauth.ts`, `client-directory-contacts.ts`, `member-service.ts`, `google-oauth.ts`, `calendar-types.ts`, `auth-service.ts`, `zoho/client.ts`, `time-tracking-policy.ts`, `assertClientAccess`, `request-context.ts`, `lead-scoring-config.ts`?**
  _High betweenness centrality (0.057) - this node is a cross-community bridge._
- **Why does `prisma` connect `app-error.ts` to `hubspot/client.ts`, `active-time-tracking-test.cjs`, `integration-service.ts`, `calendar-service.ts`, `zoho-onboarding-test.cjs`, `calendar-provider-sync-test.cjs`, `calendly-event-types.ts`, `canonical.ts`, `connection-requests.ts`, `auth-merge-integration-test.cjs`, `commission-reconciliation-test.cjs`, `admin-service.ts`, `password-reset-test.cjs`, `agent-sales-service.ts`, `closed-deal-commission-test.cjs`, `contact-sync-service.ts`, `email-service.ts`, `sales-operations-service.ts`, `prepareActiveClientSync`, `hubspot-sales-sync-service.ts`, `time-audit-service.ts`, `hubspot/oauth.ts`, `gemini-content-test.cjs`, `calendar-connections.ts`, `signals/route.ts`, `client-directory-contacts.ts`, `member-service.ts`, `google-oauth.ts`, `auth-service.ts`, `gemini-analysis-test.cjs`, `twilio-gateway-test.cjs`, `zoho/client.ts`, `time-tracking-policy.ts`, `assertClientAccess`?**
  _High betweenness centrality (0.052) - this node is a cross-community bridge._
- **Why does `withApiErrorHandling()` connect `withApiErrorHandling` to `success`, `integration-service.ts`, `calendly-event-types.ts`, `connection-requests.ts`, `contact-sync-service.ts`, `email-service.ts`, `sales-operations-service.ts`, `time-audit-service.ts`, `reconciliation.ts`, `app-error.ts`, `calendar-connections.ts`, `signals/route.ts`, `api-response.ts`, `google-oauth.ts`, `time-tracking-policy.ts`, `remove/route.ts`, `clickup/connect/route.ts`, `request-context.ts`, `integrations/route.ts`, `browser-call/route.ts`?**
  _High betweenness centrality (0.049) - this node is a cross-community bridge._
- **What connects `docker-entrypoint.sh script`, `eslintConfig`, `nextConfig` to the rest of the system?**
  _869 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `documents/page.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.07764705882352942 - nodes in this community are weakly interconnected._
- **Should `dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.08 - nodes in this community are weakly interconnected._
- **Should `compilerOptions` be split into smaller, more focused modules?**
  _Cohesion score 0.06666666666666667 - nodes in this community are weakly interconnected._