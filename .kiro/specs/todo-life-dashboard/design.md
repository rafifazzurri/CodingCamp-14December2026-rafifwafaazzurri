# Design Document

## Overview

The To-Do List Life Dashboard is a single-page, fully static web application served from three files: `index.html` (project root), `css/style.css`, and `js/app.js`. All behavior runs in the browser with vanilla JavaScript, and all user data lives in Local Storage under the keys `tld_tasks`, `tld_links`, `tld_theme`, and `tld_name`. The page presents a top card (clock, date, greeting, name control, theme toggle), a middle two-column row (Focus Timer card and To-Do List card), and a bottom Quick Links card. The JavaScript file is organized into labelled modules matching the required section comments: STORAGE MODULE, CLOCK MODULE, TIMER MODULE, TODO MODULE, LINKS MODULE, THEME MODULE, and INIT.

## Key Decisions

1. **No framework, no build, no tests.** HTML/CSS/vanilla JS only, referenced by relative paths (`css/style.css`, `js/app.js`) so the app works on GitHub Pages subdirectory hosting and as an extension homepage. No `package.json`, no test runner, no external libraries. Verification is a manual checklist executed in the browser (see Testing Strategy).
2. **One Safe Storage Wrapper owns all persistence.** Every read and write of `tld_tasks`, `tld_links`, `tld_theme`, and `tld_name` goes through try/catch-guarded helpers that fall back to documented defaults on quota or JSON parse errors. No module calls `localStorage` directly.
3. **`textContent` everywhere for user strings.** Task titles, link names, the display name, URL text, and feedback messages are attached via `textContent`. `innerHTML` is never used for user-supplied content, which neutralizes HTML/script injection from pasted input.
4. **Theme via CSS custom properties.** Light and Dark palettes are declared as custom properties on `:root` / `body[data-theme="dark"]`. Switching theme toggles one `data-theme` attribute, persists it, and requires no re-render logic in JavaScript.
5. **Event delegation per card.** Each module binds one delegated listener on its card's static container and dispatches on `data-action` attributes of the clicked element. This keeps bindings stable while rows are re-rendered and avoids listener leaks.
6. **Re-render lists from state after every mutation.** Tasks and links are held in in-memory arrays, mutated, saved, and then re-rendered from state. This makes completion styling, edit state, and deletion trivially consistent and makes duplicate checks a plain array scan.
7. **One timer interval, guarded by an `isRunning` flag.** Start is a no-op while running, so repeated clicks can never stack intervals, satisfying the idempotent start requirement.

## Architecture

```mermaid
flowchart TD
  subgraph Browser
    UI[index.html + css/style.css]
    subgraph app["js/app.js (labelled sections)"]
      INIT["INIT<br/>(DOMContentLoaded bootstrap)"]
      CLOCK["CLOCK MODULE<br/>clock, date, greeting"]
      TIMER["TIMER MODULE<br/>25:00 countdown"]
      TODO["TODO MODULE<br/>tasks CRUD + duplicate check"]
      LINKS["LINKS MODULE<br/>URL validation + shortcuts"]
      THEME["THEME MODULE<br/>light/dark toggle"]
      STORE["STORAGE MODULE<br/>safe read/write wrapper"]
    end
    LS[(Local Storage<br/>tld_tasks, tld_links,<br/>tld_theme, tld_name)]
  end
  UI -->|events| INIT
  INIT --> CLOCK
  INIT --> TIMER
  INIT --> TODO
  INIT --> LINKS
  INIT --> THEME
  CLOCK --> STORE
  TIMER --> STORE
  TODO --> STORE
  LINKS --> STORE
  THEME --> STORE
  STORE <--> LS
```

Bootstrap order inside INIT guarantees the persisted values are applied on load before first paint of dynamic content: storage read → theme apply → name apply → links render → tasks render → timer reset → clock immediate tick → interval start → module event bindings.

## Components and Interfaces

### HTML structure (index.html)

