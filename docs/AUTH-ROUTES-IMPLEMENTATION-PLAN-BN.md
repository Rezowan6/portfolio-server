# Auth Module — Remaining Routes Implementation Plan (বাংলা)

> **Repository:** `https://github.com/Rezowan6/portfolio-server`  
> **Branch:** `refactor/core-foundation`  
> **Scope:** Existing `POST /register` এবং `POST /login` অক্ষত রেখে বাকি ১০টি Auth route implement করা।  
> **Plan style:** Shared foundation-এর পরে প্রতি phase-এ ঠিক একটি route সম্পূর্ণ implement হবে।  
> **Architecture review:** `refactor/core-foundation` branch-এর source tree ও Auth, Core, Database, Middleware, Config এবং Utility-সংক্রান্ত মূল files পর্যালোচনা করে প্রস্তুত।

---

## 1. লক্ষ্য ও scope

এই plan-এর লক্ষ্য হলো existing project architecture অনুসরণ করে নিচের বাকি route-গুলো implement করা:

| Method | Route              | উদ্দেশ্য                                                   |
| ------ | ------------------ | -------------------------------------------------------- |
| POST   | `/refresh-token`   | Refresh token rotate করে নতুন access ও refresh token দেওয়া |
| POST   | `/logout`          | বর্তমান session revoke করা                                  |
| POST   | `/logout-all`      | User-এর সব active session revoke করা                      |
| GET    | `/me`              | Authenticated user-এর নিজের profile পাওয়া                  |
| PATCH  | `/me`              | নিজের profile update করা                                  |
| PATCH  | `/change-password` | বর্তমান password যাচাই করে password পরিবর্তন                  |
| POST   | `/forgot-password` | Password reset request গ্রহণ করা                           |
| POST   | `/reset-password`  | একবার ব্যবহারযোগ্য reset token দিয়ে password reset           |
| GET    | `/sessions`        | নিজের active sessions দেখা                                |
| DELETE | `/sessions/:id`    | নিজের নির্দিষ্ট session revoke করা                          |

Existing `POST /register` এবং `POST /login` route পুনরায় implement করা হবে না। কেবল shared security foundation-এর জন্য বিদ্যমান login token-generation helper-এ প্রয়োজনীয় ক্ষুদ্র পরিবর্তন করা যেতে পারে; পুরো login service/controller rewrite করা যাবে না।

সব route `src/routes/index.ts`-এ mount করা Auth router-এর অধীনে থাকবে। বর্তমান config অনুযায়ী effective API path হবে `/${API_PREFIX}/auth/...`; default `API_PREFIX=/api/v1` হলে উদাহরণ: `/api/v1/auth/me`।

## 2. Repository audit থেকে পাওয়া বর্তমান architecture

### 2.1 Auth module

```text
src/modules/auth/
├── auth.module.ts
├── controllers/
│   └── auth.controller.ts
├── interfaces/
│   └── email-service.interface.ts
├── mappers/
│   └── auth.mapper.ts
├── repositories/
│   ├── auth.repository.ts
│   └── session.repository.ts
├── routes/
│   └── auth.routes.ts
├── services/
│   ├── auth.service.ts
│   └── email.service.ts
└── validations/
    └── auth.validation.ts
```

### 2.2 Existing reusable infrastructure

- `BaseRepository`: typed Drizzle repository abstraction; `create`, `findOneBy`, `findManyBy` এবং protected `transaction` আছে।
- `BaseService`: dependency-injected service structure।
- `BaseController`: centralized success/created response helpers।
- `AppError`: centralized HTTP error types।
- `validate.middleware.ts`: Zod schema validation; বর্তমানে `body`, `query`, `params` target সমর্থন করে। Cookie validation-এর জন্য target support বাড়াতে হবে।
- `sendResponse.ts`: common success response contract।
- `jwt.ts`: access/refresh token creation, verification এবং token hashing utility।
- `cookie.config.ts`: refresh token-এর `HttpOnly`, production `secure`, `sameSite` এবং Auth path configuration।
- `request-metadata.ts`: IP ও User-Agent extraction।
- `apiRateLimiter`: versioned API router-এ scoped rate limiting।
- `Drizzle ORM + PostgreSQL`: users ও sessions schema এবং migration system।

### 2.3 Existing auth/database behavior

- `AuthService.register()` user create করে, password hash করে এবং welcome email service call করে।
- `AuthService.login()` credential যাচাই, active status check, UUID session creation, token pair generation এবং refresh-token hash storage করে।
- Login controller refresh token JSON response থেকে বাদ দিয়ে HttpOnly cookie-তে রাখে।
- `sessions` table-এ `userId`, `refreshTokenHash`, `expiresAt`, `lastUsedAt`, `revokedAt`, `userAgent`, `ipAddress` আছে।
- `AuthRepository.findById()` ও `findByEmail()` ইতোমধ্যে আছে।
- `SessionRepository`-এ আপাতত `createSession()` আছে; session lookup/update/revoke/list methods নেই।
- `AuthService.get()` এবং `GET /:id` route আছে। Proposed `/me` route-এর সঙ্গে route matching conflict/অপ্রয়োজনীয় public user lookup এড়াতে এটি review করে replace/remove করতে হবে।
- Project-এ `verifyAccessToken()` আছে, কিন্তু dedicated access-token authentication middleware পাওয়া যায়নি।
- User schema-তে password-reset token hash/expiry fields নেই।
- `IEmailService`-এ শুধু `sendWelcomeEmail()` আছে। `EmailService` বর্তমানে placeholder/log implementation; বাস্তব email provider configured নয়।
- `PublicUser` mapper বর্তমানে শুধু `passwordHash` omit করে। User schema-তে নতুন sensitive reset fields যোগ হলে সেগুলোও explicitly omit করতে হবে।
- Package scripts: `bun run typecheck`, `bun run check`, `bun run lint`, `bun run build`, `bun test`, `bun run db:generate`, `bun run db:migrate`। Repository tree-তে existing automated test examples পাওয়া যায়নি।

