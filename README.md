# armaduki

Team generator for 5v5 matches with social constraints, role balancing, and Google Sheets sync.

## What it does

- One screen for everything: manage players (name, nickname, role, rating, attributes, wants, avoids, avatar) with the edit and delete icons on each card, and tap cards to pick exactly 10 for a match.
- Generate 2 balanced teams using tactical + social rules.
- The demo and the real app (18/12): a device without the access code opens a demo anyone can use, with 70 invented players (each with a pixel-art face of its own), five teams, three groups and 20 invented matches. Everything works in it (building teams, editing, logging matches, the stats) and nothing is saved: a reload starts it again. It opens in the visitor's browser language (Spanish if the browser asks for Spanish, English otherwise) until the language switch is used, which the device then remembers; this holds for any new device since 18/12. A «Demo» padlock in the header opens the penalty: typing the code takes the shot, the right code scores and the real app opens, a wrong one is saved by the keeper, and no answer hits the post.
- Show analysis with balance metrics and social satisfaction. The balance has five levels (very even 70 or more, even 40 to 69, playable 0 to 39, uneven down to -100, very uneven below), with a short bar of five steps.
- The list opens with whoever plays most (all matches count, each one weighing half for every month gone; with a group chosen, only its matches; whoever never played last, in the order they were added).
- Copy team output in one click.
- Installable as an app (`public/manifest.webmanifest`, icons in `public/icons/`): on a phone it opens full screen, with the ball as its icon. No service worker: it always loads the latest version.
- Matches as they were played (Sprint 9): a second screen, «Matches», lists them with the day, the group and the result. A match is logged from the generated teams («Log Match») or built by hand (someone else made the teams, or they changed): the day, the group, the result, who kept goal and, per player, goals and positive and negative points at Ángela's judgement (both hidden with privacy mode). A fixed keeper is saved with the other side's goals, for the keepers' statistics. There is no place: the group's name says the day, the time and where. Any two teams of 5 get the same analysis as a generated result, with the rules they break. A saved match can pick its players in the list («Pick these players»), to build teams with them again.
- Kinds of match (1/12): a «Mix» (RED against BLACK, as before), a «Friendly» (a team of the Teams tab against another, each one able to bring its active squad in one tap) or a «Tournament» (one of the teams against a rival that is only a name, with the tournament's name; only our side is noted, and it is not measured). A side with more than 5 can send players to the bench and back: only the starters are measured, so it shows how even each line-up was, and a friendly is measured on balance only, without the rules made for building mixes. An older backend (before version 27) offers no kinds and no bench.
- Own goals (18/12): while a side's result has goals with no name, «Own goal?» beside «Goals with a name» asks who of the other side scored it; a mark under their name takes it back with a tap. Not in a tournament, where the rival is only a name. They show apart in the player's stats, never among the goals or in the impact. An older backend (before version 28) offers none.
- Stats (Sprint 10, 2/12): a third screen, «Stats». The three screens are tabs, in the header on a computer and in a row under the logo on the phone. From the matches with a result, filtered by group, dates and kind:
  - the players: who leads in words, then a list sorted by matches won (by share, with 3 matches or more), matches, goals, impact (goals plus positives minus negatives) or goals let in as a fixed keeper;
  - each player's detail: their record, their streak, their keeper numbers, who they won the most with, and their matches;
  - every team that played a friendly or a tournament, with its rivals, its tournaments and its players;
  - «Is the app right?»: what each mix and each friendly measured with its starters (5 against 5; the bench does not count), against how it ended. Each match gets a verdict: right, ended uneven (it said even), ended even (it said uneven) or the other side won (it said uneven, and the weaker side won). The stronger side is the one with more Power, rating and attributes added up, the same measure as the owner bias. Tapping a match opens it.

  Privacy mode keeps only what comes from results and goals. It is all worked out in the app (`src/utils/stats.ts`), with no new backend.

## Core generation rules

A plain-language walkthrough in Spanish, including how the fallback worked before the November 2026 review and ideas to improve it: `docs/GENERADOR.md`.

- Input must be exactly 10 players.
- Teams are 5 vs 5.
- Strict-stage hard constraints per team:
  - max `1` GK
  - max `2` DEF
  - if there are exactly 2 selected DEF, they must be split 1/1
  - ATT must be spread evenly enough: `abs(T1 ATT - T2 ATT) <= 1`
  - if a team has no GK role, it needs at least `2` capable emergency keepers
  - capable emergency keepers are `gkWillingness: good` or `gkWillingness: low`
  - if a team has a GK role, emergency keeper count does not matter for that team
- Social hard constraint:
  - players that avoid each other cannot be in the same team
- Wants:
  - mutual wants (both players want each other) are a hard rule: they must stay together
  - one-way wants are a preference: each one left across teams costs `ONE_WAY_WANT_PENALTY` score points (40, the same as 4 points of Power gap; 15 until 2/12), and the analysis lists the ones kept and broken
  - `RELAXED_*` values stay in `GenerationStage` only for `MatchHistory` compatibility
- ATT handling:
  - there is no hard max `2 ATT` per team
  - `4 ATT` selected must split `2/2`; `5 ATT` selected may split `2/3`
  - ATT distribution still has a soft scoring preference after the hard spread rule passes
- 3 GK handling:
  - selection is not blocked
  - strict mode cannot satisfy max `1` GK per team with 3 GK selected, so fallback is expected
  - the fallback splits them `2/1` (fewest GK limit breaks), unless a higher-priority rule forces otherwise
- Scoring model:
  - since 2/12 each player's strength is their rating moved a little by their attributes: a high adds 2% of the rating per point of importance (pace and stamina 2, shooting, control, passing and defense 1.5, vision and grit 1), a low takes as much; a team's `Power` is the sum, and it decides the owner bias and «stronger» everywhere
  - since Sprint 11 (17/12), each pair of players on a side who share a team (their `teams` or `primaryTeam`) adds `TEAMMATE_PAIR_POWER` (0.2) to that side's Power: those who play together know each other. It is strength, so it counts in the score, the owner bias and the stats; a saved match is measured with today's teams, since its snapshot keeps none
  - numeric score: 100, minus 10 per point of Power gap, minus each attribute's gap in highs and lows once, by its importance (3.3, 2.5 or 1.7 per high of gap)
  - score also includes soft GK emergency and ATT spread adjustments
  - for teams without a GK role, each `good` emergency keeper adds a small bonus
  - `low` counts as a capable emergency keeper but does not add bonus or penalty
  - fallback splits get a penalty when a team without GK role has fewer than `2` capable emergency keepers
  - broken one-way wants subtract `ONE_WAY_WANT_PENALTY` each, teams left without DEF or ATT cover `COVER_PENALTY` each, defense and attack by side (since 17/12: a DEF or ATT counts 1, someone who plays it as second position `SECOND_POSITION_WEIGHT` ½, a GK nothing) `ROLE_GAP_POINTS` (20) per point of gap beyond `ROLE_GAP_FREE` (½), only for the roles someone among the ten plays as second position, and the owner's margin (below) what it lacks: these are preferences, so they only rank the splits. Since 2/12 the score the app shows, and its level, leave them out; the analysis lists them after the score, with their own total, and says what keeping each broken one-way want would have cost
  - ties: higher social satisfaction (met wants + met dislikes) first, then smaller rating gap, then a fixed order by ids
- Owner bias:
  - player ID from `VITE_OWNER_ID` is forced into the lower/equal `Power` team
  - on top of that rule, a preference since 2/12: the owner's team about `OWNER_MARGIN` (1) point of Power weaker. Each point short costs `OWNER_MARGIN_POINTS` (20, more than the 10 a point of Power gap costs, or a weaker side would never pay), and never more than the whole margin
  - default owner ID is `10` if env var is missing/empty
- Fallback (only when no split meets every rule):
  - picks the split that breaks the fewest rules, in this priority (since 2/12, Ángela's): owner bias > ATT/DEF spread > GK/DEF limits (including emergency GK) > avoids > mutual `wants`; ties go to the best score. The first is kept first; the last gives way first (until 2/12: avoids > mutual wants > owner bias > spread > limits)
  - an avoid only breaks when no split keeps it without breaking the owner bias, the spread or the limits
  - the analysis adds a `[Fallback]` section: why no strict split exists (3+ GK, 5+ DEF, missing emergency keepers, a mutual wants chain longer than 5, a mutual want against an avoid) and which rules were relaxed, naming the players

## Stack

- React 19 + TypeScript + Vite
- Zustand for app state
- React Router: the players at `/` and the matches at `/matches`; a match opens at `/matches/<id>` (or `/matches/new`) over the screen it came from, so back closes it. `/match` and any other path redirect to `/`
- Google Apps Script endpoint for read/write to Sheets

## Project structure

```text
src/
  components/   # UI pieces (cards, form, result, match editor, buttons, modal, list controls)
  hooks/        # usePlayerListing (search, filters and sort), useRosterLoad (the first read)
  pages/        # PlayersPage (players + match setup + result) and MatchesPage (the matches)
  services/     # team generation logic, and the analysis of a split built by hand
  store/        # Zustand store + Sheets integration
  types/        # shared TypeScript types
  utils/        # search, list filtering/sorting, selection, rating suggestion, matches, player fields
tests/          # npm test (see Scripts)
scripts/        # backend-release.ts (npm run backend:release)
apps-script/    # versioned Google Apps Script backend
```

## Local setup

1. Install dependencies:

```bash
npm install
```

2. Create `.env` in project root:

```env
VITE_APPS_SCRIPT_URL=your_google_apps_script_web_app_url
VITE_OWNER_ID=10
```

3. Start dev server:

```bash
npm run dev
```

## Scripts

- `npm run dev` - run Vite dev server
- `npm run build` - type-check + production build
- `npm run preview` - preview production build
- `npm run lint` - run ESLint
- `npm test` - run every test in `tests/` with Node's built-in test runner (needs Node 22.18+ for TypeScript): the team generator, the player list filters and sorts, `Code.gs` against in-memory sheets, the store end to end against `Code.gs`, and the backend release script with a fake clasp. None of them reach the real sheet.
- `npm run backend:release -- "what changed"` - publish `apps-script/` to production with checks and automatic rollback; `npm run backend:release -- --check` only shows the production version, whether production asks for the access key and whether the one in `.env.release` is accepted. Details in `apps-script/README.md`.

## The demo, the access code and the copy on the device

- The key lives in the Apps Script property `ACCESS_KEY` (see `apps-script/README.md`). It is never in the code, in `.env`, in Vercel or in this repo. Empty or missing: anyone with the URL can read and save.
- With a key set, every request must carry it: `&key=` on reads and `"key"` in the body of saves. Anything else answers `unauthorized` before the spreadsheet is opened.
- A device keeps the key (in `localStorage`) only after the backend accepted it, and keeps a copy of the last read so the app opens at once. With that copy on screen picking players works right away; adding, editing, deleting and clearing links wait until the sheet has answered.
- Since 18/12 a device without the code is the demo, fixed when the app starts: the store answers every read and write from `src/demo/backend.ts`, in memory, with the invented data of `src/demo/data.ts`, and makes no request at all. A copy of the real data on a device without the code is deleted, never shown. The demo's code is a separate chunk, loaded only there.
- `src/demo/data.ts` is built by `node scripts/build-demo.mjs` (seeded, so it always writes the same file). From the real roster it takes only its shape (how many of each position, how the ratings spread), counted without names; nicknames, faces, teams, groups and matches are invented, and the invented nicknames were checked against the real ones without printing any. Match days are set when the demo starts, in the weeks before today, so it never ages. No invented player has the owner's id, so the demo has no owner bias.
- The penalty checks a typed code with a light read of its own (`readTeams`), so a wrong code or no answer leaves the demo as it was. A right code is kept, and the page starts again in the real app. The open padlock closes the real app on that device: it forgets the code and the copy and starts again in the demo, after asking, and not while a save is pending or failed.
- If the backend refuses the code later (it changed), the device forgets the code and the copy and starts again in the demo, with the penalty open saying so.
- Until 18/12 a privacy mode (three taps on an eye in the footer) hid what follows. It went away: the app is either the demo, with nothing real to hide, or Ángela's own. The parts it hid are still in the code, pinned off (`privacyMode`), for a backlog item: someone else using the real app without seeing her opinion of each player. What it hid: the numbers on the cards, the score filter and sort, each team's Power and rating total, and the rating difference in the result header. It also hides the notes, the age and, from Sprint 8, who avoids whom: the form shows no Avoids list (saving keeps the avoids) and the result names no avoid and counts none. The teams come out the same. From Sprint 9 it also hides each player's errors in a match (saving keeps them) and the ratings there; a match's analysis hides what the result's does. Each device remembered whether it was left on or off.

## Data contract (Sheets/App Script)

On open the app makes one request, `action=readAll`, which answers `{ players, teams, groups, relationshipHistory }`, plus `teamsError`, `groupsError` or `relationshipHistoryError` when only that tab failed (players still load). `groups` comes from Sprint 6 on and `relationshipHistory` (how many times each player marked each other one, for the order of the form's lists) from Sprint 8 on; see `apps-script/README.md`. From Sprint 9 on it also answers `capabilities: ['matches']` (without it the app hides «Matches» and «Stats») and `highestPlayerId`, the highest player id ever used, deleted players included, which new ids go above. A backend without `readAll` answers `{ error: 'Action unknown' }`, and the app then uses `action=read` and `action=readTeams`, so an older backend version keeps working.

Matches are not part of `readAll`: the app asks for them with `action=readMatches` when «Matches», «Stats» (or a match) opens, after the saves it has already sent. They live in two tabs, `MatchHistory` (one row per match, with its kind since 1/12) and `MatchPlayers` (one row per player per match, with how each one was that day, so an old match measures the same later, and whether they were on the bench); see `apps-script/README.md`. They are never kept on the device.

Expected player fields (`players` in `readAll`, or the `action=read` response):

- `id`
- `name`
- `nickname`
- `role` (`GK | FLEX | DEF | MID | ATT`)
- `rating` (`1..10`)
- `avatar`
- `gkWillingness` (`good | low | no`; legacy `yes` values are read as `good`)
- `wantsWith` (pipe-separated IDs: `1|3|8`)
- `avoidsWith` (pipe-separated IDs)
- `attributes` (JSON string/object)

Write actions used by the app:

- `add`
- `update`
- `delete`
- `addTeam` and `addGroup` (Sprint 6)
- `saveMatch` and `deleteMatch` (Sprint 9)

Sync behavior:

- Writes are sent as `text/plain` POSTs (no CORS preflight) and the Apps Script answer is checked: `Added`, `Updated`, `Deleted` and `Saved` are success; `ID not found` and `Match not found` on delete count as already deleted. Any other answer, HTTP error, network error or 60s timeout is shown as a sync error with `Retry`.
- Writes run one at a time, in order. A retry rebuilds its payload from the current local data, so it never resends stale values.
- `update` only sends the fields that changed in the app; the Apps Script keeps every other cell, so manual Sheet edits are not overwritten.
- Clearing links only updates players that had links, 4 requests at a time.
- Deleting a player also removes their id from every other player's `wantsWith` / `avoidsWith`.
- New player ids are the highest numeric id found in ids and links, or the backend's `highestPlayerId` (deleted players included), + 1, so a new player never inherits the links, the history or the matches of a deleted one.
- A match is saved whole (`saveMatch` replaces its row and its player rows), so a retry sends the match as it is then, and nothing once it was deleted.
- Rows with a duplicate `id` (only the first is shown) or without `id` show a warning after loading.
- Closing the tab while a write is pending or failed asks for confirmation.

## UX notes

- UI is intentionally minimal and dark.
- Mobile-first behavior is required for all new changes.

## Roadmap

Current work is tracked in `TODO.md` (v2), in sprints by goal, and implemented in small, isolated iterations. The finished v1 plan (Phase 2) is archived in `docs/TODO - v1.md`.
