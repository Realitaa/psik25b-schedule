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
- **The latest data is kept on the device** as a fallback when the connection drops.

### For class admins

![Change form: a week-by-week preview on the right and an overlap warning below](docs/ubah-bentrok.webp)

- **Change one meeting, move a class for good, or cancel it.** The result is shown week by week before saving, and changes that overlap another class are refused.
- **Set up blocks** and see the whole semester on one timeline.
- **Sync public holidays** from an API, then choose which changes to apply.
- **Manage subjects, tasks, events, and lecturers.**

![Timeline of the blocks in one semester](docs/blok.webp)

## Technical decisions

**Changes are stored per meeting, not written over the schedule.** Regular classes live in one table. Exceptions (moved, cancelled, extra) live in another, and moved or cancelled meetings point to their original date. Undoing a change means deleting one row. A permanent move leaves past weeks untouched.

**One set of timetable logic for everything.** The functions in [`shared/utils/week.ts`](shared/utils/week.ts) build a week without depending on the database or the interface. The home page, the admin preview, and the server's overlap check all use them, so the preview matches what gets saved.

**Overlaps are checked on the server.** The form warns early, but the server decides. Only new overlaps are refused, so existing data that already overlaps can still be fixed.

**External data is not trusted blindly.** The holiday API used earlier turned out to return wrong dates for 2027. Holidays are now stored in the database, and an admin reviews every sync before it is applied.

**Sample data follows today's date.** The seeder calculates its dates from the day it runs, so development always happens in the middle of a semester.

**The riskiest parts are tested against real SQLite.** Tests for the timetable and holiday services, the block migration, and the seeder run on an actual database instead of mocks.

## Tech stack

| Area | Used |
| :--- | :--- |
| App | [Nuxt 4](https://nuxt.com), Vue, TypeScript |
| Interface | [Nuxt UI 4](https://ui.nuxt.com), [Tailwind CSS 4](https://tailwindcss.com) |
| Data | [Cloudflare D1](https://developers.cloudflare.com/d1/) (SQLite), [Drizzle ORM](https://orm.drizzle.team) |
| Login | [nuxt-auth-utils](https://github.com/atinux/nuxt-auth-utils), Argon2id (WebAssembly) |
| PWA | [@vite-pwa/nuxt](https://vite-pwa-org.netlify.app/frameworks/nuxt) |
| Quality | Vitest, ESLint, `vue-tsc` |
| Deployment | Cloudflare Workers through GitHub Actions |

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

The name appears in the navigation, tab title, link previews, and the installed app (PWA). It is read at build time, so rebuild or redeploy after changing it. When deploying through GitHub Actions, set it as a repository variable named `NUXT_APP_NAME` (Settings → Secrets and variables → Actions → Variables).

The app icons contain no name. They are generated with `python3 scripts/generate_pwa_icons.py`.

## Commands

| Command | Description |
| :--- | :--- |
| `pnpm dev` | Start the development server on port 3000 |
| `pnpm build` | Build the app for production |
| `pnpm preview` | Preview the production build locally |
| `pnpm typecheck` | Check types with `vue-tsc` |
| `pnpm lint` | Run ESLint |
| `pnpm test` | Run all tests with Vitest |
| `pnpm db:migrate:local` | Apply migrations to the local database |
| `pnpm db:seed:local` | Add sample data, only if the local database is empty |
| `pnpm db:reset:local` | Empty the local database after confirmation (`--yes` to skip it) |
| `pnpm postinstall` | Generate the `.nuxt` types (`nuxt prepare`) |

## License

[MIT](LICENSE)