## 3. গুরুত্বপূর্ণ security finding — registration role assignment

বর্তমান `registerSchema`-এ `role` optional field হিসেবে গ্রহণ করা হয় এবং `AuthService.register()` input spread করে user তৈরি করে। `user_role` enum-এ `admin` আছে। ফলে public registration request-এ role client-controlled হওয়ার ঝুঁকি রয়েছে। Single-admin unique index এই privilege-escalation risk দূর করে না।

**Foundation phase-এ ন্যূনতম correction বাধ্যতামূলক:** public registration schema থেকে `role` বাদ দিতে হবে এবং registration service-এ server-side default role (`editor`) assign করতে হবে। Login/register-এর বাকি business logic rewrite করা যাবে না। Existing admin provisioning strategy অক্ষত থাকবে; public API দিয়ে admin তৈরি করা যাবে না।

## 4. Architecture ও implementation guardrails

1. Existing folder structure এবং `auth.module.ts` dependency-injection pattern বজায় রাখতে হবে।
2. Repository-তে শুধু database query/persistence logic থাকবে; password policy, token workflow, session lifecycle decision service layer-এ থাকবে।
3. Service method-এ `BaseService` inheritance ও constructor dependency pattern বজায় রাখতে হবে।
4. Controller `BaseController`-এর response helper ব্যবহার করবে; repository বা Drizzle query controller-এ লেখা যাবে না।
5. Route file-এ শুধু middleware, validation এবং exact controller method registration থাকবে।
6. Existing `POST /register` ও `POST /login` logic অকারণে পরিবর্তন করা যাবে না। Shared JWT claim/cookie behavior-এর জন্য প্রয়োজন হলে ক্ষুদ্র targeted change অনুমোদিত।
7. Request body থেকে `userId`/`role` গ্রহণ করে ownership নির্ধারণ করা যাবে না। Authenticated identity verified access token থেকে আসবে।
8. Access token শুধু `Authorization: Bearer <token>` header থেকে নিতে হবে; query string বা request body-তে token নেওয়া যাবে না।
9. Refresh token কেবল existing HttpOnly cookie থেকে পড়তে হবে; request/response JSON-এ refresh token expose করা যাবে না।
10. Session lookup/revoke/list সবসময় authenticated `userId` দিয়ে scope করতে হবে। অন্য user-এর session ID দিয়ে কোনো session revoke করা যাবে না।
11. Database-এ refresh token বা password reset token plaintext রাখা যাবে না; শুধু hash সংরক্ষণ করতে হবে।
12. Refresh rotation এবং reset-token consumption conditional database update দিয়ে single-use/replay-safe করতে হবে।
13. Password পরিবর্তন/reset এবং সংশ্লিষ্ট session revoke একসঙ্গে করতে প্রয়োজন হলে existing Drizzle transaction capability ব্যবহার করতে হবে; generic BaseRepository architecture অকারণে rewrite করা যাবে না।
14. Profile update-এ explicit field allowlist ব্যবহার করতে হবে। `role`, `status`, `passwordHash`, email verification field বা অন্য sensitive field update করা যাবে না। Email change flow এই scope-এর বাইরে।
15. Response mapper কখনো `passwordHash`, `refreshTokenHash`, reset-token hash/expiry বা অন্য secret field expose করবে না।
16. Refresh cookie clear করার সময় set করা cookie-এর `path`, `httpOnly`, `secure` ও `sameSite` attributes একই রাখতে হবে।
17. Zod schemas `.strict()` থাকবে এবং existing common schemas (`emailSchema`, `passwordSchema`, `idParamSchema`) reuse করতে হবে।
18. নতুন dependency, নতুন generic architecture, duplicate utility বা অপ্রয়োজনীয় file যোগ করা যাবে না।
19. Existing API response/error contract (`sendResponse`, `AppError`, centralized error handler) বজায় রাখতে হবে।
20. কোনো code GitHub-এ commit/push করা হবে না; implementation deliverable আলাদা archive হতে পারে।

## 5. Shared Foundation Phase — Route implementation-এর পূর্বশর্ত

এই phase-এ নতুন business endpoint implement হবে না। পরবর্তী protected route-গুলোর common authentication/session ভিত্তি তৈরি হবে। Foundation শেষ ও validate না করে Phase 01 শুরু করা যাবে না।

