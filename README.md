<p align="center">
  <img src="docs/banner.svg" alt="Postly: LinkedIn posts from what you actually did" width="100%">
</p>

<p align="center">
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white">
  <img alt="Tailwind CSS 4" src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white">
  <img alt="Supabase" src="https://img.shields.io/badge/Supabase-3FCF8E?logo=supabase&logoColor=white">
  <img alt="Clerk" src="https://img.shields.io/badge/Clerk-6C47FF?logo=clerk&logoColor=white">
</p>

An AI writing studio that turns real experiences (meetups, hackathons, conferences, launches, learnings) into authentic LinkedIn posts. You describe what happened; it writes three genuinely different variations in your voice. You edit and preview them, save them as drafts, and publish to LinkedIn after an explicit confirmation.

**Stack:** Next.js 16 (App Router, Cache Components) · TypeScript · Tailwind CSS 4 · shadcn/ui · React Hook Form + Zod · Vercel AI SDK 7 + OpenAI (structured outputs) · Clerk (auth, Sign in with LinkedIn) · Supabase (Postgres, RLS) · LinkedIn Posts and Images APIs.

---

## Quick start

```bash
pnpm install
cp .env.example .env.local   # fill in what you have (see below)
pnpm dev                     # http://localhost:3000
```

Clerk handles sign-in and is required. The other integrations are optional in development, and the app is explicit about what is missing:

| Configured              | What you get                                                                                                         |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Clerk keys only         | Sign-in. **Local mode:** drafts and settings saved in this browser. Generate is disabled with a setup message.        |
| `OPENAI_API_KEY`        | Real AI generation and editing actions.                                                                               |
| Supabase keys           | Drafts synced to Postgres, history and settings per user.                                                             |
| Your LinkedIn app in Clerk | Real publishing with the LinkedIn account you sign in with. Without `CLERK_SECRET_KEY`, publishing is a **clearly labelled simulation** that posts nothing and is recorded as "Simulated" in history. |

The dashboard's **Finish setting up** card shows the current state. It reports only which variable names are missing, never their values.

## Scripts

| Command          | Purpose                                     |
| ---------------- | ------------------------------------------- |
| `pnpm dev`       | Development server                          |
| `pnpm build`     | Production build (includes type checking)   |
| `pnpm start`     | Serve the production build                  |
| `pnpm lint`      | ESLint                                      |
| `pnpm typecheck` | Generate route types and run `tsc`          |
| `pnpm test`      | Unit tests (Vitest)                         |

---

## Setup

### 1. OpenAI

1. Create an API key at platform.openai.com.
2. Set `OPENAI_API_KEY`. Optionally set `OPENAI_MODEL` (default `gpt-5.4-mini`); the model must support structured outputs.

### 2. Clerk (sign-in)

1. Create an application at <https://dashboard.clerk.com/>, or run `pnpm dlx clerk@latest init` to link one.
2. Set `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` (**server only**). Set `NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in` and `NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up`.
3. In **Configure → SSO connections**, enable **LinkedIn (OpenID Connect)**. For publishing, switch it to **custom credentials** (step 3 below); Clerk's shared development credentials can sign people in but can't post.

### 3. LinkedIn

1. Create an app at <https://developer.linkedin.com/> (it must be linked to a LinkedIn Page).
2. Under **Products**, add:
   - **Sign In with LinkedIn using OpenID Connect**, which provides the `openid`, `profile` and `email` scopes.
   - **Share on LinkedIn**, which provides `w_member_social`.
3. In Clerk's LinkedIn connection, turn on **Use custom credentials** and paste the LinkedIn app's **Client ID** and **Client Secret**. Copy the **Authorized Redirect URI** Clerk shows (`https://<your-clerk-domain>/v1/oauth_callback`) into the LinkedIn app under **Auth → Authorized redirect URLs**.
4. Add `w_member_social` to the connection's scopes if Clerk offers the field. Either way, **Connect / Reconnect LinkedIn** in the app requests it, so existing users can grant it later.
5. Optional: `LINKEDIN_API_VERSION` (default `202610`). LinkedIn supports each monthly version for about a year. If publishing fails with a version error, set this to a current `YYYYMM` from LinkedIn's versioning page.

