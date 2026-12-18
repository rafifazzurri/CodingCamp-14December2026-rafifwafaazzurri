# Requirements Document

## Introduction

This document specifies the requirements for the **To-Do List Life Dashboard** (`todo-life-dashboard`), a standalone, client-side web application that combines a live clock and greeting, a focus timer, a to-do list, and quick links on a single dashboard page. The application is built with plain HTML, CSS, and vanilla JavaScript, persists all user data in the browser Local Storage API, and runs as a fully static site (GitHub Pages compatible) or as a browser extension homepage. The MVP includes three selected challenges: Light/Dark theme toggle, custom display name in the greeting, and duplicate-task prevention.

## Glossary

- **Dashboard**: The To-Do List Life Dashboard web application, comprising `index.html` at the project root, `css/style.css`, and `js/app.js`. The Dashboard is the system named in every requirement below.
- **Clock Module**: The Dashboard component that renders the live clock, full date, and dynamic greeting inside the top card.
- **Focus Timer**: The Dashboard component that renders and controls a 25-minute countdown timer with Start, Stop, and Reset buttons.
- **Task**: A to-do item consisting of a unique ID, a trimmed title, and a completion state, persisted in Local Storage under the key `tld_tasks`.
- **Duplicate Task**: A task whose trimmed, case-insensitive title matches the trimmed, case-insensitive title of another existing task.
- **Quick Link**: A user-specified website shortcut consisting of a name and a validated HTTP(S) URL, persisted in Local Storage under the key `tld_links`.
- **Theme**: The visual mode of the Dashboard, either Light or Dark, persisted in Local Storage under the key `tld_theme`.
- **Display Name**: An optional user-entered name shown alongside the greeting, persisted in Local Storage under the key `tld_name`.
- **Inline Feedback**: A brief, non-blocking message rendered inside the relevant card (timer notice, to-do validation, or link validation) instead of a blocking browser `alert()` dialog.
- **Safe Storage Wrapper**: The try/catch-guarded Local Storage read/write layer that falls back to default data when JSON parsing or quota errors occur.
- **Safe Rendering**: Rendering all user-supplied text exclusively through `textContent` so that HTML in user input is never interpreted by the browser.

## Requirements

### Requirement 1: Live Clock and Full Date

**User Story:** As a user, I want to see the current time and the full current date at a glance, so that I can orient myself whenever I open the Dashboard.

#### Acceptance Criteria

- WHEN the Dashboard loads, THE Dashboard SHALL render the current time in `HH:MM:SS` format and update it every 1000 ms using `setInterval`, with the first tick executed immediately on load.
- WHEN the Dashboard loads, THE Dashboard SHALL render the full current date in a readable long format (for example, "Thursday, December 17, 2026").

### Requirement 2: Dynamic Greeting by Time of Day

**User Story:** As a user, I want the greeting to reflect the time of day, so that the Dashboard feels current and personal.

#### Acceptance Criteria

- WHILE the current hour is between 5 and 11 inclusive, THE Dashboard SHALL display the greeting "Good Morning".
- WHILE the current hour is between 12 and 17 inclusive, THE Dashboard SHALL display the greeting "Good Afternoon".
- WHILE the current hour is between 18 and 20 inclusive, THE Dashboard SHALL display the greeting "Good Evening".
- WHILE the current hour is between 21 and 23 inclusive or between 0 and 4 inclusive, THE Dashboard SHALL display the greeting "Good Night".

### Requirement 3: Custom Display Name in Greeting

**User Story:** As a user, I want to enter, edit, save, or clear my display name inline in the top card, so that the greeting reads, for example, "Good Night, Rafif".

#### Acceptance Criteria

- WHEN the user saves a non-empty display name, THE Dashboard SHALL display the greeting in the form "<Greeting>, <Display Name>" and persist the name in Local Storage under the key `tld_name`.
- WHEN the user clears the display name or the stored name is empty, THE Dashboard SHALL display the plain greeting without a name.
- WHEN the Dashboard reloads, THE Dashboard SHALL apply the persisted display name to the greeting immediately on load.
- THE Dashboard SHALL provide inline controls in the top card for entering, editing, saving, and clearing the display name without a page reload.