### 5.1 Access-token session identity

বর্তমান `createTokenPair(payload, sessionId)` refresh token-এ `jwtid` ব্যবহার করে, কিন্তু access token-এ session identifier নেই। Session-level immediate revocation-এর জন্য access token-এ একই session ID-কে JWT `jti` হিসেবে যুক্ত করতে হবে।

- `src/utils/jwt.ts`
  - `createTokenPair()`-এ access token sign করার সময় `jwtid: sessionId` যোগ।
  - `verifyAccessToken()`-এ verified payload-এর `jti` validate করা।
  - Existing `sub`, `role`, issuer, audience, algorithm ও expiration checks বজায় রাখা।
  - Refresh token-এর বর্তমান `jti` behavior পরিবর্তন না করা।
- এটি login-এর token utility-তে সীমিত additive change; login service/controller পুনর্লিখন নয়। নতুন login-এর access token session-aware হবে। পুরোনো token-এ `jti` না থাকলে authentication middleware তা reject করবে; deployment-এর পর পুরোনো access token expire/re-login প্রয়োজন হতে পারে।

### 5.2 Authentication middleware

**NEW:** `src/middlewares/auth.middleware.ts`

- Exported middleware: `authenticate`।
- Bearer access token extract এবং `verifyAccessToken()` দিয়ে verify করবে।
- `sub`, `role`, `jti` validate করবে।
- `SessionRepository`-এর active-session lookup দিয়ে session ID + user ID verify করবে; revoked/expired/missing session হলে 401 দেবে।
- Authenticated identity `req.auth`-এ রাখবে।
- Invalid JWT/verification error centralized `AppError.unauthorized()` দিয়ে handle করবে; raw JWT error client-এ leak করবে না।

**NEW:** `src/types/express.d.ts` (বা repository-তে type extension-এর উপযুক্ত existing path পাওয়া গেলে সেটি)

- Express Request-এর `auth` context type declare করতে হবে: `userId`, `sessionId`, `role`।
- `req.auth` ছাড়া protected controller চলতে পারবে না; controller boundary-তে non-null assertion ছড়িয়ে দেওয়া যাবে না।

### 5.3 Required shared repository method

`src/modules/auth/repositories/session.repository.ts`

- `findActiveByIdAndUserId(sessionId, userId, now)` — session ID, owner, `revokedAt IS NULL`, `expiresAt > now` condition যাচাই করবে।

### 5.4 Transaction helper এবং cookie/validation support

- `AuthRepository`-এ সীমিত `withTransaction(callback)` wrapper expose করতে হবে, যা বিদ্যমান protected `BaseRepository.transaction()` ব্যবহার করবে।
- যেসব `SessionRepository` write method transaction-এর অংশ হবে, সেগুলো optional `Database | DatabaseTransaction` executor গ্রহণ করবে; শুধু প্রয়োজনীয় query methods-এ এই support যোগ হবে।
- `src/middlewares/validate.middleware.ts`: `RequestTarget`-এ `cookies` যোগ করতে হবে, যাতে cookie parser-এর `req.cookies` schema validation করা যায়। Existing body/query/params behavior অপরিবর্তিত থাকবে।
- `src/config/cookie.config.ts`: `getClearRefreshTokenCookieOptions()` যোগ করতে হবে। এটি `getRefreshTokenCookieOptions()`-এর matching cookie scope/security attributes ফেরত দেবে; expiry/maxAge clear semantics ঠিক থাকবে।

### 5.5 Registration security correction

- `src/modules/auth/validations/auth.validation.ts`: public `registerSchema` থেকে client-supplied `role` বাদ।
- `src/modules/auth/services/auth.service.ts`: create user-এর সময় server-side `role: "editor"`; input spread দিয়ে role override করা যাবে না।
- Existing account creation, password hashing, duplicate handling ও welcome email flow অক্ষত রাখতে হবে।

### 5.6 Foundation route policy

- `/refresh-token` ও `/logout` refresh cookie দিয়ে নিজের session যাচাই করবে; access middleware বাধ্যতামূলক নয়।
- `/logout-all`, `/me`, `/change-password`, `/sessions` এবং `/sessions/:id`-এ `authenticate` বাধ্যতামূলক।
- Public registration/login existing flow থাকবে; refresh cookie `API_PREFIX/auth` scope-এ থাকবে।

### Foundation acceptance criteria

- New login-এর access token-এ session `jti` আছে।
- Auth middleware invalid, expired, revoked বা unknown session-এর token reject করে।
- Express `req.auth` type-safe।
- Cookie target validation কাজ করে।
- Cookie clear options original cookie-এর attributes match করে।
- Public registration role elevate করতে পারে না।
- Existing register/login response contract ও behavior regression ছাড়া বজায় থাকে।
- Foundation-specific typecheck/lint/build checks pass করে।

---

# 6. Route Implementation Phases

> **এক phase = এক route।** প্রতিটি phase-এ ওই route-এর repository method, service method, controller method, validation এবং route registration সম্পূর্ণ হবে। অন্য route-এর controller/service method একসঙ্গে implement করা যাবে না। Shared helper প্রয়োজন হলে সেটি সংশ্লিষ্ট phase-এ minimalভাবে যোগ করা যাবে।