### 4. Supabase (cloud storage)

1. Create a project at supabase.com.
2. In **Project Settings → API keys**, copy the URL and the publishable key into `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Only scheduled posts (step 5) need the secret key.
3. Apply the schema: run the files in `supabase/migrations/` in order in the SQL editor, or use `supabase db push`.
4. Let Supabase trust Clerk sign-ins:
   - In the Clerk dashboard, activate the **Supabase integration** (this adds the `role: "authenticated"` claim to session tokens) and copy your Clerk domain.
   - In Supabase, go to **Authentication → Sign In / Providers → Third-Party Auth**, add **Clerk**, and paste that domain.

   Without this, database calls fail with a message pointing here.

### 5. Scheduled posts

Scheduling needs Supabase (step 4), because the server publishes while you're away and can't reach drafts stored in a browser.

1. Run `supabase/migrations/0003_scheduled_posts.sql` and `0004_carousels.sql` (included in step 4 if you ran every migration).
2. Set `SUPABASE_SECRET_KEY` (**server only**, Project Settings → API keys → secret key). The scheduler has no signed-in user, so it uses this key and filters every query by user id itself.
3. Restart the server. It logs `[scheduler] checking for scheduled posts every minute`.

On a long-running server (`next dev`, `next start`, Docker, a VPS) that's all: a timer started from `src/instrumentation.ts` checks every minute. On serverless hosts like Vercel the timer can't run, so call `GET /api/cron/publish-scheduled` every minute with `Authorization: Bearer $CRON_SECRET` (see Deployment).

> LinkedIn product access is granted in the Developer Portal, not by this app. If the scopes aren't approved, the OAuth screen or the publish call will fail, and the app shows LinkedIn's reason.

---

## How it works

### Generation

`POST /api/generate` validates the form with the same Zod schema the client uses, then calls OpenAI through the AI SDK's `generateText` with `Output.object(...)`. The output schema has three named variations (`professional`, `storytelling`, `casual`) plus a one-sentence central message. Each variation returns a title, hook, post and hashtags.

Authenticity is enforced in three layers:

1. **Prompt** (`src/lib/ai/prompts.ts`). The user's input becomes a delimited fact sheet with empty fields omitted, so the model is never nudged to fill gaps. The rules forbid invented experiences, quotes, people, numbers or achievements, exaggerated contributions, generic openers and em dashes. Profile URLs are never sent to the model.
2. **Post-processing** (`src/lib/content/text.ts`). Em dashes are removed, emojis are stripped when disabled, stray hashtags are moved out of the body, and hashtags are normalised. Character counts are computed server-side rather than trusted from the model.
3. **Editor checks** (`src/lib/content/quality.ts`). These flag over-limit posts, em dashes, cliché openers, the user's avoided phrases, and emoji or hashtag overload.

`POST /api/refine` runs the eight editing actions ("Make it shorter", "Improve the opening hook", and so on) under the same no-new-facts rules. Each AI change can be undone and redone.

### Storage modes

The client talks to one `DataStore` interface (`src/lib/store`):

- **Supabase mode:** route handlers plus Postgres, with Row Level Security on `users`, `drafts` and `published_posts`.
- **Local mode:** `localStorage`, used only when Supabase isn't configured. The UI labels this mode everywhere it matters.

Generated variations are saved as a draft automatically, so AI output is never lost.

### Auth

- **Clerk** handles sign-in (`/sign-in`, `/sign-up`), including Sign in with LinkedIn. `src/proxy.ts` runs `clerkMiddleware()`; the `(app)` layout calls `auth.protect()` and every route handler checks `auth()` itself.
- **Supabase** receives the Clerk session token (`accessToken` option on the client) and verifies it via third-party auth. Row Level Security compares `auth.jwt()->>'sub'` (the Clerk user id) with each row's owner column.

### LinkedIn

- **One login:** signing in with LinkedIn through Clerk, or clicking **Connect LinkedIn**, stores the LinkedIn access token in Clerk. Connect/Reconnect calls Clerk's `createExternalAccount` / `reauthorize` with the `w_member_social` scope.
- **Tokens:** the server reads the token with `clerkClient().users.getUserOauthAccessToken(userId, "linkedin_oidc")` when publishing. Tokens are never sent to the browser or stored in this app's database. Disconnect LinkedIn from the account menu (**Manage account → Connected accounts**).
- **Publishing:** `POST /api/publish` requires `confirmed: true`, which comes from the checkbox in the publish dialog. It calls `POST https://api.linkedin.com/rest/posts` with `LinkedIn-Version` and `X-Restli-Protocol-Version: 2.0.0`. Text is converted to LinkedIn's "little text" format: reserved characters are escaped and hashtags become `{hashtag|\#|tag}`, which stops posts being silently truncated. Expired or revoked tokens (401) prompt a reconnect. Permission (403), duplicate-content, rate-limit and version errors each get a specific message. Failed attempts are recorded in history.
- **Simulation:** only when LinkedIn env vars are missing, and only when explicitly requested. The server refuses to simulate once LinkedIn is configured.

