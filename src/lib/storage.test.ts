import { afterEach, expect, test, vi } from 'vitest';
import { initialSession, type Session } from './session';
import { loadSession, saveSession, STORAGE_KEY } from './storage';

const ranking: Session = {
	version: 1,
	text: 'a\nb\nc',
	goal: { kind: 'all' },
	items: [
		{ id: '1', name: 'b' },
		{ id: '0', name: 'a' },
		{ id: '2', name: 'c' },
	],
	answers: ['0'],
};

function stored(changes: Record<string, unknown>): string {
	return JSON.stringify({ ...ranking, ...changes });
}

afterEach(() => {
	vi.restoreAllMocks();
});

test('round trip', () => {
	const session = { ...initialSession, text: 'a\nb' };
	saveSession(session);
	expect(loadSession()).toEqual(session);
});

test.each<Session['goal']>([
	{ kind: 'all' },
	{ kind: 'top', count: 1 },
	{ kind: 'top', count: 3 },
	{ kind: 'top', count: 5 },
])('round trip while ranking: %o', goal => {
	// The first question differs between a full sort and a knockout.
	const session = { ...ranking, goal, answers: [] };
	saveSession(session);
	expect(loadSession()).toEqual(session);
});

test('round trip keeps the answers', () => {
	saveSession(ranking);
	expect(loadSession()).toEqual(ranking);
});

test('unknown fields are dropped', () => {
	localStorage.setItem(
		STORAGE_KEY,
		stored({
			extra: 1,
			goal: { kind: 'all', count: 3 },
			items: ranking.items!.map(item => ({ ...item, extra: 1 })),
		}),
	);
	expect(loadSession()).toStrictEqual(ranking);
});

const [first, second] = ranking.items!;

test.each([
	'not json',
	'null',
	'{"version":2}',
	'{"version":1,"text":"a","goal":{"kind":"all"},"items":[{"id":"0","name":"a"}],"answers":["9"]}',
	stored({ version: 2 }),
	stored({ text: 1 }),
	stored({ goal: null }),
	stored({ goal: { kind: 'some' } }),
	stored({ goal: { kind: 'top' } }),
	stored({ goal: { kind: 'top', count: 2 } }),
	stored({ goal: { kind: 'top', count: '3' } }),
	stored({ goal: { kind: 'top', count: null } }),
	stored({ items: 'ab', answers: [] }),
	stored({ items: [], answers: [] }),
	stored({ items: [first], answers: [] }),
	stored({ items: [first, null], answers: [] }),
	stored({ items: [first, { name: 'x' }], answers: [] }),
	stored({ items: [first, { id: 9, name: 'x' }], answers: [] }),
	stored({ items: [first, { id: '9' }], answers: [] }),
	stored({ items: [first, { id: '9', name: 9 }], answers: [] }),
	stored({ items: [first, { ...second, id: first!.id }], answers: [] }),
	stored({ answers: null }),
	stored({ answers: [0] }),
	stored({ items: null, answers: [0] }),
	stored({ items: null, answers: ['0'] }),
	stored({ answers: ['9'] }),
])('bad data gives an empty session: %s', raw => {
	localStorage.setItem(STORAGE_KEY, raw);
	expect(loadSession()).toEqual(initialSession);
});

test('blocked storage does not throw', () => {
	vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
		throw new Error('blocked');
	});
	vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
		throw new Error('blocked');
	});
	expect(loadSession()).toEqual(initialSession);
	expect(() => saveSession(initialSession)).not.toThrow();
});
