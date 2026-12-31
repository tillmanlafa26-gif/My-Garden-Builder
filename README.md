# My Garden Builder

A mobile-friendly, build-first garden planner. Start with dimensions or a mapped photo, see what fits, and save a plan and materials on this device without an account. Accounts are optional and 18+ only; they enable cloud sync and the Feed.

The app is a React + Vite PWA. Vercel hosts the site and the `/api` routes. Supabase hosts accounts, the database, and photos.

## Planning and release checks

The manual planner works without the optional AI or online plant-library integrations. For photo-guided layouts, mark the usable boundary and keep-clear areas, then confirm actual measurements. A photo does not establish reliable real-world dimensions on its own. Review board cuts, bag volumes, and the printable build plan in **My Garden** after saving.

For a new environment, set up the Supabase and Vercel projects below. Use a preview with a dedicated test account before promoting to production. See [the QA checklist](V1_QA_CHECKLIST.md) for the mobile guest, printing, and cross-device test scenarios.

## 1. Install and build locally

Use Node.js 22.

```powershell
npm ci
npm run dev
```

`npm run dev` starts the API on `http://127.0.0.1:8787` and the site on `http://localhost:5173`. The site calls `/api/...`, and Vite forwards those calls to the API.

Check the API:

```text
http://127.0.0.1:8787/api/health
```

You should see `"status": "ok"`. `/api/health` is public. The plant search, garden assistant, and photo analysis routes require a signed-in 18+ account.

Production build:

```powershell
npm test
npm run build
```

The built site is in `dist/`. Commit `package-lock.json` with the project so Vercel can run `npm ci`.

## 2. Create the Supabase project