### Scheduling

- **Schedule** in the editor or on **Calendar** picks a date and time (your local timezone, stored as UTC). The server checks the text, photos and LinkedIn permission right away, so problems surface while you're there, not at posting time. Edits saved after scheduling are what gets posted.
- **Publishing:** every minute the scheduler claims due drafts with a conditional update (`scheduled` → `publishing`), so a post is published once even if the timer and a cron call overlap. It reads the user's LinkedIn token from Clerk, posts with photos, records the result in Published posts, and marks the draft `published`.
- **Failures** (expired LinkedIn permission, rejected photo, LinkedIn error) put the draft back to `draft` with the reason. The calendar shows it in red with **Reschedule**. A post stuck in `publishing` for 10 minutes (crash or deploy mid-post) is never retried automatically, because it may already be live. It's returned to you with a note to check LinkedIn first.
- **Calendar** shows scheduled, failed and published posts by day: titles on larger screens, coloured dots on phones. Pick a day to see its posts and schedule a ready draft on it.

### Carousels

- **Make a carousel** in the editor (or **Carousels** in the menu) turns a post into 4:5 slides (1080 × 1350). **Split my post into slides** keeps your exact wording, with no AI: the first line becomes the cover, bulleted paragraphs become lists, and the last paragraph becomes the closing slide. **Write slides with AI** (`POST /api/carousel`) condenses the post into slide-sized lines and may use only what the post says.
- Six layouts (cover, point, list, quote, big number, closing), eight themes, and your name, photo and an optional line on every slide. Text shrinks to fit longer lines. Slides autosave to the draft (`drafts.carousel`, migration `0004_carousels.sql`).
- **Export** happens in the browser: each slide is drawn to a JPEG (`html-to-image`) and assembled into a PDF (`pdf-lib`). **Post** uploads the PDF through LinkedIn's Documents API (`/rest/documents?action=initializeUpload`, then PUT), and the post references it as `content.media` with a title, which LinkedIn shows as a swipeable carousel. Profile photos from LinkedIn or Clerk are served through `/api/avatar` (signed-in users, allow-listed hosts only) so they can be drawn into the PDF.

### Images

Photos are resized in the browser (longest edge 1600px, JPEG) and saved with the draft. When you publish, they're sent with the request and uploaded through LinkedIn's Images API (`initializeUpload` → PUT the bytes → reference the `urn:li:image:…` in the post). One photo is posted as `content.media`, two or more as a `content.multiImage` carousel, in the order shown. This uses the same `w_member_social` scope as text posts. Because up to 6 photos travel in one request, `next.config.ts` raises `experimental.proxyClientMaxBodySize` to 16 MB.