- `<header class="card top-card">` — clock display (`#clock`), date display (`#date`), greeting line (`#greeting`), name input (`#name-input`), Save Name (`#name-save`) and Clear Name (`#name-clear`) controls, theme toggle (`#theme-toggle`).
- `<main class="middle-row">` —
  - Left: `<section class="card timer-card">` — timer display (`#timer-display`), Start / Stop / Reset buttons (`data-action` values `timer-start`, `timer-stop`, `timer-reset`), notice area (`#timer-notice`).
  - Right: `<section class="card todo-card">` — task input (`#task-input`), Add button (`#task-add`), feedback area (`#todo-feedback`), task list container (`#task-list`).
- `<footer class="card links-card">` — link name input (`#link-name`), URL input (`#link-url`), Add Link button (`#link-add`), feedback area (`#links-feedback`), links container (`#links-list`).
- Scripts/styles referenced relatively: `<link rel="stylesheet" href="css/style.css">` and `<script src="js/app.js" defer></script>`.

### js/app.js modules and function signatures

All functions live in one file, grouped under the required labelled section comments. Identifiers use camelCase; each module owns its DOM element references resolved once during INIT.

- STORAGE MODULE
  - `readJSON(key, fallback)` → parses `localStorage.getItem(key)` inside try/catch; on missing key, parse error, or any thrown storage error, returns `fallback`.
  - `writeJSON(key, value)` → serializes and writes inside try/catch; on failure (quota/unavailable) does nothing and never throws.
  - `readText(key, fallback)` / `writeText(key, value)` → same guard pattern for `tld_theme` and `tld_name` strings.
  - `makeId()` → returns `crypto.randomUUID()` when available, else a fallback such as `` `t-${Date.now()}-${Math.random().toString(16).slice(2)}` ``.
- CLOCK MODULE
  - `tickClock()` → builds `HH:MM:SS` via `String(...).padStart(2, "0")` and writes clock, long date (`toLocaleDateString` with weekday/month/day/year options), and greeting into `textContent`; reads the display name from module state.
  - `greetingFor(hour)` → returns "Good Morning" (5–11), "Good Afternoon" (12–17), "Good Evening" (18–20), else "Good Night" (21–23, 0–4).
  - `renderGreeting()` → sets `#greeting` text to `"${greeting}"` or `"${greeting}, ${name.trim()}"` when a name exists; also called by the name module after save/clear.
  - `startClock()` → calls `tickClock()` immediately, then `setInterval(tickClock, 1000)`.
- TIMER MODULE
  - State: `remainingSeconds = 1500`, `timerId = null`, `isRunning = false`.
  - `renderTimer()` → writes `MM:SS` (e.g., `25:00`, `00:00`) to `#timer-display`.
  - `startTimer()` → if `isRunning` is true, returns immediately; sets flags, decrements `remainingSeconds` each second, stops cleanly at 0 by calling `stopTimer()` and showing the completion notice.
  - `stopTimer()` → clears `timerId`, sets `isRunning = false`.
  - `resetTimer()` → `stopTimer()`, `remainingSeconds = 1500`, `renderTimer()`, clears the notice.
  - `showTimerNotice(text)` / `clearTimerNotice()` → non-blocking message inside `#timer-notice` via `textContent`.