## Phase 01 — `POST /refresh-token`

**উদ্দেশ্য:** HttpOnly refresh cookie validate করে token rotation করা এবং নতুন access token ও refresh cookie ফেরত দেওয়া।

### Repository

`src/modules/auth/repositories/session.repository.ts`

- `findById(sessionId)` — refresh token-এর JWT `jti` থেকে session record lookup।
- `rotateRefreshToken(input)` — পুরোনো `refreshTokenHash`, session ID, user ID, active status ও expiry condition দিয়ে conditional update; নতুন hash, `expiresAt`, `lastUsedAt` update করে `returning()` result দেবে।

### Service

`src/modules/auth/services/auth.service.ts`

- `refreshToken(refreshToken: string)`
  - `verifyRefreshToken()` ব্যবহার করবে।
  - JWT `jti` থেকে session ID এবং `sub` থেকে user ID নেবে।
  - session active/expiry/owner এবং `tokensMatch()` যাচাই করবে।
  - user record ও active account status যাচাই করবে।
  - একই session ID-তে token pair rotate করবে।
  - Conditional update-এ zero row update হলে token replay/race হিসেবে reject করবে।
  - New refresh token service result-এ controller-এর জন্য রাখবে; response JSON-এ পাঠাবে না।

### Controller

`src/modules/auth/controllers/auth.controller.ts`

- `refreshToken`
  - validated `req.cookies.refreshToken` service-এ পাঠাবে।
  - নতুন refresh token cookie-তে set করবে।
  - response body-তে শুধু access token, token type, access expiry এবং safe session metadata দেবে।

### Validation ও Route

`src/modules/auth/validations/auth.validation.ts`

- Existing `refreshTokenSchema`-কে cookie validation-এর জন্য reuse/পরিমার্জন করবে; token string empty হতে পারবে না।

`src/modules/auth/routes/auth.routes.ts`

- `router.post("/refresh-token", validate(refreshTokenSchema, "cookies"), authController.refreshToken)`।
- এই route-এ access-token middleware থাকবে না; valid refresh cookie নিজেই credential।

### Acceptance criteria

- Refresh token body বা response JSON-এ নেই।
- Expired/revoked/mismatched token reject হয়।
- পুরোনো refresh token একবার rotate হওয়ার পরে দ্বিতীয়বার ব্যবহার করা যায় না।
- Simultaneous refresh request-এর মধ্যে সর্বোচ্চ একটি conditional update সফল হয়।
- নতুন cookie-তে একই secure attributes/path বজায় থাকে।

---

## Phase 02 — `POST /logout`

**উদ্দেশ্য:** Refresh cookie-তে শনাক্ত current session revoke এবং browser cookie clear করা।

### Repository

`src/modules/auth/repositories/session.repository.ts`

- `revokeByIdAndUserIdAndTokenHash(sessionId, userId, refreshTokenHash, revokedAt)` — active session ও token hash match করে conditional revoke করবে।

### Service

`src/modules/auth/services/auth.service.ts`

- `logoutCurrentSession(refreshToken?: string)`
  - Cookie token থাকলে verify করে তার `jti`/`sub`/hash দিয়ে exact session revoke করবে।
  - Invalid/expired/missing cookie-এর জন্য logout response idempotent রাখবে; database failure গোপন করে success দেখানো যাবে না।
  - অন্য user বা অন্য session revoke করা যাবে না।

### Controller

`src/modules/auth/controllers/auth.controller.ts`

- `logout`
  - `req.cookies.refreshToken` service-এ পাঠাবে।
  - সব ক্ষেত্রে matching clear-cookie helper দিয়ে refresh cookie clear করবে।
  - Standard success response দেবে।

### Route

`src/modules/auth/routes/auth.routes.ts`

- `router.post("/logout", authController.logout)`।
- Access token বাধ্যতামূলক নয়; cookie-based current-session logout support করবে।

### Acceptance criteria

- Logout-এর পর session refresh token আর valid নয়।
- Cookie browser থেকে clear হয়।
- Missing/invalid cookie-তেও client-এর logout flow idempotent থাকে।
- অন্য session বা account-এর session revoke হয় না।

---

## Phase 03 — `POST /logout-all`

**উদ্দেশ্য:** Authenticated user-এর সব session revoke করা এবং বর্তমান browser-এর refresh cookie clear করা।

### Repository

`src/modules/auth/repositories/session.repository.ts`

- `revokeAllByUserId(userId, revokedAt, executor?)` — user-এর সব non-revoked session এক query-তে revoke করবে; transaction executor support থাকবে।

### Service

`src/modules/auth/services/auth.service.ts`

- `logoutAll(userId)` — authenticated user-এর সব active session revoke করবে। Client-supplied user ID ব্যবহার করবে না।

### Controller

`src/modules/auth/controllers/auth.controller.ts`

- `logoutAll`
  - `req.auth.userId` ব্যবহার করবে।
  - refresh cookie clear করবে।
  - success response দেবে।

### Route

`src/modules/auth/routes/auth.routes.ts`

- `router.post("/logout-all", authenticate, authController.logoutAll)`।

### Acceptance criteria

