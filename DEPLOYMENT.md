# My Garden Builder — Development & Deployment

## Architecture

My Garden Builder is a full-stack Vite application.

- `src/` — React frontend
- `backend/` — server-side application code
- `api/` — thin Vercel Function entry points
- `supabase/` — database configuration and SQL migrations
- `public/` — PWA/service-worker assets

Production uses Vercel Functions for the Node backend and Supabase for authentication/PostgreSQL/storage.

## Local development

Install packages first:

```powershell
npm install
```

Then start the complete local application:

```powershell
npm run dev
```

That starts the local backend on port 8787 and the Vite frontend on port 5173. Vite proxies `/api/*` to the backend.

You can also run the two processes separately:

```powershell
npm run dev:api
npm run dev:web
```

Backend health check:

```text
http://127.0.0.1:8787/api/health
```

## Environment variables

Copy `.env.example` to `.env` for local development. Never commit the real `.env`.

Server-only values:

```text
OPENAI_API_KEY
OPENAI_GARDEN_MODEL
OPENAI_GARDEN_VISION_MODEL
PERENUAL_API_KEY
PERENUAL_API_BASE_URL
BACKEND_PORT
```

The Perenual key is intentionally server-only. Do not use `VITE_PERENUAL_API_KEY`.

Public Supabase browser configuration:

```text
VITE_SUPABASE_URL
VITE_SUPABASE_PUBLISHABLE_KEY
```

`VITE_SUPABASE_ANON_KEY` remains supported as a backward-compatible fallback.

Never place a Supabase service-role or secret key in a `VITE_` variable.

## Supabase database

The repository is now initialized as a Supabase CLI project with `supabase/config.toml`.

Install the Supabase CLI as a project dependency when you are ready to work with the hosted database:

```powershell
npm install supabase --save-dev
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
```

Apply migrations in timestamp order:

1. `20261011_0001_initial_garden_schema.sql`
2. `20261101_0002_builder_data_layer.sql`
3. `20261102000000_persistence_hardening.sql`
4. `20261102041005_user_id_fk_indexes.sql`
5. `20261102042136_restrict_function_execute.sql`
6. `20261201163000_age_gate_and_social.sql`
7. `20261204170000_display_name_change_limit.sql`
8. `20261204170100_private_garden_suggestions.sql`

Link to a staging database before testing the preview. Do not point migration smoke tests at production. Preview first:

```powershell
npx supabase db push --dry-run
```

Then apply:

```powershell
npx supabase db push
```

## Production build

```powershell
npm install
npm run build
```

The build output is `dist/`.

## Vercel

Configure these server environment variables in Vercel:

```text
OPENAI_API_KEY
OPENAI_GARDEN_MODEL
OPENAI_GARDEN_VISION_MODEL
PERENUAL_API_KEY
```

When cloud sync is enabled, also configure:

```text
VITE_SUPABASE_URL
VITE_SUPABASE_PUBLISHABLE_KEY
```

After changing Vercel environment variables, create a new deployment so the Vite build receives the public Supabase values.

For an existing linked Vercel project, configure the Preview and Production environments separately. Test the account-name quota and private suggestion submission against a staging Supabase database before deploying to production. See `README.md` and `V1_QA_CHECKLIST.md`.

The plant, assistant, and vision API routes require a signed-in Supabase user whose profile birthday is 18 or older. `/api/health` stays public.

## PWA testing

Use a production build or deployed URL when testing the service worker.

Verify:

- direct route reloads
- installability
- offline app shell
- local garden persistence
- `/api/health`
- AI assistant
- garden photo analysis
- plant library
- Supabase sign-in and cloud sync, when configured

API GET responses are deliberately excluded from the service-worker app cache. The plant library maintains its own runtime cache instead.

## Account recovery release check

- My Garden Builder signs in with an email address. The public display name is not a username and must not be used to disclose a user's sign-in email. The in-app email help points users to their own inbox, password manager, or a device that is still signed in.
- In Supabase Authentication → URL Configuration, allow the exact callback `https://my-garden-builder.vercel.app/account/reset-password`. For staging, add the exact staging callback against its own Auth project. Do not allow arbitrary hosts or broadly wildcard production callback URLs.
- Keep the password-recovery email template on Supabase's confirmation URL (`{{ .ConfirmationURL }}`) for the PKCE flow. Disable email-provider link tracking on these links. The same browser profile must request and open the link, though a new tab is fine.
- Keep `VITE_ENABLE_PASSWORD_RESET` unset or `false` until the Auth sender is ready. Show/Hide and the sign-in email guide are available either way. Set `VITE_ENABLE_PASSWORD_RESET=true` for a correctly configured deployment and rebuild it.
- Set up a verified custom SMTP sender before rolling this out publicly. Supabase's built-in sender limits messages to project-team addresses. See [Supabase's custom SMTP guide](https://supabase.com/docs/guides/auth/auth-smtp). Use the provider's secure setup screen for credentials.
- Before promoting the full change, use a dedicated adult test account with a mailbox you control. From Settings → Account & Cloud Sync, confirm both recovery links and Show/Hide. Request a reset, open the latest email link in the same browser, set a new password, and sign in with it. Confirm a reused or expired link offers a new request instead of allowing a password update. Verify that the reset request shows the same status for either an eligible or unknown email. Don't submit real member addresses as test data.
