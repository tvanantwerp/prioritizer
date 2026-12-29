# Prioritizer Overhaul Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the ranking bugs, ask as few questions as possible, add top-N, undo and saved sessions, and publish the app on GitHub Pages with a current, tested toolchain.

**Architecture:** Ranking is a pure function that replays the answers given so far and returns the next question or the result. A reducer holds one serializable session, so undo is "drop the last answer" and saving is `JSON.stringify`. The page is static HTML; two small view modules update it from the session, with no framework.

**Tech Stack:** TypeScript 7, Vite 8, Tailwind 4, Vitest 5 with DOM Testing Library, pnpm, GitHub Actions and Pages.

**Spec:** The code review of 2026-12-28 and the owner's feedback of 2026-12-29, both summarized below. There is no separate spec document.

## What the review found

| Finding | Fixed in |
|---|---|
| "Sort All" can finish without sorting its display (wrong order in 51% of 2-item and 20% of 5-item simulated runs) | Tasks 2, 4 |
| Duplicate lines can freeze the tab (infinite loop in `nextLoop`) | Tasks 2, 3 |
| Full sort averages 70.4 questions for 20 items, 93 at worst; Ford–Johnson averages 61.3, 62 at worst | Task 2 |
| No top-N mode; top 3 of 20 needs only about 26 questions | Tasks 2, 4 |
| A misclick cannot be undone | Tasks 3, 4 |
| "Start Over" and refresh lose the list | Tasks 3, 4, 5 |
| Radio buttons cannot be reached by keyboard; `console.log` calls left in | Task 4 |
| Old dependencies (134 `yarn audit` findings), no tests, no CI | Task 1 |
| Never deployed; template README and package name, wrong manifest name | Tasks 1, 6 |

## Decisions