### Pricing and payments

Every account gets **3 free posts** (each Generate or Regenerate counts as one) and **2 free AI carousels** ("Write slides with AI" or "Rewrite with AI"). Splitting a post into slides and the editor's rewrite actions are free. After that, posts cost 1 credit and carousels 2, from a **₹69 pack of 50 credits** sold through Razorpay. The numbers live in `src/lib/billing/plans.ts`, which the landing page reads too.

- The server charges before generating and refunds if generation fails. A request with nothing left gets `402 PAYMENT_REQUIRED`, and the app shows the paywall.
- Usage and credit balances are kept in each user's Clerk **private metadata**, so they work with or without Supabase.
- Buying: `POST /api/billing/order` creates a Razorpay order, Checkout takes the payment, and `POST /api/billing/verify` checks the signature, reads the order back from Razorpay (owner, pack and amount) and adds the credits. `POST /api/billing/webhook` does the same from Razorpay's side. Each order is credited once.
- Updates for one user are serialized within a server process. Clerk metadata has no atomic update, so on several instances two simultaneous requests could race. For strict accounting, move the ledger to a database table.

### Mentions

Names are written as plain text. Clickable LinkedIn mentions need member URNs and API support, so the app doesn't pretend. Profile URLs are kept with the draft for tagging manually after publishing.

---

## Project structure

```
src/
  app/
    (app)/            dashboard, create, drafts, published, templates (settings now live in the account window)
    api/              generate, refine, drafts, published, settings, publish,
                      linkedin/status
    sign-in/ sign-up/ Clerk sign-in and sign-up pages
  components/
    create/           create studio (orchestrates form → generate → edit → publish)
    forms/            post form, tag/list inputs, date picker, image uploader
    editor/           variation tabs, editor, AI actions
    preview/          LinkedIn-style preview
    linkedin/         publish dialog
    dashboard/ drafts/ published/ settings/ templates/ layout/ shared/ ui/
  hooks/              variations (undo/redo reducer), resources, clipboard, LinkedIn connect + return
  lib/
    ai/               prompts, schemas, engine (OpenAI + error mapping)
    linkedin/         Posts and Images API client, Clerk token lookup, commentary escaping
    supabase/         Clerk-authenticated server client, error messages
    content/          text sanitising, quality checks
    data/ store/      Supabase repository, client DataStore (remote/local)
    validations/      Zod schemas shared by client and server
  proxy.ts            clerkMiddleware (Next 16 "proxy")
supabase/migrations/  schema + RLS
tests/                Vitest unit tests
```

## Deployment (Vercel)

1. Push to GitHub and import the repository in Vercel.
2. Add every variable from `.env.example` in **Project → Settings → Environment Variables**. Use your Clerk **production** instance keys.
3. Add the production Clerk instance's LinkedIn redirect URI to the LinkedIn app, and add the production Clerk domain to Supabase third-party auth.
4. Deploy. Generation routes set `maxDuration` (120s for generate, 60s for refine).
5. Scheduled posts: set `SUPABASE_SECRET_KEY` and `CRON_SECRET` (any long random string), then call `/api/cron/publish-scheduled` every minute. Vercel Cron sends `Authorization: Bearer $CRON_SECRET` automatically, for example `vercel.json` → `{ "crons": [{ "path": "/api/cron/publish-scheduled", "schedule": "* * * * *" }] }`. Per-minute crons need a Vercel Pro plan; Hobby allows only one run a day, so on Hobby use an external scheduler (such as cron-job.org or a GitHub Action) to call the URL with the same header.

Note: the built-in rate limiter is in-memory per server instance. For strict quotas across instances, back it with Redis or Upstash.

## Next steps

- Move draft images from Postgres to Supabase Storage.
- Streaming generation (`streamText` + partial output) so variations appear as they're written.
- Shared rate limiting (Upstash) and error monitoring.