### Requirement 4: Focus Timer

**User Story:** As a user, I want a 25-minute focus countdown timer with Start, Stop, and Reset controls, so that I can run focus sessions without external tools.

#### Acceptance Criteria

- WHEN the Dashboard loads, THE Dashboard SHALL display the Focus Timer initialized at `25:00`.
- WHEN the user clicks Start while the timer is stopped, THE Dashboard SHALL begin counting down one second at a time.
- WHEN the user clicks Start while the timer is already running, THE Dashboard SHALL continue with exactly one active countdown interval and shall not create a duplicate interval.
- WHEN the user clicks Stop while the timer is running, THE Dashboard SHALL pause the countdown and preserve the remaining time.
- WHEN the user clicks Reset, THE Dashboard SHALL restore the timer display to `25:00` and clear any running interval.
- WHEN the countdown reaches `00:00`, THE Dashboard SHALL stop cleanly, prevent further decrement into negative time, and show a clear non-blocking Inline Feedback message inside the timer card.

### Requirement 5: Task Management

**User Story:** As a user, I want to add, edit, complete, and delete tasks, so that I can track what I need to do directly on the Dashboard.

#### Acceptance Criteria

- WHEN the user submits a non-empty task title via the "Add" button or by pressing Enter in the task input, THE Dashboard SHALL append the task with a unique collision-free ID (`crypto.randomUUID()` with a fallback generator) and persist the full task list including completion states under the Local Storage key `tld_tasks`.
- WHEN the user submits a task title containing only whitespace, THE Dashboard SHALL reject the submission and show Inline Feedback instead of adding a task.
- WHEN the user activates the Edit control for a task, THE Dashboard SHALL present an inline editing state for that task's title.
- WHEN the user commits an inline edit via Enter or a Save control, THE Dashboard SHALL update the task title, persist the change, and return the row to its normal display state.
- WHEN the user cancels an inline edit via Escape or a Cancel control, THE Dashboard SHALL discard the edit and restore the task's previous title.
- WHEN the user toggles a task checkbox to done, THE Dashboard SHALL visually distinguish the task with strikethrough text and muted styling and persist the completion state.
- WHEN the user toggles a task checkbox back to not done, THE Dashboard SHALL remove the strikethrough and muted styling and persist the completion state.
- WHEN the user clicks a task's Delete button, THE Dashboard SHALL remove that task and persist the updated task list.
- WHEN the Dashboard reloads, THE Dashboard SHALL restore all tasks and their completion states from Local Storage immediately on load.

### Requirement 6: Duplicate Task Prevention

**User Story:** As a user, I want the Dashboard to reject duplicate task titles, so that my task list stays clean and unambiguous.

#### Acceptance Criteria

- WHEN the user submits a new task whose trimmed, case-insensitive title matches an existing task, THE Dashboard SHALL reject the addition and show brief Inline Feedback instead of a blocking `alert()` dialog.
- WHEN the user commits an edit that renames a task to a trimmed, case-insensitive title matching another existing task, THE Dashboard SHALL reject the rename and show brief Inline Feedback.
- WHEN the user commits an edit that keeps a task's own current trimmed, case-insensitive title unchanged, THE Dashboard SHALL accept the edit without treating it as a duplicate.

### Requirement 7: Quick Links

**User Story:** As a user, I want to save favorite websites as clickable shortcuts, so that I can open them in a new tab with one click.

#### Acceptance Criteria

- WHEN the user submits a link name and URL via the "Add Link" button, THE Dashboard SHALL validate the URL natively with `new URL()` and add the link only when validation passes.
- WHEN the submitted URL omits its protocol, THE Dashboard SHALL auto-prepend `https://` before validation.
- WHEN the submitted URL is invalid or uses a scheme other than `http:` or `https:`, THE Dashboard SHALL reject the link and show Inline Feedback in the links card.
- WHEN the user clicks a quick link button, THE Dashboard SHALL open the validated URL in a new tab using `target="_blank"` and `rel="noopener noreferrer"`.
- WHEN the user clicks a quick link's "×" delete button, THE Dashboard SHALL remove that link and persist the updated list under the Local Storage key `tld_links`.
- WHEN the Dashboard reloads, THE Dashboard SHALL restore all quick links from Local Storage immediately on load.