- User-এর সব active refresh session revoke হয়।
- Auth middleware session lookup করার কারণে পুরোনো access token-ও পরবর্তী request-এ reject হয়।
- অন্য user-এর session untouched থাকে।
- Client body থেকে `userId` পাঠিয়ে অন্য account logout করা যায় না।

---

## Phase 04 — `GET /me`

**উদ্দেশ্য:** বর্তমান authenticated user-এর safe profile ফেরত দেওয়া।

### Repository

`AuthRepository.findById(id)` ইতোমধ্যে আছে; নতুন repository method প্রয়োজন নেই, যদি audit-এ অতিরিক্ত query requirement না পাওয়া যায়।

### Service

`src/modules/auth/services/auth.service.ts`

- `getMe(userId)` — existing `findById()` ও `toPublicUser()` reuse করবে; user না থাকলে `AppError.notFound()`।
- বর্তমান `get(userId)` method শুধু `/me`-এর জন্য ব্যবহারযোগ্য হলে rename/reuse করবে; duplicate get logic তৈরি করবে না।

### Controller

`src/modules/auth/controllers/auth.controller.ts`

- `getMe` — `req.auth.userId` service-এ পাঠাবে এবং existing response contract ব্যবহার করবে।

### Route

`src/modules/auth/routes/auth.routes.ts`

- `router.get("/me", authenticate, authController.getMe)`।
- বর্তমান `GET /:id` route সরাতে হবে/explicitly deprecate করতে হবে, যদি repository-তে অন্য documented public use না পাওয়া যায়। Arbitrary user ID দিয়ে Auth module থেকে public user lookup রাখা যাবে না।

### Acceptance criteria

- অন্য user ID দিয়ে profile access করার সুযোগ নেই।
- Password hash বা অন্য private field response-এ নেই।
- Missing/deleted user safe error পায়।

---

## Phase 05 — `PATCH /me`

**উদ্দেশ্য:** নিজের অনুমোদিত profile fields update করা।

### Repository

`src/modules/auth/repositories/auth.repository.ts`

- `updateProfileById(userId, input)` — allowlisted `name`/`avatarUrl` এবং `updatedAt` update করে updated row `returning()` করবে।

### Service

`src/modules/auth/services/auth.service.ts`

- `updateMe(userId, input)` — user existence check, repository update, `toPublicUser()` mapping।

### Controller

`src/modules/auth/controllers/auth.controller.ts`

- `updateMe` — `req.auth.userId` এবং validated body ব্যবহার করবে।

### Validation

`src/modules/auth/validations/auth.validation.ts`

- `updateProfileSchema`:
  - `name` optional, trimmed, existing limits বজায়।
  - `avatarUrl` optional; project requirement অনুযায়ী URL বা `null` গ্রহণ করতে পারে।
  - `.strict()` এবং অন্তত একটি update field থাকা বাধ্যতামূলক।
  - `role`, `status`, `email`, `passwordHash`, `emailVerifiedAt` reject হবে। Email change এই feature-এর অংশ নয়।

### Route

`router.patch("/me", authenticate, validate(updateProfileSchema), authController.updateMe)`।

### Acceptance criteria

- শুধু authenticated user's profile update হয়।
- Empty body ও unknown fields reject হয়।
- Role/status/password/email verification alter করা যায় না।
- Updated profile response-এ safe mapper ব্যবহার হয়।

---

## Phase 06 — `PATCH /change-password`

**উদ্দেশ্য:** Current password যাচাই করে password update এবং অন্য device-এর sessions revoke করা।

### Repository

`src/modules/auth/repositories/auth.repository.ts`

- `updatePasswordById(userId, passwordHash, updatedAt, executor?)` — password hash ও update timestamp পরিবর্তন করবে।
- Phase Foundation-এর `withTransaction()` reuse করবে।

`src/modules/auth/repositories/session.repository.ts`

- `revokeOtherSessionsByUserId(userId, currentSessionId, revokedAt, executor?)` — current session বাদে user-এর বাকি active sessions revoke করবে।

### Service

`src/modules/auth/services/auth.service.ts`

- `changePassword(userId, currentSessionId, input)`
  - User-এর current password hash নিয়ে `comparePassword()` করবে।
  - Current password mismatch হলে generic unauthorized/bad-request policy consistent error দেবে।
  - New password current password-এর সমান হলে reject করবে (প্রয়োজনীয় check)।
  - `hashPassword()` ব্যবহার করবে।
  - Password update ও অন্য sessions revoke একই database transaction-এ করবে।
  - Current session অক্ষত রাখবে, যাতে user device-এ logged-in থাকে।

### Controller

`src/modules/auth/controllers/auth.controller.ts`

- `changePassword` — `req.auth.userId` ও `req.auth.sessionId` service-এ পাঠাবে; password/hash response-এ পাঠাবে না।

### Validation

`changePasswordSchema`:

- `currentPassword`: non-empty string, bcrypt byte limit অতিক্রম করবে না।
- `newPassword`: existing `passwordSchema` reuse।
- `.strict()`। Confirmation field প্রয়োজন হলে UI-side confirmation হবে; API-তে duplicate field অকারণে যোগ নয়।

