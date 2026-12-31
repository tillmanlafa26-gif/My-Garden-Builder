# Store release guide for My Garden Builder

This guide is for Nate Tillman. You do not need to be a developer to follow it. A helper can run the technical commands if needed.

The website stays on Vercel at [https://my-garden-builder.vercel.app](https://my-garden-builder.vercel.app). Do not turn that site off. The Android and iPhone apps use the same accounts and the same garden data.

The first store target is **Google Play**. The iPhone App Store comes after that. You do not need a Mac.

## What you must do yourself

These steps cannot be done from the code alone:

1. Create a Google Play Console account and pay the one-time $25 fee.
2. Create an Apple Developer account later and pay $99 per year.
3. Create an upload keystore and keep the passwords somewhere safe.
4. Add the GitHub secrets listed below.
5. Apply the new Supabase migration.
6. Put the live Supabase keys into GitHub so the Android build can sign in.
7. Capture screenshots, fill in the store forms, and submit.

Do not put the keystore, passwords, or API keys into the Git repository or into a chat.

## Before any store upload

### 1. Apply the database update

In the Supabase project for My Garden Builder, open **SQL Editor** and run the newest migration file:

`supabase/migrations/20261231190000_store_release_safety.sql`

If earlier migrations were never applied, run every file in `supabase/migrations/` from oldest to newest first.

This update lets members agree to the terms, delete their own account, and lets you remove reported posts from the Feed Moderation panel.

### 2. Confirm the public pages

After the website is updated on Vercel, open these addresses and make sure they load:

- Privacy: [https://my-garden-builder.vercel.app/privacy](https://my-garden-builder.vercel.app/privacy)
- Terms: [https://my-garden-builder.vercel.app/terms](https://my-garden-builder.vercel.app/terms)
- Account deletion: [https://my-garden-builder.vercel.app/account/delete](https://my-garden-builder.vercel.app/account/delete)

Google Play asks for the deletion page address.

### 3. Optional keys

Plant search and the garden assistant stay off until `OPENAI_API_KEY` and `PERENUAL_API_KEY` are set in Vercel. The store app can still launch without them. The planner, journal, calendar, and feed do not need those keys.

## Google Play, step by step

### Create the Play Console account

1. Go to [https://play.google.com/console](https://play.google.com/console).
2. Sign in with the Google account you want to own the app.
3. Choose a **personal** account, not an organization, unless you later form a company.
4. Pay the one-time **$25** registration fee.
5. Complete identity checks if Google asks. This can take a few days.

Use your personal name, Nate Tillman, as the developer name unless you later choose a different public name.

### Create the upload keystore

The upload keystore is a password-protected file that proves updates come from you. If you lose it, publishing updates becomes much harder.

On a computer with Java installed, run:

```text
keytool -genkeypair -v -keystore upload-keystore.jks -alias mygardenbuilder -keyalg RSA -keysize 2048 -validity 10000
```

It will ask for:

- a keystore password
- your name and location
- a key password, which can be the same as the keystore password

Keep `upload-keystore.jks` off GitHub. Save the passwords in a password manager.

Turn the file into text for GitHub:

```text
base64 -w 0 upload-keystore.jks > upload-keystore.jks.base64.txt
```

On Windows PowerShell:

```text
[Convert]::ToBase64String([IO.File]::ReadAllBytes("upload-keystore.jks")) | Set-Content -NoNewline upload-keystore.jks.base64.txt
```

### Add GitHub secrets

In the GitHub repository, open **Settings → Secrets and variables → Actions → New repository secret**.

Add these names exactly:

| Secret name | What to paste |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | The contents of `upload-keystore.jks.base64.txt` |
| `ANDROID_KEYSTORE_PASSWORD` | The keystore password |
| `ANDROID_KEY_ALIAS` | `mygardenbuilder` |
| `ANDROID_KEY_PASSWORD` | The key password |
| `VITE_SUPABASE_URL` | The same Supabase URL used on Vercel |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | The same public Supabase key used on Vercel |

Never add the Supabase service-role key.

### Download the Android App Bundle

1. Open the repository **Actions** tab.
2. Open **Android release bundle**.
3. Run the workflow, or wait for it to run after the store changes are on `main`.
4. Open the finished run and download **my-garden-builder-release-aab**.
5. Unzip it. The file you upload to Play ends in `.aab`.

If the keystore secrets are missing, the workflow still builds a bundle so the project can be checked, but Play will not accept an unsigned or debug-signed file for production. Add the secrets, then run the workflow again.

App id: `com.natetillman.mygardenbuilder`  
Current version name: `1.0.1`  
Current version code: `2`

Every later upload must use a higher version code.

### Create the app listing

1. In Play Console, choose **Create app**.
2. App name: **My Garden Builder**
3. Default language: English (United States)
4. App or game: **App**
5. Free or paid: **Free**
6. Accept the declarations.

Then fill in **Dashboard** tasks:

- Privacy policy: `https://my-garden-builder.vercel.app/privacy`
- App access: some features need a login. Provide a test adult account, or explain that reviewers can create an 18+ account.
- Ads: **No ads**
- Content rating: complete the questionnaire honestly. The app has user posts and photos, so expect a higher rating than a simple utility. Target audience is **18 and older**. Do not select children.
- Target audience: **18+**
- News app: no
- COVID-19: no
- Data safety: use the summary below
- Government apps: no
- Financial features: none for this launch
- Health: the app is a garden planner, not a medical app

Store listing draft is at the end of this guide.

### Closed testing for a new personal account

New personal Play accounts must run a closed test before production:

1. Create a closed testing track.
2. Upload the `.aab`.
3. Add **at least 12 testers**.
4. Keep the test running for **at least 14 days**.
5. Testers must actually opt in with the link Google gives you.

After that, you can apply for production access and submit the production release.

### Data safety summary

Use this as the starting answers. Recheck them against the live app before you submit.

Collected if the person creates an account:

- Email address, for sign-in
- Date of birth, to enforce the 18+ rule. Not shown publicly
- Display name, optional bio, optional growing zone, optional profile photo
- Garden plans, plants, tasks, watering, calendar, journal, and private garden photos, synced only for that account
- Feed posts, comments, likes, follows, blocks, and reports
- Optional coarse or precise location, only if the person allows location for weather

Not collected:

- No ads
- No sale of personal data
- No payment card data in this launch

Shared with service providers:

- Supabase, for accounts, database, and photo storage
- Vercel, for the website and protected plant/AI routes
- Open-Meteo, for weather if location or a saved place is used
- Perenual, only if plant search is turned on
- The AI provider, only if the garden assistant or photo analysis is turned on

Users can request deletion in the app and at `https://my-garden-builder.vercel.app/account/delete`.

Data is encrypted in transit (HTTPS). Account data is not used for advertising.

### Content rating and community safety

The app has a social feed. Members can:

- report a post, comment, member, or banner
- block a member
- agree to the Terms of Use

You review reports in **Feed → Moderation** after your account is added to `garden_admin.owners`. You can hide a banner, remove a reported post or comment, or mark a report reviewed. To suspend someone, disable the user in Supabase Authentication.

Check reports regularly after launch.

## Apple App Store, after Google Play

You still do not need a Mac.

1. Enroll at [https://developer.apple.com](https://developer.apple.com) as an individual. The fee is **$99 per year**.
2. In App Store Connect, create the app with bundle id `com.natetillman.mygardenbuilder`.
3. Use a cloud build service that has Mac machines, such as Codemagic, Ionic Appflow, Expo EAS, or GitHub Actions macOS runners.
4. The `ios` folder in this repository is the starting project. The cloud service should:
   - install Node.js 22
   - run `npm ci`
   - run `npm run build`
   - run `npx cap sync ios`
   - archive and upload to TestFlight
5. Add the same privacy, terms, and deletion URLs.
6. Test with TestFlight, then submit for review.

Apple rejects apps that are only a wrapped website. This project bundles the app files inside the native shell and adds camera/photo picking, local watering reminders, a splash screen, offline handling, and Android back-button support. Keep those features in the iPhone build.

Paid subscriptions are not in this launch. When you add them later, use Google Play Billing and Apple In-App Purchase. Do not put Stripe checkout inside the store apps.

## Store listing draft

**Title:** My Garden Builder

**Short description (80 characters max):**  
Plan a real garden, track plants, and share growing notes with other adults.

**Full description:**

My Garden Builder helps you plan a garden that fits your actual space.

Start with measurements or a photo of the area, see what can fit, and keep a practical plant list, watering schedule, calendar, and journal. You can use the planner without an account. An optional account, for adults 18 and older, syncs a garden across devices and opens the community feed.

What you can do:

- Design outdoor beds or an indoor plant setup
- Map a garden photo and keep a build and planting plan
- Track plants, watering, harvests, and notes
- Look up plant information when the plant library is enabled
- Share garden updates with other signed-in adults
- Report or block members if something is wrong

Garden planning numbers are estimates. Always check local rules, utilities, and plant labels before you dig or build.

Accounts are 18+ only.

**Category:** Lifestyle  
**Secondary category if asked:** House & Home

**Contact email:** use the support email you want the public to see. The app currently lists `tillmanlafa26@gmail.com`. Change that in `src/data/storeContact.js` if you want a different public address.

## Screenshots to capture

Use a phone-sized screen, about 1080 × 1920 or the Play phone requirement shown in Console.

Capture:

1. Home / planner start
2. Garden designer or saved garden plan
3. Plants list
4. Calendar or watering reminders
5. Journal
6. Feed, signed in
7. Privacy or terms page
8. Account deletion page

Avoid screenshots that show another person's private information. Use a test account.

## After launch

- Keep the Vercel site running. The phone apps call that site for plant search and the garden assistant.
- Raise the Android `versionCode` before every new Play upload.
- Apply new Supabase migrations before shipping features that need them.
- Recheck Data safety if you turn on AI, plant search, analytics, or payments.