1. Go to [supabase.com](https://supabase.com) and create a new project. Save the database password somewhere safe.
2. Open **Project Settings → API**.
3. Copy the project URL into `VITE_SUPABASE_URL`.
4. Copy the **publishable** key (the anon key also works) into `VITE_SUPABASE_PUBLISHABLE_KEY`.
5. Do not copy the service-role or secret key into this app.

For local development, put those values in `.env` (copy from `.env.example`). Restart `npm run dev` after changing `.env`.

### Run the SQL migrations

Install the Supabase CLI once, from this folder:

```powershell
npm install supabase --save-dev
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
```

`YOUR_PROJECT_REF` is the short id in the project URL: `https://YOUR_PROJECT_REF.supabase.co`.

Apply the files in `supabase/migrations/` in timestamp order:

1. `20261011_0001_initial_garden_schema.sql`
2. `20261101_0002_builder_data_layer.sql`
3. `20261102000000_persistence_hardening.sql`
4. `20261102041005_user_id_fk_indexes.sql`
5. `20261102042136_restrict_function_execute.sql`
6. `20261201163000_age_gate_and_social.sql`
7. `20261204170000_display_name_change_limit.sql`
8. `20261204170100_private_garden_suggestions.sql`
9. `20261219180000_member_page_customization.sql`
10. `20261220144500_publish_member_banners_immediately.sql`
11. `20261220155200_owner_moderation.sql`
12. `20261220162400_member_page_design_codes.sql`
13. `20261231190000_store_release_safety.sql`

Preview, then apply:

```powershell
npx supabase db push --dry-run
npx supabase db push
```

You can also open the Supabase **SQL Editor** and paste each file, oldest first. Apply every file, including `20261231190000_store_release_safety.sql`, before a store release. That last file adds terms acceptance, in-app account deletion, and owner actions on reported posts.

### Auth settings

In **Authentication → Providers → Email**, leave email sign-in on.

For an easier first test, you can turn **Confirm email** off. Sign-up then returns a session immediately. If you leave confirmation on, the app tells the new member to check their email before cloud sync starts. The birthday is still checked when the account row is created, before the email is confirmed.

In **Authentication → URL configuration**, set:

- Site URL: `http://localhost:5173` while you are testing locally
- Redirect URLs: `http://localhost:5173`, your Vercel address, for example `https://your-app.vercel.app`, and the native app origins `https://localhost` and `capacitor://localhost`

After you deploy, change the Site URL to the Vercel address.

The sign-up form sends the birthday in user metadata as `date_of_birth` (`YYYY-MM-DD`). The database trigger rejects the account if that date is missing or under 18. If you create a test user from the Supabase dashboard, add the same `date_of_birth` metadata or the insert will fail.

### What stays private

Garden plans, plants, tasks, supplies, watering, calendar events, journal entries, and garden-space photos are visible only to the signed-in owner. Garden-space photos upload to the private `garden-photos` bucket when you sync.

Feed posts are different. Post text, optional post photos, display name, avatar, bio, and growing zone can be read by other signed-in adults. Birthdays are not included. The `post-photos` bucket holds avatars and post photos.

## 3. Put the environment variables on Vercel

Create a new Vercel project from this Git repository. Use these settings if Vercel does not detect them:

- Framework preset: Vite
- Install command: `npm ci`
- Build command: `npm run build`
- Output directory: `dist`

Add these environment variables for Production (and Preview if you use preview URLs). Then redeploy. The `VITE_` values are baked into the browser build, so a new deployment is required after you change them.

| Name | Where it is used |
| --- | --- |
| `VITE_SUPABASE_URL` | Browser sign-in, and the API when it checks the user token |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Same as above. The anon key is an accepted fallback |
| `OPENAI_API_KEY` | Server only. Garden assistant and photo analysis |
| `PERENUAL_API_KEY` | Server only. Online plant library |
| `OPENAI_GARDEN_MODEL` | Optional. Defaults to `gpt-5.6-luna` |
| `OPENAI_GARDEN_VISION_MODEL` | Optional. Defaults to the garden model |
| `PERENUAL_API_BASE_URL` | Optional. Defaults to `https://perenual.com/api/v2` |

Do not add `VITE_PERENUAL_API_KEY`. The plant key must stay on the server.

After the deploy finishes, open:

```text
https://YOUR-APP.vercel.app/api/health
```

A healthy response looks like:

```json
{
  "status": "ok",
  "service": "my-garden-builder-backend",
  "integrations": {
    "openAi": true,
    "perenual": true,
    "supabaseClient": true
  }
}
```

`integrations` tells you which keys the server can see. `true` means the variable is set. It does not mean the outside service accepted the key.

## 4. How the API is protected

`/api/plants`, `/api/garden-assistant`, and `/api/garden-vision` require:

- a signed-in Supabase user (the browser sends the access token)
- a profile birthday that is 18 or older
- a per-user limit stored in Supabase, plus a short in-memory burst limit

Limits for each signed-in user:

- Plant library: 60 requests every 10 minutes
- Garden assistant: 12 requests every 10 minutes
- Photo analysis: 8 requests every 10 minutes

A single server copy also slows bursts (about 40 requests a minute per IP). The Supabase counter is the one that still works across Vercel copies. If the latest migration is missing, those routes answer `503` instead of calling OpenAI or Perenual.

## 5. How to test the age gate

1. Start the app with the Supabase variables set.
2. Open the site in a private window so you are signed out.
3. On the welcome screen, choose **Create your account**.
4. Enter a date of birth under 18, plus an email and a password of at least 6 characters.
5. The form should say `You must be 18 or older to create an account` and should not create the user.
6. Enter a date of birth that is 18 or older and submit again.
7. In Supabase, open **Authentication → Users** and **Table Editor → profiles**. The new profile should have `date_of_birth`, and there should be no under-18 row.

The same birthday field is in the menu → **Settings → Account & Cloud Sync**.

## 6. How to test the feed

1. Sign in with an 18+ account on a phone-sized window.
2. Open **Feed** in the bottom navigation. You should see **Discover** and **Following**.
3. Write a short post, optionally add a photo, and press **Share**. It appears at the top of Discover.
4. Open the gardener's name. Follow them from the profile page.
5. Sign in as a second 18+ account, open **Following**, and confirm that account only sees people they follow.
6. Like the post, add a comment, then delete that comment as its author.
7. Use **Report** and **Block**. Blocking removes that member's posts from your feed. Your garden plan on **Garden** should be unchanged and should not appear in the feed.
8. Scroll to the bottom of a long Discover list. Older posts load a page at a time, newest first.

Private garden data is still loaded only for the signed-in owner. The feed reads `posts` and `public_profiles`, not the garden tables.

## Scripts

```text
npm run dev       local site + API
npm run dev:web   site only
npm run dev:api   API only
npm run build     production build
npm run lint      ESLint
npm run preview   serve the production build
npm run native:sync  build the website and copy it into the Android/iOS projects
```

Store packaging notes are in [docs/STORE_RELEASE.md](docs/STORE_RELEASE.md).

## Review private suggestions

After the private-suggestions migration is applied, signed-in adult members can use **App Menu → Suggestion Box**. The database permits up to three new suggestions per account per rolling 24 hours. Suggestions do not appear in the Garden Feed, and neither guests nor signed-in members can read the suggestions table through the app API.

Project administrators can review them in **Supabase Dashboard → Table Editor → public → garden_suggestions**, sorted by `created_at` newest first. Use this private dashboard rather than publishing or sharing its rows. No additional secret or email integration is required.

## Member pages and image moderation

After the member-page migrations are applied, an adult member can open **Feed → My Garden Page → Customize my garden page**. Themes, section order, featured posts and Spotify track/playlist settings are validated on the server. Only existing Feed posts may be featured; private plans cannot be published here. Spotify connections are made only after a visitor clicks **Load Spotify player**.

A custom banner publishes immediately after the member confirms the image rules; only one compressed JPEG per profile is stored. Project admins can review reports and hide a specific version as described in [the private moderation runbook](supabase/docs/member-page-moderation.md). User image reports are kept separately from general content reports. Nothing is sent by email.

Existing reporting locations in **Supabase Dashboard → Table Editor**:
- `content_reports`: Feed post and member profile reports. The schema also supports comment reports, but the app does not expose that control yet.
- `garden_suggestions`: private feature, bug and general feedback.
- `member_banner_reports`: private reports about approved custom banners.

### Garden Page design codes

Open **Settings → Account & Cloud Sync → Design your page**. Design controls include theme, accent, card style, spacing, headings, and banner height. Use a built-in preset or paste version 1 JSON under **Presets and design code**, then select **Apply to preview** and **Save page settings**. The built-in AI prompt lists supported keys and values. For example:

```json
{"version":1,"theme":"woodland","accent":"fern","cards":"outline","heading":"classic"}
```

Design codes contain visual settings and optional section order only. They do not include custom photos, music links, accounts, or featured-post IDs. Both the editor and the save endpoint accept only enumerated settings; there is no execution or display of arbitrary HTML, CSS, or scripts.