### Requirement 8: Light/Dark Theme Toggle

**User Story:** As a user, I want to switch between Light and Dark mode with one toggle, so that the Dashboard is comfortable in any lighting.

#### Acceptance Criteria

- WHEN the user clicks the theme toggle button in the top card, THE Dashboard SHALL switch between Light mode and Dark mode by toggling CSS custom properties without a page reload.
- WHEN the theme changes, THE Dashboard SHALL persist the selected theme under the Local Storage key `tld_theme`.
- WHEN the Dashboard reloads, THE Dashboard SHALL apply the persisted theme immediately on load.

### Requirement 9: Safe and Resilient Persistence

**User Story:** As a user, I want my data saved locally and the Dashboard to keep working even if storage fails, so that I never lose the app to an error.

#### Acceptance Criteria

- THE Dashboard SHALL persist tasks, quick links, theme, and display name exclusively in browser Local Storage under the keys `tld_tasks`, `tld_links`, `tld_theme`, and `tld_name`, with no backend, external database, or external API.
- WHEN a Local Storage write fails due to a quota or availability error, THE Dashboard SHALL catch the error and continue running without crashing.
- WHEN a Local Storage read returns unparseable JSON, THE Dashboard SHALL catch the parse error and fall back to default empty data instead of crashing.
- WHEN Local Storage holds no value for a key, THE Dashboard SHALL use its documented default value for that key.

### Requirement 10: Safe Rendering of User Text

**User Story:** As a user, I want any text I enter to appear as literal text, so that pasted HTML or scripts can never break or compromise the Dashboard.

#### Acceptance Criteria

- THE Dashboard SHALL render every user-supplied string (task titles, link names, display name, URLs as text, and validation messages) through `textContent` and shall not use `innerHTML` for user-supplied content.

### Requirement 11: Responsive Layout

**User Story:** As a user on any device, I want the Dashboard to rearrange cleanly, so that it is usable on desktop and narrow screens alike.

#### Acceptance Criteria

- WHILE the viewport width is 768 px or wider, THE Dashboard SHALL lay out the middle row as two side-by-side cards (Focus Timer on the left, To-Do List on the right) using CSS Grid or Flexbox.
- WHILE the viewport width is below 768 px, THE Dashboard SHALL collapse the layout to a single stacked column.
- THE Dashboard SHALL render a full-width top card containing the clock, date, greeting with display name control, and theme toggle, a middle row containing the timer and to-do cards, and a bottom card containing quick links.

### Requirement 12: Standalone Static Delivery

**User Story:** As a developer, I want a static project with a strict file layout, so that I can host the Dashboard on GitHub Pages or use it as a browser extension homepage with zero build steps.

#### Acceptance Criteria

- THE Dashboard SHALL consist of exactly `index.html` at the project root, one stylesheet at `css/style.css`, and one script at `js/app.js`, using HTML, CSS, and vanilla JavaScript only, with no frameworks, no external libraries, no npm packages, no build step, and no test framework.
- THE Dashboard SHALL reference its stylesheet and script with relative paths so that it works when hosted from any subdirectory.
- THE Dashboard SHALL organize `js/app.js` with labelled section comments for STORAGE MODULE, CLOCK MODULE, TIMER MODULE, TODO MODULE, LINKS MODULE, THEME MODULE, and INIT.

### Requirement 13: Responsive Interaction Performance

**User Story:** As a user, I want instant feedback on every interaction, so that the Dashboard always feels fast.

#### Acceptance Criteria

- WHEN the user adds, edits, deletes, or completes a task, toggles the theme, saves the display name, or adds or deletes a quick link, THE Dashboard SHALL update the interface without a full page reload and without noticeable lag.
- WHEN the Dashboard loads, THE Dashboard SHALL load its HTML, CSS, and JavaScript quickly with no remote asset requests beyond optional favicon resolution.