### Route

`router.patch("/change-password", authenticate, validate(changePasswordSchema), authController.changePassword)`।

### Acceptance criteria

- Current password ছাড়া password বদলানো যায় না।
- Password hash only store হয়।
- Database transaction fail হলে password update ও session revoke—কোনোটিই partial থাকবে না।
- Current session active থাকে; অন্য session revoke হয়।

---

## Phase 07 — `GET /sessions`

**উদ্দেশ্য:** Authenticated user-এর নিজের active sessions safe metadata-সহ তালিকা দেওয়া।

### Repository

`src/modules/auth/repositories/session.repository.ts`

- `findActiveByUserId(userId, now)` — `userId`, `revokedAt IS NULL`, `expiresAt > now` দিয়ে filter; `createdAt DESC` order।

### Service

`src/modules/auth/services/auth.service.ts`

- `listSessions(userId, currentSessionId)` — session result safe shape-এ map করবে; প্রতিটি row-তে `isCurrent` field যোগ করবে।

### Controller

`src/modules/auth/controllers/auth.controller.ts`

- `listSessions` — `req.auth.userId` ও `req.auth.sessionId` ব্যবহার করবে।

### Route

`router.get("/sessions", authenticate, authController.listSessions)`।

### Response allowlist

- `id`
- `userAgent`
- `ipAddress` (privacy policy অনুযায়ী mask করা যেতে পারে)
- `createdAt`
- `lastUsedAt`
- `expiresAt`
- `isCurrent`

`refreshTokenHash`, raw token বা internal database-only fields expose করা যাবে না।

### Acceptance criteria

- শুধু নিজের active, unexpired sessions দেখা যায়।
- Expired/revoked session list-এ নেই।
- Current session সঠিকভাবে identify হয়।
- Sensitive token hash response-এ নেই।

---

## Phase 08 — `DELETE /sessions/:id`

**উদ্দেশ্য:** নিজের নির্দিষ্ট session revoke করা।

### Repository

`src/modules/auth/repositories/session.repository.ts`

- `revokeByIdAndUserId(sessionId, userId, revokedAt)` — session ID ও owner দুটো match না করলে update নয়; active row revoke করে result দেবে।

### Service

`src/modules/auth/services/auth.service.ts`

- `revokeSession(userId, sessionId)` — ownership যাচাই; অন্য user-এর session ID হলে কোনো mutation হবে না। Not-found response policy consistent রাখবে।

### Controller

`src/modules/auth/controllers/auth.controller.ts`

- `revokeSession` — `req.auth.userId` ও validated route param service-এ পাঠাবে।
- `req.auth.sessionId`-এর সঙ্গে target ID match হলে current refresh cookie clear করবে; অন্য device revoke করলে current cookie clear করবে না।

### Validation

- Existing `idParamSchema` reuse করে `:id` UUID validate।

### Route

`router.delete("/sessions/:id", authenticate, validate(idParamSchema, "params"), authController.revokeSession)`।

### Acceptance criteria

- User শুধু নিজের session revoke করতে পারে।
- Current session revoke করলে পরবর্তী request-এ current access token reject হয় এবং cookie clear হয়।
- অন্য device revoke করলে current device login state নষ্ট হয় না।
- Unknown/foreign session predictable not-found response দেয়; ownership leak নয়।

---

## Phase 09 — `POST /forgot-password`

**উদ্দেশ্য:** Email অনুযায়ী reset flow শুরু করা, কিন্তু account existence leak না করা।

### Database/schema/migration

`src/database/schema/auth/users.schema.ts`

- `passwordResetTokenHash` — nullable hashed token field (`varchar(64)` যথেষ্ট SHA-256 hex length)।
- `passwordResetExpiresAt` — nullable timezone-aware timestamp।
- Reset hash-এর জন্য প্রয়োজনীয় unique index যোগ করা যেতে পারে।

`drizzle/0001_*.sql`

- Schema পরিবর্তনের পর Drizzle Kit দিয়ে migration generate করতে হবে; generated migration inspect করতে হবে। Existing migration edit নয়। Production DB-তে migration apply করা এই task-এর অংশ নয়।

`src/modules/auth/mappers/auth.mapper.ts`

- `PublicUser` type/mapping-এ `passwordResetTokenHash` ও `passwordResetExpiresAt`-সহ সব sensitive fields omit নিশ্চিত করতে হবে। শুধু `passwordHash` omit করলেই যথেষ্ট হবে না।

### Repository

`src/modules/auth/repositories/auth.repository.ts`

- `savePasswordResetToken(userId, tokenHash, expiresAt)` — user row-তে hash/expiry store করবে।

### Email abstraction

`src/modules/auth/interfaces/email-service.interface.ts`

- `sendPasswordResetEmail(email, resetToken)` method যোগ।

`src/modules/auth/services/email.service.ts`

- Interface method implement করবে; existing `Exact<IEmailService, EmailService>` type check বজায় থাকবে।
- **গুরুত্বপূর্ণ সীমাবদ্ধতা:** বর্তমান `EmailService` placeholder/log-only এবং repository-তে বাস্তব email provider/configuration পাওয়া যায়নি। এই phase-এ abstraction ও call flow implement করতে হবে; বাস্তব email delivery আছে বলে দাবি করা যাবে না। Secret reset token সাধারণ application log-এ plaintext print করা যাবে না। বাস্তব delivery-এর জন্য পরে provider credentials/configuration লাগবে।