- TODO MODULE
  - State: `tasks = [{ id, title, done }]`.
  - `renderTasks()` → clears `#task-list` and appends one row per task built with `document.createElement`; row contains checkbox (checked when `done`), title span (`classList.toggle("task-done", task.done)`, text via `textContent`), Edit and Delete buttons, and an edit-mode swap for inline editing.
  - `addTask(rawTitle)` → trims; if empty → inline feedback "Task cannot be empty"; if `isDuplicateTitle(rawTitle, null)` → inline feedback "That task already exists"; else push `{ id: makeId(), title, done: false }`, save, render.
  - `isDuplicateTitle(rawTitle, ownId)` → case-insensitive trimmed comparison against every task except the one whose `id === ownId`; returns boolean. `ownId` is `null` when adding and the task's id when editing, which permits keeping a task's own current title.
  - `toggleTaskDone(id)` → flips `done`, saves, renders.
  - `deleteTask(id)` → filters out by id, saves, renders.
  - `beginEdit(id)` → swaps the row into edit mode: an input pre-filled with the title plus Save and Cancel controls.
  - `commitEdit(id, newValue)` → trims; empty → feedback and stay in edit mode; duplicate of another task → feedback "That task already exists" and stay in edit mode; unchanged own title → accept (exit edit mode); otherwise update title, save, render.
  - `cancelEdit(id)` → re-renders to discard the edit and restore the previous title.
  - `saveTasks()` → `writeJSON("tld_tasks", tasks)`; `loadTasks()` → `tasks = readJSON("tld_tasks", [])`.
  - Enter in the edit input triggers commit; Escape triggers cancel.
- LINKS MODULE
  - State: `links = [{ id, name, url }]`.
  - `normalizeUrl(raw)` → auto-prepends `https://` when no `://` scheme is present, then constructs `new URL(candidate)` inside try/catch; returns the URL object on success or `null` when construction throws or the protocol is not `http:` or `https:`.
  - `addLink(rawName, rawUrl)` → trims the name; empty name or null result from `normalizeUrl` → inline feedback "Enter a valid http(s) URL"; otherwise push `{ id: makeId(), name, url: normalizedUrl.href }`, save, render.
  - `renderLinks()` → appends per link an anchor styled as a shortcut button with `href`, `target="_blank"`, `rel="noopener noreferrer"`, label text via `textContent`, and a nested "×" delete button carrying the link id.
  - `deleteLink(id)` → filters out, saves, renders.
  - `saveLinks()` → `writeJSON("tld_links", links)`; `loadLinks()` → `links = readJSON("tld_links", [])`.
- THEME MODULE
  - State: `theme` (`"light"` or `"dark"`).
  - `applyTheme()` → sets `document.body.dataset.theme = theme` and updates the toggle button label (e.g., "🌙" in light mode, "☀️" in dark mode).
  - `toggleTheme()` → flips `theme`, persists with `writeText("tld_theme", theme)`, applies immediately.
  - `loadTheme()` → `theme = readText("tld_theme", "light")`; invalid stored values fall back to `"light"`.
- INIT
  - Resolves element references, runs loads in the bootstrap order above, binds delegated listeners: timer card (`timer-start|stop|reset` actions), to-do card (Add click, input Enter keydown, task row click delegation for checkbox/edit/delete/commit, edit input keydown for Enter/Escape), links card (Add Link click, "×" click), top card (name save/clear, theme toggle). All bindings run once on `DOMContentLoaded` via the `defer` script.

### CSS structure (css/style.css)

- Base tokens as custom properties: `--bg-1`, `--bg-2`, `--card-bg`, `--text`, `--text-muted`, `--accent`, `--accent-contrast`, `--border-radius`, `--shadow`.
- Light palette: soft purple-blue gradient background (`#f3f0ff` → `#dbe4ff` family), white cards, indigo/blue buttons.
- Dark palette on `body[data-theme="dark"]`: deep navy/slate gradient (`#0f172a` → `#1e293b` family), dark card surfaces, high-contrast typography, soft indigo accents.
- Layout: `.dashboard` Grid container (`grid-template-rows: auto auto auto`); `.middle-row` uses `display: grid; grid-template-columns: 1fr 1fr; gap`. Media query `@media (max-width: 767px)` collapses `.middle-row` to one column and stacks everything below 768 px.
- Components: `.card` surfaces with rounding and shadow; `.task-done` applies `text-decoration: line-through` plus the muted color token; `.notice`/`.feedback` message styles; shortcut button styles for anchors and their "×" controls.

## Data Models