- **pnpm** replaces Yarn 1 (owner's choice).
- **No framework.** Astro and React both go; the app is two views over one state object. Source stays in TypeScript.
- **React survives until Task 4.** Task 1 moves the existing components to Vite unchanged, so every pull request leaves a working app.
- **Ford–Johnson for full sorts** (owner's choice): fewest questions for the user.
- **Knockout for top N**, except when N is at least the item count minus one. There a full sort asks the same or fewer questions, so use it and keep the first N.
- **Deployment runs only from `master`**, after the checks pass.
- **Not included:** Elo-style rating, a backend, accounts.

## Global Constraints

- Node 24 (`"engines": { "node": ">=24" }`) and `"packageManager": "pnpm@11.5.2"`.
- By the end of Task 4 there are no runtime `dependencies`, only `devDependencies`.
- All source is TypeScript.
- Lists never leave the browser: no network calls, no analytics.
- Item names reach the page through `textContent` only, never `innerHTML`.
- Asset URLs are relative, so the site works at `/prioritizer/` and at `/`.
- Follow `.prettierrc`: tabs, single quotes, trailing commas.
- Keep the current look: rose background, slate borders, green highlight for the current pair.
- No `console.*` calls in `src/`.
- One branch and one stacked pull request per task; nothing is committed to `master` directly.

## Review Focus

1. **Double-clicking a choice** must answer one question, not also the next one. (Task 4)
2. **Pasted lists** with Windows line endings, blank lines, padding or repeats must become clean, unique items. (Task 3)
3. **Damaged saved data or blocked storage** must give a working empty app, not a blank page. (Task 5)
4. **Asking for the top 5 of a 4-item list** must rank all 4 and finish. (Task 2)
5. **A misclick on the last question** must be undoable from the results screen. (Task 4)

## File Structure

| File | Responsibility |
|---|---|
| `index.html` | All static markup: form section and ranking section |
| `src/main.ts` | Imports the CSS and calls `startApp` |
| `src/app.ts` | Holds the session; dispatches actions, renders, saves |
| `src/form-view.ts` | List entry and goal choice |
| `src/ranking-view.ts` | Question, progress, undo, results |
| `src/lib/ranking.ts` | Pure ranking: next question or result |
| `src/lib/items.ts` | Text to unique items; shuffle (replaces `sort.ts`) |
| `src/lib/session.ts` | Session type, reducer, `getStep` |
| `src/lib/storage.ts` | Load and save a session, tolerating failure |

`src/components/`, `src/lib/sort.ts` and `src/lib/util.ts` are gone after Task 4.

---

### Task 1: Move to Vite and pnpm, with CI

**Files:**
- Create: `index.html`, `vite.config.ts`, `src/main.tsx`, `src/index.css`, `src/test-setup.ts`, `src/app.test.ts`, `.github/workflows/ci.yml`, `pnpm-lock.yaml`
- Modify: `package.json`, `tsconfig.json`, `.vscode/launch.json`, `.vscode/extensions.json`
- Delete: `astro.config.mjs`, `tailwind.config.cjs`, `yarn.lock`, `src/env.d.ts`, `src/layouts/`, `src/pages/`

**Interfaces:**
- Consumes: the existing `Comparison` default export
- Produces: scripts `dev`, `build`, `preview`, `test` (`vitest run`), `typecheck` (`tsc --noEmit`); test setup that loads jest-dom matchers and clears `localStorage` after each test

The existing components move over unchanged, bugs included. Task 4 replaces them.

- [ ] **Step 1: Replace dependencies**

Name the package `prioritizer`, set `engines` and `packageManager`, remove every Astro package, delete `yarn.lock` and `node_modules`, then:

```bash
pnpm add react@^19.3.1 react-dom@^19.3.1 classnames@^2.5.1
pnpm add -D vite@^8.4.6 @vitejs/plugin-react@^6.4.0 tailwindcss@^4.3.5 @tailwindcss/vite@^4.3.5 typescript@^7.1.2 vitest@^5.1.2 jsdom@^31.3.0 @testing-library/dom@^10.4.2 @testing-library/user-event@^14.6.15 @testing-library/jest-dom@^8.0.0 @types/react@^19.3.4 @types/react-dom@^19.3.0
```

- [ ] **Step 2: Configure Vite, Vitest and TypeScript**

```ts
// vite.config.ts
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
	base: './',
	plugins: [react(), tailwindcss()],
	test: { environment: 'jsdom', setupFiles: './src/test-setup.ts' },
});
```

`src/test-setup.ts` imports `@testing-library/jest-dom/vitest` and runs `localStorage.clear()` after each test. `tsconfig.json` sets `strict`, `noUncheckedIndexedAccess`, `noEmit`, `skipLibCheck`, `target: "ES2022"`, `module: "ESNext"`, `moduleResolution: "bundler"`, `lib: ["ES2023", "DOM", "DOM.Iterable"]`, `jsx: "react-jsx"`, `types: ["vite/client"]` and includes `src` and `vite.config.ts`.

- [ ] **Step 3: Port the page**

`index.html` takes the `<head>` from `Layout.astro` (title `Prioritizer`), and the heading, intro and rule from `index.astro` inside `<main class="mx-auto max-w-[60ch] p-6">`, followed by `<div id="root"></div>`. `src/main.tsx` renders `<Comparison />` into `#root`. `src/index.css` contains `@import "tailwindcss";` and the `system-ui, sans-serif` font. Drop the unused `--accent` variables. Point the VS Code launch command at `vite` and remove the Astro extension recommendation.

- [ ] **Step 4: Add a smoke test**

```ts
import html from '../index.html?raw';

test('the page starts with an empty list and a disabled Start button', async () => {
	document.body.innerHTML = new DOMParser().parseFromString(html, 'text/html').body.innerHTML;
	await import('./main');
	expect(await screen.findByRole('textbox')).toHaveValue('');
	expect(screen.getByRole('button', { name: 'Start' })).toBeDisabled();
});
```

- [ ] **Step 5: Add CI**

`.github/workflows/ci.yml` runs on every pull request, whatever its base branch, and on pushes to `master`, with `permissions: contents: read`. Three parallel jobs (`typecheck`, `test`, `build`) each run `actions/checkout@v7`, `pnpm/action-setup@v6` (it reads `packageManager`), `actions/setup-node@v7` with Node 24 and `cache: pnpm`, `pnpm install --frozen-lockfile`, then their one script.

- [ ] **Step 6: Verify**

Run: `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm audit`
Expected: all exit 0, and audit reports no known vulnerabilities.

- [ ] **Step 7: Commit**: `build: replace Astro and Yarn with Vite and pnpm, add CI`

---

### Task 2: Ranking engine

**Files:**
- Create: `src/lib/ranking.ts`
- Test: `src/lib/ranking.test.ts`

**Interfaces:**
- Produces:

```ts
export type Goal = { kind: 'all' } | { kind: 'top'; count: number };
export interface Step {
	pair: [string, string] | null; // null means finished
	ranked: string[]; // best first; see note
	maxQuestions: number | null; // worst case for a full sort; null for a knockout
}
export function nextStep(
	ids: readonly string[],
	answers: readonly string[], // winning ids, in the order asked
	goal: Goal,
): Step;
```

In a knockout, entries in `ranked` are final as they appear. In a full sort, `ranked` stays empty until `pair` is `null`.

- [ ] **Step 1: Write the failing tests**

Helpers: `ids(n)` returns `'0'` to `n-1`. `play(order, goal)` always answers with the lower number, fails if a pair is ever repeated, and returns `{ ranked, asked, maxQuestions }`. `permutations` yields every ordering. `shuffled` returns a random one.

```ts
// Known worst-case counts for Ford–Johnson, sizes 1 to 8
const worst = [0, 1, 3, 5, 7, 10, 13, 16];
test.each(worst.map((max, i) => [i + 1, max]))(
	'sorts every ordering of %i items in at most %i questions',
	(n, max) => {
		let most = 0;
		for (const order of permutations(ids(n))) {
			const result = play(order, { kind: 'all' });
			if (result.ranked.join() !== ids(n).join()) throw new Error(`wrong: ${order}`);
			most = Math.max(most, result.asked);
		}
		expect(most).toBe(max);
	},
);
test('sorts larger lists within the stated maximum', () => {
	for (let n = 0; n <= 60; n++) {
		for (let run = 0; run < 20; run++) {
			const result = play(shuffled(ids(n)), { kind: 'all' });
			expect(result.ranked).toEqual(ids(n));
			expect(result.asked).toBeLessThanOrEqual(result.maxQuestions!);
		}
	}
});
test.each([[5, 7], [10, 22], [20, 62], [30, 111]])('%i items need at most %i', (n, max) => {
	expect(nextStep(ids(n), [], { kind: 'all' }).maxQuestions).toBe(max);
});
test('top N matches the start of the full ranking', () => {
	for (let n = 0; n <= 25; n++) {
		for (let run = 0; run < 20; run++) {
			for (const count of [1, 3, 5]) {
				const top = play(shuffled(ids(n)), { kind: 'top', count });
				expect(top.ranked).toEqual(ids(n).slice(0, count));
			}
		}
	}
});
test('the top one of 20 takes 19 questions', () => {
	expect(play(ids(20), { kind: 'top', count: 1 }).asked).toBe(19);
});
test('top N uses a full sort when that is no worse', () => {
	expect(nextStep(ids(4), [], { kind: 'top', count: 5 }).maxQuestions).toBe(5);
	expect(nextStep(ids(6), [], { kind: 'top', count: 5 }).maxQuestions).toBe(10);
	expect(nextStep(ids(7), [], { kind: 'top', count: 5 }).maxQuestions).toBeNull();
});
test('rejects answers that do not fit the list', () => {
	expect(() => nextStep(['a', 'b'], ['z'], { kind: 'all' })).toThrow();
	expect(() => nextStep(['a', 'b'], ['a', 'a'], { kind: 'all' })).toThrow();
});
```

- [ ] **Step 2: Run** `pnpm test ranking`. Expected: FAIL, module not found.

- [ ] **Step 3: Implement**

Each algorithm is a generator that yields a pair and receives the winner. In a trial, both generators ranked correctly, and `mergeInsertion` met the worst-case counts above exactly.

```ts
type Asker = Generator<[string, string], string[], string>;

// Ford–Johnson merge insertion. Returns ids best first.
function* mergeInsertion(ids: readonly string[]): Asker {
	if (ids.length < 2) return [...ids];
	const loserOf = new Map<string, string>();
	const winners: string[] = [];
	for (let i = 0; i + 1 < ids.length; i += 2) {
		const [a, b] = [ids[i]!, ids[i + 1]!];
		const winner = yield [a, b];
		winners.push(winner);
		loserOf.set(winner, winner === a ? b : a);
	}
	// Worst first from here, so each loser belongs somewhere before its winner.
	const sorted = (yield* mergeInsertion(winners)).reverse();
	const pending = sorted.map(winner => loserOf.get(winner)!);
	if (ids.length % 2) pending.push(ids.at(-1)!);
	const chain = [pending[0]!, ...sorted];
	// Insert in Jacobsthal-sized groups (up to 3, 5, 11, 21, ...), each from its
	// far end, so every binary search covers at most 2^k - 1 entries.
	let done = 1;
	let previous = 1;
	let current = 3;
	while (done < pending.length) {
		const end = Math.min(current, pending.length);
		for (let i = end - 1; i >= done; i--) {
			const id = pending[i]!;
			let lo = 0;
			let hi = i < sorted.length ? chain.indexOf(sorted[i]!) : chain.length;
			while (lo < hi) {
				const mid = (lo + hi) >> 1;
				if ((yield [id, chain[mid]!]) === id) lo = mid + 1;
				else hi = mid;
			}
			chain.splice(lo, 0, id);
		}
		done = end;
		[previous, current] = [current, current + 2 * previous];
	}
	return chain.reverse();
}

// Knockout. The next-best item must have lost directly to one already placed.
function* tournament(ids: readonly string[], count: number, ranked: string[]): Asker {
	const beaten = new Map<string, string[]>(ids.map(id => [id, []]));
	let pool = [...ids];
	while (ranked.length < count && pool.length > 0) {
		while (pool.length > 1) {
			// Pair the items with the fewest wins, to keep the bracket shallow.
			pool.sort((a, b) => beaten.get(a)!.length - beaten.get(b)!.length);
			const [a, b] = pool.splice(0, 2) as [string, string];
			const winner = yield [a, b];
			beaten.get(winner)!.push(winner === a ? b : a);
			pool.push(winner);
		}
		const best = pool[0]!;
		ranked.push(best);
		pool = [...beaten.get(best)!];
	}
	return ranked;
}
```

`nextStep` uses `mergeInsertion` for `all` and for `top` when `count >= ids.length - 1`, slicing the result to `count`; otherwise it uses `tournament`. It feeds in each answer and throws if one is not in the current pair or arrives after the end. `maxQuestions` for a full sort is the sum of `Math.ceil(Math.log2(0.75 * i))` for `i` from 2 to `ids.length`.

- [ ] **Step 4: Run** `pnpm test ranking`. Expected: PASS.
- [ ] **Step 5: Commit**: `feat: add pure ranking engine with top-N`

---

### Task 3: Items and session state

**Files:**
- Create: `src/lib/items.ts`, `src/lib/session.ts`
- Test: `src/lib/items.test.ts`, `src/lib/session.test.ts`

**Interfaces:**
- Consumes: `Goal`, `Step`, `nextStep` from Task 2
- Produces:

```ts
// items.ts
export interface Item { id: string; name: string }
export function parseItems(text: string): Item[]; // ids are '0', '1', ... in input order
export function shuffle<T>(items: readonly T[]): T[]; // Fisher–Yates on a copy

// session.ts
export interface Session {
	version: 1;
	text: string;
	goal: Goal;
	items: Item[] | null; // null while editing; shuffled order while ranking
	answers: string[];
}
export type Action =
	| { type: 'setText'; text: string }
	| { type: 'setGoal'; goal: Goal }
	| { type: 'start'; items: Item[] }
	| { type: 'answer'; id: string }
	| { type: 'undo' }
	| { type: 'editList' } // back to the form, keeping text and goal
	| { type: 'clear' };
export const initialSession: Session; // goal: { kind: 'top', count: 1 }
export function reducer(session: Session, action: Action): Session;
export function getStep(session: Session): Step | null; // null while editing
```

- [ ] **Step 1: Write the failing tests**

```ts
test('cleans pasted text', () => {
	expect(parseItems('  a \r\n\r\nb\n   \na\n').map(i => i.name)).toEqual(['a', 'b']);
});
test('shuffle leaves its input alone', () => {
	const input = [1, 2, 3];
	expect(shuffle(input).toSorted()).toEqual([1, 2, 3]);
	expect(input).toEqual([1, 2, 3]);
});

const started = reducer(
	{ ...initialSession, text: 'a\nb', goal: { kind: 'all' } },
	{ type: 'start', items: parseItems('a\nb') },
);
test('undo restores the question', () => {
	const answered = reducer(started, { type: 'answer', id: '1' });
	expect(getStep(answered)).toMatchObject({ pair: null, ranked: ['1', '0'] });
	expect(reducer(answered, { type: 'undo' })).toEqual(started);
});
test('undo with no answers changes nothing', () => {
	expect(reducer(started, { type: 'undo' })).toEqual(started);
});
test('an id outside the current pair is ignored', () => {
	expect(reducer(started, { type: 'answer', id: 'zzz' })).toEqual(started);
});
test('editList keeps text and goal, clear resets', () => {
	const edited = reducer(started, { type: 'editList' });
	expect(edited).toEqual({ ...started, items: null, answers: [] });
	expect(reducer(started, { type: 'clear' })).toEqual(initialSession);
});
```

- [ ] **Step 2: Run** `pnpm test items session`. Expected: FAIL.
- [ ] **Step 3: Implement both files.** Deduplicate on the exact trimmed name. The caller shuffles before dispatching `start`, which keeps the reducer pure.
- [ ] **Step 4: Run** `pnpm test items session`. Expected: PASS.
- [ ] **Step 5: Commit**: `feat: add session reducer with undo`

---

### Task 4: Framework-free interface

**Files:**
- Create: `src/main.ts`, `src/app.ts`, `src/form-view.ts`, `src/ranking-view.ts`
- Modify: `index.html`, `src/index.css`, `vite.config.ts`, `tsconfig.json`, `package.json`, `pnpm-lock.yaml`
- Delete: `src/main.tsx`, `src/components/`, `src/lib/sort.ts`, `src/lib/util.ts`
- Test: `src/app.test.ts`

**Interfaces:**
- Consumes: everything Task 3 produces
- Produces:

```ts
// app.ts
export function startApp(root: HTMLElement): void; // root is <main>
// form-view.ts and ranking-view.ts: attach listeners once, return a render function
export function createFormView(root: HTMLElement, dispatch: (action: Action) => void): (session: Session) => void;
export function createRankingView(root: HTMLElement, dispatch: (action: Action) => void): (session: Session) => void;
```

- [ ] **Step 1: Write the failing tests**

`mountPage()` loads the body of `index.html?raw` and calls `startApp` on its `<main>`. `begin(text, goalLabel)` mounts, types the list, picks the goal and clicks Start. `choices()` returns the two buttons in the group labelled `Which matters more?`. Keep the Task 1 smoke test.

```ts
test('the item picked last is listed first', async () => {
	await begin('A\nB', 'Everything');
	const pick = choices()[1]!;
	const name = pick.textContent!;
	await user.click(pick);
	expect(screen.getAllByRole('listitem')[0]).toHaveTextContent(name);
});
test('duplicate lines finish normally', async () => {
	await begin('A\nA\nB', 'Everything');
	await user.click(choices()[0]!);
	expect(screen.getAllByRole('listitem')).toHaveLength(2);
});
test('a double-click answers once', async () => {
	await begin('A\nB\nC\nD', 'Everything');
	await user.dblClick(choices()[0]!);
	expect(screen.getByText('Question 2 of at most 5')).toBeVisible();
});
test('top goals show how many are placed', async () => {
	await begin('A\nB\nC\nD\nE', 'Top 3');
	expect(screen.getByText('Question 1, 0 of 3 placed')).toBeVisible();
});
test('the final answer can be undone', async () => {
	await begin('A\nB', 'Just the top one');
	await user.click(choices()[0]!);
	await user.click(screen.getByRole('button', { name: 'Undo' }));
	expect(choices()).toHaveLength(2);
});
test('Edit list keeps the text', async () => {
	await begin('A\nB', 'Everything');
	await user.click(screen.getByRole('button', { name: 'Edit list' }));
	expect(screen.getByRole('textbox')).toHaveValue('A\nB');
});
test('goals can be chosen by keyboard', async () => {
	mountPage();
	await user.tab();
	expect(screen.getByRole('radio', { name: 'Just the top one' })).toHaveFocus();
});
test('item names are shown as text, not markup', async () => {
	await begin('<img src=x>\nB', 'Everything');
	expect(document.querySelector('main img')).toBeNull();
	expect(choices().map(button => button.textContent)).toContain('<img src=x>');
});
```

- [ ] **Step 2: Run** `pnpm test app`. Expected: FAIL.

- [ ] **Step 3: Build the form**

- Static markup in `index.html`; carry over the Tailwind classes from the React components.
- Goals, in order: `Just the top one`, `Top 3`, `Top 5`, `Everything`.
- Start is disabled below 2 unique items. Show the unique item count under the textarea.
- Radios use `sr-only`, not `hidden`, with a `peer-focus-visible` outline on the label.
- Rendering must not reset the textarea when its value already matches, so the caret stays put.

- [ ] **Step 4: Build the ranking view**

- Hide the inactive section with the `hidden` attribute.
- Reuse the same two choice buttons for every question, so keyboard focus survives. Ignore clicks where `event.detail > 1`: this drops the second half of a double-click but keeps keyboard activation, where `detail` is 0.
- Progress is an `aria-live="polite"` line: `Question {n} of at most {max}` when `maxQuestions` is known, otherwise `Question {n}, {placed} of {count} placed`.
- While ranking, list every item with the current pair highlighted, as now.
- When finished, show a numbered `<ol>` of `ranked`. For top goals, put the remaining items under `Not ranked` as a comma-separated paragraph.
- Buttons: `Undo` (disabled with no answers, present on the results screen), `Edit list`, `Clear`.
- When the view changes, move focus: to the first choice on Start and after undoing a result, to the results heading (`tabindex="-1"`) on finishing, and to the textarea on `Edit list` and `Clear`.
- Long names wrap (`wrap-anywhere`).

- [ ] **Step 5: Remove React, then verify**

Remove `react`, `react-dom`, `classnames`, `@vitejs/plugin-react` and the React types, plus `jsx` in `tsconfig.json`.

Run: `pnpm typecheck`, `pnpm test`, `pnpm build`, `grep -rnE "console\.|innerHTML|react" src --include='*.ts' --exclude='*.test.ts'`
Expected: the first three exit 0 and grep prints nothing.

- [ ] **Step 6: Commit**: `feat: rebuild the interface without a framework`

---

### Task 5: Saved sessions

**Files:**
- Create: `src/lib/storage.ts`
- Modify: `src/app.ts`
- Test: `src/lib/storage.test.ts`, `src/app.test.ts`

**Interfaces:**
- Consumes: `Session`, `initialSession`, `getStep`
- Produces: `STORAGE_KEY = 'prioritizer:session'`, `loadSession(): Session`, `saveSession(session: Session): void`

- [ ] **Step 1: Write the failing tests**

```ts
test('round trip', () => {
	const session = { ...initialSession, text: 'a\nb' };
	saveSession(session);
	expect(loadSession()).toEqual(session);
});
test.each([
	'not json',
	'null',
	'{"version":2}',
	'{"version":1,"text":"a","goal":{"kind":"all"},"items":[{"id":"0","name":"a"}],"answers":["9"]}',
])('bad data gives an empty session: %s', raw => {
	localStorage.setItem(STORAGE_KEY, raw);
	expect(loadSession()).toEqual(initialSession);
});
test('blocked storage does not throw', () => {
	vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
	vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
	expect(loadSession()).toEqual(initialSession);
	expect(() => saveSession(initialSession)).not.toThrow();
	vi.restoreAllMocks();
});
```

In `app.test.ts`, add `resumes after a reload`: begin `A\nB\nC\nD` with Everything, answer once, call `mountPage()` again, and expect `Question 2 of at most 5` with the same two choices.

- [ ] **Step 2: Run** `pnpm test storage app`. Expected: FAIL.
- [ ] **Step 3: Implement.** `loadSession` checks the version and the type of every field, then calls `getStep` so that mismatched answers are caught too. Any failure returns `initialSession`. `startApp` starts from `loadSession()` and calls `saveSession` after every action.
- [ ] **Step 4: Run** `pnpm test`. Expected: PASS.
- [ ] **Step 5: Commit**: `feat: save the session in the browser`

---

### Task 6: GitHub Pages and project identity

**Files:**
- Modify: `.github/workflows/ci.yml`, `README.md`, `index.html`, `public/favicon/site.webmanifest`
- Delete: `public/favicon/browserconfig.xml`, `public/favicon/mstile-150x150.png`

**Interfaces:**
- Consumes: the `typecheck`, `test` and `build` jobs from Task 1
- Produces: the live site at `https://tvanantwerp.github.io/prioritizer/`, published on the first push to `master` after this merges

- [ ] **Step 1: Add the deploy job.** The `build` job uploads `dist` with `actions/upload-pages-artifact@v5`, only on pushes to `master`. A `deploy` job with the same condition `needs: [typecheck, test, build]`, runs `actions/deploy-pages@v5`, uses the `github-pages` environment with the deployment URL, and is the only job granted `pages: write` and `id-token: write`. Give it a `pages` concurrency group with `cancel-in-progress: false`.
- [ ] **Step 2: Fix the manifest.** `name` and `short_name` become `Prioritizer`, icon paths become relative to the manifest (`android-chrome-192x192.png`), and `start_url` is `"../"`. Delete the two Microsoft tile files and the `msapplication-TileColor` tag.
- [ ] **Step 3: Rewrite the README** to cover what the app does, the live URL, the four goals, how ranking works (Ford–Johnson and knockout, with the 20-item question counts), that lists stay in the browser, the pnpm scripts, and how deployment works.
- [ ] **Step 4: Verify.** Run: `pnpm build && ! grep -nE '(href|src)="/' dist/index.html && ! grep -n '"/' dist/favicon/site.webmanifest && ! grep -i astro README.md`. Expected: exit 0 with no output from grep.
- [ ] **Step 5: Commit**: `ci: deploy to GitHub Pages and replace template identity`

Repository setting, changed once by the owner or coordinator, not in code: Pages source set to "GitHub Actions".
