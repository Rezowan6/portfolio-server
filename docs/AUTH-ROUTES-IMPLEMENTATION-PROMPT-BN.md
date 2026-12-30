# Auth Routes Implementation — Agent Prompt (বাংলা)

আমার `Rezowan6/portfolio-server` repository-এর `refactor/core-foundation` branch-এর Server Code নিয়ে কাজ করো।

**Implementation Plan:** `AUTH-ROUTES-IMPLEMENTATION-PLAN-BN.md`

Repository: https://github.com/Rezowan6/portfolio-server/tree/refactor/core-foundation

## কাজের নির্দেশনা

প্রথমে সম্পূর্ণ existing server codebase, architecture এবং `AUTH-ROUTES-IMPLEMENTATION-PLAN-BN.md` ভালোভাবে analyze করো। Plan-এ উল্লেখ করা প্রতিটি finding actual source code-এর সঙ্গে মিলিয়ে নেবে। কোনো assumption-এর ওপর implementation করবে না।

`POST /register` এবং `POST /login` ইতোমধ্যে implemented। এই route দুটো নতুন করে rewrite করবে না। Shared authentication foundation-এর জন্য JWT helper বা registration role validation-এ যতটুকু targeted change অপরিহার্য, শুধু সেটুকু করবে। Existing behavior, response contract এবং login/register business logic অক্ষত রাখবে।

Plan অনুযায়ী বাকি Auth routes implement করো:

- `POST /refresh-token`
- `POST /logout`
- `POST /logout-all`
- `GET /me`
- `PATCH /me`
- `PATCH /change-password`
- `POST /forgot-password`
- `POST /reset-password`
- `GET /sessions`
- `DELETE /sessions/:id`

## Phase implementation rules

1. প্রথমে Shared Foundation phase implement এবং validate করবে। Foundation complete না করে route phase শুরু করবে না।
2. এরপর Phase 01 থেকে Phase 10 পর্যন্ত নির্ধারিত order অনুসরণ করবে।
3. **প্রতি phase-এ ঠিক একটি complete route implement করবে।** এক phase-এ একাধিক route-এর repository/service/controller/route implementation bundle করবে না।
4. প্রতিটি phase-এর জন্য plan-এ দেওয়া exact repository method, service method, controller method, validation এবং route registration implement করবে। Method name প্রয়োজন হলে actual architecture অনুযায়ী adjust করতে পারো, তবে একই responsibility-র duplicate method তৈরি করবে না।
5. কোনো phase-এর কাজ অসম্পূর্ণ রেখে পরের phase শুরু করবে না। প্রত্যেক phase-এর শেষে সংশ্লিষ্ট typecheck/lint/test run করে ফলাফল যাচাই করবে।
6. Repository method-এ শুধু সংশ্লিষ্ট database query থাকবে; service method-এ business logic; controller method-এ request/response coordination; route file-এ middleware, validation এবং exact controller method registration থাকবে।
7. পুরো `AuthService` বা `AuthController` file অপ্রয়োজনে rewrite করবে না। Existing files-এর মধ্যে শুধু প্রয়োজনীয় NEW/UPDATE blocks পরিবর্তন করবে। Full file replacement avoid করবে, যদি না actual architecture-এর কারণে অপরিহার্য হয়।

## Architecture consistency

অবশ্যই existing project architecture অনুসরণ করবে:

- `BaseRepository`, `BaseService`, `BaseController`
- Existing dependency injection pattern in `auth.module.ts`
- Drizzle ORM এবং current database schema conventions
- Existing `AppError`, `sendResponse`, `validate` ও centralized error middleware
- Existing `jwt.ts`, `password.ts`, `cookie.config.ts`, `request-metadata.ts`
- Zod validation ও existing common schemas
- Current folder naming, import aliases, TypeScript strictness এবং Biome formatting

নতুন generic architecture, unnecessary abstraction, duplicate helper, duplicate validation বা অপ্রয়োজনীয় dependency তৈরি করবে না। `BaseRepository`/`BaseService`/`BaseController`-এর design অকারণে পরিবর্তন করবে না।

## Security ও correctness requirements