- Task: `{ "id": string, "title": string, "done": boolean }` — `id` from `makeId()`; `title` stored trimmed; `done` defaults `false`. Stored array under `tld_tasks`, e.g. `[{"id":"…","title":"Read spec","done":false}]`.
- Link: `{ "id": string, "name": string, "url": string }` — `url` stored as the fully normalized absolute href from `new URL(...).href`. Stored array under `tld_links`.
- Theme: plain string `"light"` or `"dark"` under `tld_theme`.
- Display name: plain string under `tld_name`; empty string means no name.
- Defaults on missing/corrupt storage: tasks `[]`, links `[]`, theme `"light"`, name `""`.

## Error Handling

- Storage quota exceeded or Local Storage unavailable (private-mode Safari, disabled storage): `writeJSON`/`writeText` swallow the error; the UI keeps working from in-memory state for the session. Reads that throw or fail JSON parsing return the documented default instead of crashing.
- Invalid URL input (missing scheme is repaired with `https://`; otherwise malformed or non-HTTP(S) schemes such as `javascript:` or `ftp:`) is rejected with inline feedback in the links card; nothing is persisted and no anchor is rendered.
- Empty or duplicate task titles are rejected with inline feedback in the to-do card; no `alert()` is ever used.
- Timer never goes negative: the countdown callback stops at 0, clears its interval, and shows the completion notice inside the timer card.
- Because rendering uses `textContent` exclusively for user strings, pasted HTML such as `<img onerror=...>` in a task or link name renders as inert literal text.

## Correctness Properties

Generated-input property testing with a library is intentionally omitted because the constraints prohibit test frameworks, package files, and automated test setup (NFR-1), and the behavior is dominated by DOM rendering, styling, Local Storage side effects, and timer event handling. The properties below are universal statements of the same invariants, verified through the repeatable manual browser checks in Testing Strategy rather than generated inputs.

### Property 1: Timer Start Idempotence

For any number of Start activations while the timer is already running, the timer always holds at most one active interval, and the displayed time therefore never decreases faster than one second per second.

**Validates: Requirements 4**

### Property 2: No Duplicate Task Titles

For every task list state produced by any sequence of adds and edits, no two distinct tasks share the same trimmed, case-insensitive title, and a task may always retain its own current title through an edit.

**Validates: Requirements 6**

### Property 3: Quick Link URLs Are Absolute HTTP(S)

For every quick link added by any input sequence, the stored and rendered URL is the absolute href of a `new URL` construction whose protocol is exactly `http:` or `https:`, and the stored URL opens to the same address.

**Validates: Requirements 7**

### Property 4: State Survives Reload

For any persisted state of tasks (with done flags), quick links, theme, and display name, reloading the page restores exactly that state, and missing or corrupt storage restores exactly the documented defaults without crashing.

**Validates: Requirements 3, 5, 7, 8, 9**

### Property 5: User Text Never Becomes Markup

For every user-supplied string of any content, the string is rendered as inert literal text and never creates element, script, or event-handler nodes in the document.

**Validates: Requirements 10**


## Testing Strategy

Automated test frameworks are prohibited by the project constraints, so verification is a manual, repeatable checklist performed in a browser (Chrome plus one check each in Firefox, Edge, and Safari). Each requirement maps to concrete manual cases; where a case depends on persisted state, the sequence is run twice: once on first load and once after reload to confirm persistence.

