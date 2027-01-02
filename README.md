<div align="center">

<img src="public/favicon.svg" alt="" width="72" height="72">

# ClassTime

A class timetable that stays correct when the schedule changes: classes get moved, cancelled, switched to online, or run past the end of their block.

[![Nuxt 4](https://img.shields.io/badge/Nuxt-4-00DC82?logo=nuxt&labelColor=020420)](https://nuxt.com)
[![Nuxt UI 4](https://img.shields.io/badge/Nuxt%20UI-4-00DC82?logo=nuxt&labelColor=020420)](https://ui.nuxt.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&labelColor=020420)](https://www.typescriptlang.org/)
[![Cloudflare D1](https://img.shields.io/badge/Cloudflare-Workers%20%2B%20D1-F38020?logo=cloudflare&labelColor=020420)](https://developers.cloudflare.com/d1/)

</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/beranda-gelap.webp">
  <img src="docs/beranda-terang.webp" alt="ClassTime home page: the next class, schedule changes, a strip of semester weeks, and one week's timetable">
</picture>

<sub>The interface is in Indonesian. All screenshots use sample data.</sub>

## The story

ClassTime started as a timetable site for a single university class, PSIK25B. The first version was built around a fixed weekly schedule, but the real semester was never that tidy:

- A semester has two blocks, and some subjects run one or two meetings past the end of their block, or finish early.
- A subject can meet two or three times a week.
- Some classes move for good. Others move for a single meeting, sometimes to an earlier time.

So the data model was redesigned and the interface rebuilt from scratch, with one goal: a student opens the site once and knows where and when the next class is, and what is different from usual.

## What it does

### For students

<table>
  <tr>
    <td width="50%"><img src="docs/ponsel.webp" alt="Home page on a phone, light mode"></td>
    <td width="50%"><img src="docs/ponsel-jadwal.webp" alt="Daily timetable on a phone, dark mode"></td>
  </tr>
</table>

- **The next class** is the page headline, with its time and room.
- **Schedule changes** for this week and next week appear right below it.
- **The weekly timetable** marks moved and cancelled meetings at their original time, so a change is hard to miss.
- **Tasks, events, and notes** can be filtered by subject.
- **Lecturer contacts** link straight to WhatsApp, and to the lecturer's staff record when one is set.
- **Push notifications** are opt-in per device, with a choice of what to receive: schedule changes, new tasks, events and notes, and reminders. No account needed.
- **The latest data is kept on the device** as a fallback when the connection drops.

### For class admins

![Change form: a week-by-week preview on the right and an overlap warning below](docs/ubah-bentrok.webp)

- **Change one meeting, move a class for good, or cancel it.** The result is shown week by week before saving, and changes that overlap another class are refused.
- **Set up blocks** and see the whole semester on one timeline.
- **Sync public holidays** from an API, then choose which changes to apply.
- **Manage subjects, tasks, events, and lecturers.**
- **Transcribe a class recording** in Indonesian or English, right on the device. The text can be added to a subject by hand, or an AI model can suggest the tasks, events, and notes mentioned in it, each with its source quote. An admin reviews every suggestion before it is saved.
- **Manage their own account:** change their name and password, or delete the account.
- **Read the guide** at `/guide`, linked from the navigation and the dashboard. It is public and has a section for students too.

### Roles

| | Admin | Superadmin |
| :--- | :---: | :---: |
| Manage the timetable, tasks, holidays, and lecturers | ✓ | ✓ |
| Change their own name and password | ✓ | ✓ |
| Delete their own account | ✓ | – |
| Add, rename, reset the password of, or delete admins | – | ✓ |
| Set up the AI service | – | ✓ |

There is one superadmin, set up on the first visit to the login page. It cannot be deleted, so the site always has someone who can manage admins.

![Timeline of the blocks in one semester](docs/blok.webp)

## Technical decisions

**Changes are stored per meeting, not written over the schedule.** Regular classes live in one table. Exceptions (moved, cancelled, extra) live in another, and moved or cancelled meetings point to their original date. Undoing a change means deleting one row. A permanent move leaves past weeks untouched.

**One set of timetable logic for everything.** The functions in [`shared/utils/week.ts`](shared/utils/week.ts) build a week without depending on the database or the interface. The home page, the admin preview, and the server's overlap check all use them, so the preview matches what gets saved.

**Overlaps are checked on the server.** The form warns early, but the server decides. Only new overlaps are refused, so existing data that already overlaps can still be fixed.

**External data is not trusted blindly.** The holiday API used earlier turned out to return wrong dates for 2027. Holidays are now stored in the database, and an admin reviews every sync before it is applied.

**Access is checked against the database on every change.** A login cookie can outlive the account behind it, so the server looks the account up each time instead of trusting the cookie. Deleting an admin takes effect right away, and changing a password signs out every other device.

**Passwords are hashed in the browser.** Argon2id at a safe strength needs far more than the 10 ms of CPU time that Workers allows on the free plan. So the browser turns the password into a login key with Argon2id, and the server stores only a salted SHA-256 hash of that key. The password never leaves the device, and a leaked database cannot be used to sign in. Since checking a key is cheap, login attempts are limited in D1.

**Notifications go through a queue.** FCM takes one request per device, and Workers limits the requests in one run. Messages are stored in D1 first: the first 40 devices are notified right away, and a job that runs every minute sends the rest, retries failures, and prepares reminders.

**Recordings never leave the device.** Transcription runs in a Web Worker with [tinyasr](https://github.com/dkaraush/tinyasr) compiled to WebAssembly. The audio is decoded in short pieces, so a two-hour recording does not fill a phone's memory. The speech models are served from R2 and kept in the browser's Cache Storage, so each device downloads them once. Only the text is sent to the AI service, and only when an admin asks for suggestions.

**Images are checked and cleaned up.** Photos are shrunk in the browser before uploading, which also removes their location data. The server decides the file type from its content, so an SVG or HTML file cannot pass as an image. Once a day, images older than a week that no description uses are deleted from R2.

**AI output is treated as untrusted.** It must match a fixed JSON format, wrong dates are emptied instead of guessed, its text is never used as HTML, and quotes that do not appear in the transcript are flagged. The API key is encrypted in D1 with a key derived from `NUXT_APP_SECRET`, and is never sent back to the browser.

**Only the guide is rendered at build time.** Its content never changes between builds, so it is served as plain HTML. Every other page shows live data and renders in the browser.

**Sample data follows today's date.** The seeder calculates its dates from the day it runs, so development always happens in the middle of a semester.

**The riskiest parts are tested against real SQLite.** Tests for the timetable and holiday services and the seeder run on an actual database instead of mocks.

## Tech stack

| Area | Used |
| :--- | :--- |
| App | [Nuxt 4](https://nuxt.com), Vue, TypeScript |
| Interface | [Nuxt UI 4](https://ui.nuxt.com), [Tailwind CSS 4](https://tailwindcss.com) |
| Data | [Cloudflare D1](https://developers.cloudflare.com/d1/) (SQLite), [Drizzle ORM](https://orm.drizzle.team) |
| Login | [nuxt-auth-utils](https://github.com/atinux/nuxt-auth-utils), Argon2id in the browser with [hash-wasm](https://github.com/Daninet/hash-wasm) |
| PWA | [@vite-pwa/nuxt](https://vite-pwa-org.netlify.app/frameworks/nuxt) |
| Files | [Cloudflare R2](https://developers.cloudflare.com/r2/) |
| Transcription | [tinyasr](https://github.com/dkaraush/tinyasr) (WebAssembly), [Mediabunny](https://mediabunny.dev) |
| AI suggestions | Any service with an OpenAI compatible Chat Completions API |
| Notifications | [Firebase Cloud Messaging](https://firebase.google.com/docs/cloud-messaging) |
| Quality | Vitest, ESLint, `vue-tsc` |
| Deployment | Cloudflare Workers Builds |

## Running it locally

You need Node.js 22 or later and `pnpm`.

```bash
pnpm install
```

### Set up the local database

Copy `.env.example` to `.env` and fill it in, then run:

```bash
pnpm db:migrate:local
pnpm db:seed:local
```

The seeder creates sample data dated from today: the current week is always early in Block 2, with classes that have been moved, cancelled, or carried over from Block 1. Holidays come from the API. To start over, for example after a few weeks:

```bash
pnpm db:reset:local
pnpm db:seed:local
```

Both commands only touch the database on your computer. Admin accounts are kept.

### Admin accounts

A new site has no accounts. Open the login page and it asks you to set up the superadmin:

1. Enter `USER0_USERNAME`, and `USER0_PASSWORD` as the setup code.
2. Choose the password you will sign in with from then on.

This works only until a superadmin exists. `USER0_PASSWORD` is not the account's password and is not used again. The superadmin adds other admins from the **Admin** page in the dashboard.

### Start the development server

```bash
pnpm dev
```

Open `http://localhost:3000` in your browser.

### Change the app name

The default name is ClassTime. To use another one, set it in `.env`:

```bash
NUXT_APP_NAME=OurClass
```

The name appears in the navigation, tab title, link previews, and the installed app (PWA). It is read at build time, so rebuild or redeploy after changing it.

The app icons contain no name. They are generated with `python3 scripts/generate_pwa_icons.py`.

### Turn on transcription and AI suggestions

Copy the speech models (67 MB) from [Hugging Face](https://huggingface.co/TelegramMessenger/TinyASR) to the local R2 bucket. This is needed once:

```bash
pnpm models:sync:local
```

AI suggestions are optional. Sign in as the superadmin, open **Setelan AI** in the dashboard, and enter the API address, model name, and key of any OpenAI compatible service. Plain `http` is only accepted for services on your own computer.

### Turn on push notifications

Optional. Without these settings the site works as usual and the Notifications section is hidden.

1. Create a project in the [Firebase console](https://console.firebase.google.com/), then add a **web app** to it.
2. Copy `apiKey`, `projectId`, `messagingSenderId` and `appId` from the web app's configuration to the matching `NUXT_PUBLIC_FIREBASE_*` lines in `.env`.
3. In **Project settings → Cloud Messaging → Web Push certificates**, generate a key pair. Put the public key in `NUXT_PUBLIC_FIREBASE_VAPID_KEY`.
4. In **Project settings → Service accounts**, generate a private key. Put the whole JSON file on one line, inside single quotes, in `NUXT_FCM_SERVICE_ACCOUNT`. This one is a secret: never commit it.

For the live site, set the same values in Cloudflare as described in [Deploying](#deploying).

The service worker is only built for production, so test notifications with `pnpm build` and `pnpm preview`, not `pnpm dev`. On iPhone and iPad, notifications only work after the site is added to the Home Screen.

## Deploying

The site is deployed by [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/): Cloudflare builds and deploys every push to `main`. Nothing about the live site is stored in this repository.

### 1. Create the database and bucket

In the [Cloudflare dashboard](https://dash.cloudflare.com/):

1. Create an empty D1 database named `classtime` and copy its ID.
2. Turn on R2, then create a bucket named `classtime`. It holds the speech models in `asr-models/` and the images from task descriptions in `images/`. Keep it private: the site serves the files itself.

### 2. Connect the repository

Create a Worker from this repository. Its name must match `name` in `wrangler.jsonc`, which is `classtime`.

| Setting | Value |
| :--- | :--- |
| Production branch | `main` |
| Build command | `pnpm build` |
| Deploy command | `pnpm run deploy` |
| Preview builds | Off, so test versions never use the live database |

Write `pnpm run deploy`, not `pnpm deploy`: the short form is a different, built-in pnpm command.

The API token that Workers Builds creates cannot change D1 databases, so migrations would fail. Open **My Profile → API Tokens**, edit that token, and add **Account → D1 → Edit**. Make sure it also has **Account → Workers R2 Storage → Edit**, which copies the speech models.

The first build fails until the next step is done. That is expected.

### 3. Add the build variables

In **Settings → Build → Build variables and secrets**. These are read while building, so redeploy after changing one.

| Variable | Needed | Value |
| :--- | :--- | :--- |
| `DEPLOY_D1_DATABASE_ID` | Yes | The ID from step 1 |
| `NUXT_APP_NAME` | No | The app name |
| `NUXT_PUBLIC_FIREBASE_*` | For notifications | The five public Firebase values |
| `DEPLOY_D1_DATABASE_NAME` | No | The database name, if it is not `classtime` |
| `DEPLOY_R2_BUCKET_NAME` | No | The bucket name, if it is not `classtime` |
| `DEPLOY_WORKER_NAME` | No | The Worker name, if it is not `classtime` |

### 4. Add the secrets

In **Settings → Variables and Secrets**, with the type **Secret**. Then run the build again. Plain text variables added there are removed by the next deploy. Enter the values without quotes.

| Secret | Needed | Value |
| :--- | :--- | :--- |
| `NUXT_APP_SECRET` | Yes | At least 32 random characters, from `openssl rand -base64 32`. Changing it signs everyone out, and the AI key must be entered again |
| `USER0_USERNAME`, `USER0_PASSWORD` | Yes | Used once to set up the superadmin. The password is the setup code |
| `USER0_NAME` | No | The superadmin's name |
| `NUXT_FCM_SERVICE_ACCOUNT` | For notifications | The whole service account JSON |

Each deploy applies new database migrations, copies the speech models to R2 if they are not there yet, then publishes the site. Once the site is up, open the login page and set up the superadmin.

GitHub Actions still runs the linter and type checker on every push, but Cloudflare does not wait for them.

## Commands

| Command | Description |
| :--- | :--- |
| `pnpm dev` | Apply local migrations, then start the development server on port 3000 |
| `pnpm build` | Build the app for production |
| `pnpm preview` | Preview the production build locally |
| `pnpm typecheck` | Check types with `vue-tsc` |
| `pnpm lint` | Run ESLint |
| `pnpm test` | Run all tests with Vitest |
| `pnpm db:migrate:local` | Apply migrations to the local database |
| `pnpm db:seed:local` | Add sample data, only if the local database is empty |
| `pnpm db:reset:local` | Empty the local database after confirmation (`--yes` to skip it) |
| `pnpm models:sync:local` | Copy the speech models to the local R2 bucket, only if they are missing |
| `pnpm run deploy` | Migrate the live database, copy missing speech models to R2, then deploy the last build |
| `pnpm postinstall` | Generate the `.nuxt` types (`nuxt prepare`) |

## License

[MIT](LICENSE). `public/asr` contains tinyasr builds from commit [`82df8aa`](https://github.com/dkaraush/tinyasr/tree/82df8aaa266baacd80f54f80459028dd24e55b31/web), licensed under [Apache-2.0](public/asr/LICENSE.txt), like the speech models.