### Service

`src/modules/auth/services/auth.service.ts`

- `requestPasswordReset(email)`
  - Cryptographically secure random token তৈরি করবে (`node:crypto`)।
  - Token-এর hash database-এ store করবে; raw token শুধু email service boundary-তে পাঠাবে।
  - নির্দিষ্ট short expiry (যেমন 15 মিনিট) ব্যবহার করবে; magic value ছড়িয়ে না রেখে constant/config-এ এক জায়গায় রাখবে।
  - Email না থাকলেও একই generic success result দেবে।
  - User enumeration ঠেকাতে existing/non-existing email-এর response/status/body একই রাখবে।

### Controller

`src/modules/auth/controllers/auth.controller.ts`

- `forgotPassword` — validated email service-এ পাঠাবে এবং generic success response দেবে।

### Validation

`forgotPasswordSchema` — existing `emailSchema` reuse করে strict body validation।

### Route

`router.post("/forgot-password", <sensitive-rate-limiter>, validate(forgotPasswordSchema), authController.forgotPassword)`।

- Existing API limiter-এর পাশাপাশি দরকার হলে password-reset-specific stricter rate limiter যোগ করতে হবে; অপ্রয়োজনীয় rate-limit architecture নয়।

### Acceptance criteria

- Response দিয়ে account আছে কি নেই বোঝা যায় না।
- Database-এ raw reset token নেই।
- Reset token যথেষ্ট random, short-lived এবং single active token policy consistent।
- Email transport placeholder হলে সেটি স্পষ্টভাবে documented; fake delivery success claim নয়।
- User mapper reset secret expose করে না।

---

## Phase 10 — `POST /reset-password`

**উদ্দেশ্য:** Valid, unexpired, unused reset token দিয়ে নতুন password set করা এবং সব পুরোনো sessions revoke করা।

### Repository

`src/modules/auth/repositories/auth.repository.ts`

- `consumePasswordResetToken(tokenHash, passwordHash, now, executor?)` — hash match ও expiry > now condition দিয়ে atomic update করবে; নতুন password hash set করবে; reset hash/expiry null করবে; `updatedAt` update করে row return করবে। Token একবারই consume হতে পারবে।

`src/modules/auth/repositories/session.repository.ts`

- Phase 03-এর `revokeAllByUserId(userId, revokedAt, executor?)` reuse করবে।

### Service

`src/modules/auth/services/auth.service.ts`

- `resetPassword(input)`
  - Raw reset token hash করবে।
  - New password hash করবে।
  - `AuthRepository.withTransaction()` দিয়ে token consume/password update এবং সংশ্লিষ্ট user-এর সব session revoke একই transaction-এ করবে।
  - Token invalid/expired/already-used হলে generic invalid/expired response দেবে।
  - Transaction fail হলে password/reset-token/session state partial commit হবে না।

### Controller

`src/modules/auth/controllers/auth.controller.ts`

- `resetPassword` — validated token/new password service-এ পাঠাবে; refresh cookie clear করবে; password/token/hash response-এ পাঠাবে না।

### Validation

`resetPasswordSchema`:

- `resetToken`: non-empty string; reasonable max length।
- `newPassword`: existing `passwordSchema` reuse।
- `.strict()`।

### Route

`router.post("/reset-password", <sensitive-rate-limiter>, validate(resetPasswordSchema), authController.resetPassword)`।

### Acceptance criteria

- Expired, unknown, tampered বা already-consumed token reject হয়।
- একই token দিয়ে concurrent reset attempt-এ সর্বোচ্চ একটি successful consume হয়।
- Password update ও all-session revocation atomic transaction-এ হয়।
- সব পুরোনো access/refresh session middleware check-এ reject হয়।
- Reset cookie clear হয়।

---

## 7. Final route registration/order

`src/modules/auth/routes/auth.routes.ts`-এ final intended routes:

```text
POST   /register          existing — unchanged except role security correction
POST   /login             existing — unchanged except shared JWT helper adds access jti
POST   /refresh-token     Phase 01
POST   /logout            Phase 02
POST   /logout-all        Phase 03
GET    /me                Phase 04
PATCH  /me                Phase 05
PATCH  /change-password   Phase 06
POST   /forgot-password   Phase 09
POST   /reset-password    Phase 10
GET    /sessions          Phase 07
DELETE /sessions/:id      Phase 08
```

- `GET /:id` broad Auth route remove/replace করতে হবে, যদি codebase audit-এ অন্য explicit requirement না পাওয়া যায়।
- Static paths (`/me`, `/sessions`, `/refresh-token`, etc.) register করার সময় কোনো broad `/:id` route রেখে accidental matching তৈরি করা যাবে না।
- Auth-specific routes `src/routes/index.ts`-এ existing `/auth` mount reuse করবে; নতুন top-level router প্রয়োজন নেই।

## 8. Recommended implementation/testing sequence