1. **Clock and date (Req 1):** Load the page; confirm `#clock` shows `HH:MM:SS` and advances every second, and that the first tick appears immediately rather than one second after load; confirm `#date` shows a long-form date matching today.
2. **Greeting bands (Req 2):** With DevTools console, call the greeting logic for boundary hours 4, 5, 11, 12, 17, 18, 20, 21, 23, 0 and confirm the four greeting strings map to the specified bands; visually confirm the on-load greeting matches the current real hour.
3. **Display name (Req 3):** Enter a name, save, confirm "Good Evening, Name" style output; clear the name and confirm the plain greeting returns; reload and confirm the saved name reapplies and cleared state stays cleared. Both saves must update without a page reload.
4. **Timer (Req 4):** Confirm `25:00` on load; Start begins countdown; clicking Start repeatedly (5+ times rapidly) keeps the countdown stepping exactly one second at a time (no acceleration — duplicate-interval check); Stop pauses and preserves remaining time; Reset restores `25:00`; run a shortened interval (temporarily set remaining seconds in console) to reach `00:00` and confirm a clean stop with an in-card completion message and no negative time.
5. **Tasks CRUD and persistence (Req 5):** Add via button and via Enter; add a whitespace-only title and confirm rejection feedback; edit inline and commit with Enter and with the Save control; cancel with Escape and with the Cancel control and confirm the old title is restored; toggle a checkbox and confirm strikethrough plus muted text and the reverse; delete a task; reload and confirm the surviving tasks and their done states are restored from `tld_tasks`.
6. **Duplicate prevention (Req 6):** Add "Buy milk", then attempt "buy milk " (case and whitespace variants) and confirm rejection with inline feedback; edit "Buy milk" to "buy MILK" (its own title) and confirm the edit is accepted; edit a second task "Walk dog" to "buy milk" and confirm rejection.
7. **Quick links (Req 7):** Add `github.com` without a protocol and confirm it opens `https://github.com` in a new tab with `rel="noopener noreferrer"` present in the DOM; add `https://example.com` and an `http://` URL and confirm both are accepted; attempt `ftp://x`, `javascript:alert(1)`, and `not a url` and confirm each is rejected with inline feedback; delete a link with "×" and confirm removal; reload and confirm links persist under `tld_links`.
8. **Theme (Req 8):** Toggle to Dark and confirm the deep navy palette applies instantly without reload; toggle back to Light; reload in Dark and confirm Dark is applied immediately on load from `tld_theme`; also toggle before reload and confirm no flash of the wrong theme on reload.
9. **Storage resilience (Req 9):** In DevTools, set `localStorage.setItem("tld_tasks", "{broken json")` and reload; confirm the page loads with an empty list rather than a console crash. Simulate a quota failure by monkey-patching `Storage.prototype.setItem` to throw temporarily in console and confirm add/save actions still work in-memory for the session.
10. **Safe rendering (Req 10):** Add a task titled `<img src=x onerror=alert(1)>` and a link named `<script>alert(2)</script>`; confirm both render as literal text with no script execution; inspect the DOM to confirm no element nodes were created from the input.
11. **Responsive layout (Req 11):** At a viewport ≥ 768 px, confirm the middle row shows two side-by-side cards (timer left, to-do right); below 768 px confirm a single stacked column; confirm top card is full width and links sit in the bottom card at both sizes.
12. **Static delivery (Req 12):** Confirm the repo contains only `index.html`, `css/style.css`, and `js/app.js` at the specified locations; confirm both references are relative; confirm `js/app.js` contains the seven labelled section comments; confirm no framework, library, package file, or build output exists; serve from a subdirectory path locally to mimic GitHub Pages and confirm assets load.
13. **Interaction performance (Req 13):** Perform every mutation (add/edit/delete/toggle task, theme toggle, name save/clear, link add/delete) and confirm each updates the visible UI immediately with no reload and no perceptible lag; confirm the initial load fetches only the local HTML, CSS, and JS.

Requirement coverage traceability: Req 1 → CLOCK MODULE (`tickClock`, `startClock`); Req 2 → `greetingFor`; Req 3 → greeting/name controls and `renderGreeting`; Req 4 → TIMER MODULE state machine; Req 5 → TODO MODULE CRUD and `tld_tasks`; Req 6 → `isDuplicateTitle` with `ownId` semantics; Req 7 → LINKS MODULE and `normalizeUrl`; Req 8 → THEME MODULE and `tld_theme`; Req 9 → STORAGE MODULE wrappers and defaults; Req 10 → `textContent`-only rendering convention across TODO, LINKS, CLOCK modules; Req 11 → CSS Grid layout and 767 px breakpoint; Req 12 → file layout, relative paths, labelled sections; Req 13 → delegated events plus state-driven re-render with no remote assets. Every requirement clause has a corresponding design element and a manual verification case.