- Public registration request দিয়ে `admin` role assign করা যাবে না। Existing registration logic-এর ন্যূনতম correction করবে; অন্য behavior পরিবর্তন করবে না।
- Protected route-এ identity শুধু verified access token থেকে নেবে; body/params থেকে `userId` বা `role` বিশ্বাস করবে না।
- Access token session-aware হবে এবং revoked/expired session-এর token reject হবে।
- Refresh token শুধু HttpOnly cookie দিয়ে handle হবে; JSON body/response-এ expose করবে না।
- Refresh token rotation atomic/conditional update দিয়ে replay ও concurrent refresh race-safe করবে।
- Logout current session revoke করবে; logout-all শুধু authenticated user-এর sessions revoke করবে।
- Session list/delete সবসময় authenticated `userId` দিয়ে scope করবে। Cross-user session revoke/access অসম্ভব হতে হবে।
- Profile update-এ explicit allowlist থাকবে; role/status/password/email verification field update করা যাবে না।
- Password reset token cryptographically secure random হতে হবে; database-এ শুধু hash ও expiry থাকবে; reset token single-use ও atomic হবে।
- Password reset-এর পরে user-এর সব sessions revoke করতে হবে। Password change/reset-এর সংশ্লিষ্ট DB operations প্রয়োজনমতো transaction-এ execute করবে।
- Public response-এ `passwordHash`, `refreshTokenHash`, reset-token hash/expiry বা অন্য secret field leak হবে না।
- Forgot-password response থেকে account existence বোঝা যাবে না।
- Cookie clear করার সময় cookie set করার original security attributes ও path preserve করবে।
- Request validation strict হবে এবং existing centralized error/response contract বজায় থাকবে।

## Email integration সম্পর্কে

বর্তমান repository-তে `EmailService` placeholder; real email provider/configuration পাওয়া যায়নি। `IEmailService`-এ password-reset method যোগ করে existing abstraction অনুযায়ী call flow implement করবে। কোনো provider configured না থাকলে production email delivery হয়েছে বলে দাবি করবে না, reset token API response বা plaintext application log-এ expose করবে না, এবং integration limitation final report-এ স্পষ্ট করবে। নতুন mail provider বা secret configuration নিজে থেকে invent করবে না।

## Change scope

- Plan-এ চিহ্নিত প্রয়োজনীয় NEW/UPDATE files ছাড়া অন্য কিছু পরিবর্তন করবে না।
- Database schema change প্রয়োজন হলে Drizzle migration generate করবে; existing migration edit করবে না।
- Production database-এ অনুমতি ছাড়া migration run করবে না।
- Existing financial/business logic এখানে প্রযোজ্য নয়; তবুও unrelated module বা global architecture modify করবে না।
- `src/routes/index.ts`, `app.ts`, `server.ts` বা Core base classes পরিবর্তন করার আগে নিশ্চিত হবে যে plan অনুযায়ী সত্যিই প্রয়োজন; সম্ভব হলে existing route mount ও route-scoped middleware reuse করবে।

## Validation

প্রাসঙ্গিক tests যোগ করে চালাবে। Repository-তে existing Auth test examples না থাকলে current Bun test setup অনুসরণ করে focused tests লিখবে। অন্তত refresh rotation/replay, session ownership/revocation, password change/reset, forgot-password enumeration, validation এবং register role escalation যাচাই করবে।

নিচের commands চালাবে:

```bash
bun run typecheck
bun run check
bun run lint
bun run build
bun test
bun run db:generate
```

Migration validate করতে local/test database প্রয়োজন হলে সেটি না থাকলে স্পষ্টভাবে জানাবে। Validation command চালানো সম্ভব না হলে result বানিয়ে বলবে না। সব error/bug/regression fix করার চেষ্টা করবে এবং final report-এ run করা প্রতিটি command-এর বাস্তব ফলাফল দেবে।

## Delivery

1. Implementation সম্পূর্ণ হলে `auth-routes-server.tar.gz` নামে archive deliver করবে।
2. Archive-এ existing project folder structure বজায় রেখে শুধু প্রয়োজনীয় NEW/UPDATE files এবং generated migration রাখবে। `node_modules`, `.env`, build output, unrelated files বা full repository archive করবে না।
3. Archive-এর file list ও প্রতিটি পরিবর্তনের সংক্ষিপ্ত summary দেবে।
4. Project root থেকে archive apply করার exact Git Bash command দেবে। প্রয়োজনে আগে archive backup/extract inspection করার command-ও দেবে।
5. কোনো অবস্থাতেই repository-তে সরাসরি commit/push করবে না।
6. কোনো code বা test unverified থাকলে সেটি স্পষ্টভাবে উল্লেখ করবে; incomplete/unverified implementation-কে complete বলে deliver করবে না।

**সর্বশেষ নির্দেশনা:** Plan-এর architecture ও phase order-ই source of truth। আগে codebase যাচাই, তারপর shared foundation, তারপর এক phase-এ এক route করে implementation ও validation—কোনো shortcut, guesswork বা unnecessary refactor নয়।