প্রতিটি phase শেষ হলে পরের phase-এ যাওয়ার আগে ওই phase validate করতে হবে। কোনো validation fail থাকলে পরের phase-এ progress নয়।

### Static validation

```bash
bun run typecheck
bun run check
bun run lint
bun run build
```

### Tests

```bash
bun test
```

Repository-তে existing tests পাওয়া যায়নি; নতুন Auth tests `bun:test` pattern-এ তৈরি করতে হবে। অন্তত নিচের cases cover করতে হবে:

- Missing/invalid/expired access token; revoked session access।
- Refresh token rotation, replay rejection ও concurrent refresh race।
- Logout idempotency; logout-all ownership isolation।
- `/me` identity derived from token; profile allowlist validation।
- Change-password current-password mismatch ও transactional session revocation।
- Sessions list ownership, expired/revoked filtering ও current-session marker।
- Session delete ownership এবং current session cookie clear।
- Forgot-password account enumeration resistance ও raw token persistence না থাকা।
- Reset token expiry, single-use/concurrent consume, password update এবং session revoke transaction।
- Public register থেকে `admin` role assign করা অসম্ভব।

### Migration validation

```bash
bun run db:generate
```

Generated migration SQL inspect করতে হবে। প্রয়োজনীয় test database উপলভ্য থাকলে migration integration test করা যাবে; live/production DB-তে অনুমতি ছাড়া migration run করা যাবে না। `bun run db:migrate` কেবল explicitly configured local/test database-এ চালানো যাবে।

## 9. সম্ভাব্য final file change map

নিচের তালিকা audit-ভিত্তিক expected files; implementation চলাকালে নতুন code evidence অনুযায়ী কোনো path অপ্রয়োজনীয় হলে বাদ দিতে হবে। অপ্রাসঙ্গিক file change করা যাবে না।

### NEW

- `src/middlewares/auth.middleware.ts`
- `src/types/express.d.ts` (অথবা existing type declaration path থাকলে সেটি)
- Auth service/repository/controller tests (প্রকৃত project test convention অনুযায়ী)
- Schema change-এর জন্য generated নতুন Drizzle migration file

### UPDATE

- `src/utils/jwt.ts`
- `src/config/cookie.config.ts`
- `src/middlewares/validate.middleware.ts`
- `src/modules/auth/auth.module.ts` (dependency wiring সত্যিই প্রয়োজন হলে)
- `src/modules/auth/controllers/auth.controller.ts`
- `src/modules/auth/interfaces/email-service.interface.ts`
- `src/modules/auth/mappers/auth.mapper.ts`
- `src/modules/auth/repositories/auth.repository.ts`
- `src/modules/auth/repositories/session.repository.ts`
- `src/modules/auth/routes/auth.routes.ts`
- `src/modules/auth/services/auth.service.ts`
- `src/modules/auth/services/email.service.ts`
- `src/modules/auth/validations/auth.validation.ts`
- `src/database/schema/auth/users.schema.ts`
- `src/database/schema/index.ts` (শুধু নতুন schema export প্রয়োজন হলে)

`src/routes/index.ts`, `app.ts`, `server.ts`, Core base classes বা global middleware অকারণে পরিবর্তন করা যাবে না। Middleware route-scoped ভাবে auth routes-এ attach করাই preferred।

## 10. Definition of Done

- [ ] Foundation complete এবং validation pass।
- [ ] Phase 01 থেকে Phase 10 পর্যন্ত প্রতিটি route আলাদা phase-এ complete।
- [ ] প্রতিটি route-এ repository/service/controller/route registration সম্পূর্ণ।
- [ ] Zod validation ও authentication/authorization ঠিকভাবে যুক্ত।
- [ ] Refresh/reset token hashing, rotation, expiry ও replay protection verified।
- [ ] Cross-user session/profile access সম্ভব নয়।
- [ ] Public registration থেকে role escalation সম্ভব নয়।
- [ ] Password reset sensitive fields PublicUser response-এ leak হয় না।
- [ ] Migration generated ও reviewed।
- [ ] Typecheck, Biome check/lint, build ও tests run করা হয়েছে; failure থাকলে report করা হয়েছে।
- [ ] NEW/UPDATE files-এর তালিকা এবং code changes verified।
- [ ] কোনো commit/push হয়নি।
- [ ] Delivery archive-এ শুধু প্রয়োজনীয় NEW/UPDATE files ও migration আছে; project folder structure অক্ষত।

---

## 11. Audit limitations / explicit integration note

- Repository-র বর্তমান `EmailService` placeholder; কোনো বাস্তব SMTP/transactional email provider বা frontend reset URL configuration পাওয়া যায়নি। তাই forgot-password route-এর server-side token workflow implement করা সম্ভব হলেও production email delivery provider configuration ছাড়া verified বলা যাবে না। Implementation agent যেন email পাঠানো হয়েছে বলে দাবি না করে।
- Repository tree-তে existing Auth test suite পাওয়া যায়নি। তাই নতুন tests যোগ করতে হবে; database integration test চালানো local/test PostgreSQL availability-এর ওপর নির্ভর করবে।
- এই document implementation plan; এটি নিজে code implementation, migration execution, Git commit বা deployment করে না।
