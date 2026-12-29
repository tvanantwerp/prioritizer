import { describe, expect, test } from 'vitest';
import { parseItems } from './items';
import { getStep, initialSession, reducer, type Session } from './session';

const started = reducer(
	{ ...initialSession, text: 'a\nb', goal: { kind: 'all' } },
	{ type: 'start', items: parseItems('a\nb') },
);
const finished = reducer(started, { type: 'answer', id: '1' });
const editing = reducer(started, { type: 'editList' });

function freeze(session: Session): Session {
	Object.freeze(session.goal);
	Object.freeze(session.items);
	Object.freeze(session.answers);
	return Object.freeze(session);
}

describe('reducer', () => {
	test('starts out editing, looking for the top item', () => {
		expect(initialSession).toEqual({
			version: 1,
			text: '',
			goal: { kind: 'top', count: 1 },
			items: null,
			answers: [],
		});
		expect(getStep(initialSession)).toBeNull();
	});

	test('sets text and goal on the form', () => {
		const typed = reducer(initialSession, { type: 'setText', text: 'x' });
		const chosen = reducer(typed, { type: 'setGoal', goal: { kind: 'all' } });
		expect(chosen).toEqual({
			...initialSession,
			text: 'x',
			goal: { kind: 'all' },
		});
	});

	test('start keeps the given order and drops old answers', () => {
		const items = parseItems('a\nb').toReversed();
		const restarted = reducer(finished, { type: 'start', items });
		expect(restarted.items).toEqual(items);
		expect(restarted.answers).toEqual([]);
		expect(getStep(restarted)).toMatchObject({ pair: ['1', '0'] });
	});

	test('undo restores the question', () => {
		expect(getStep(finished)).toMatchObject({
			pair: null,
			ranked: ['1', '0'],
		});
		expect(reducer(finished, { type: 'undo' })).toEqual(started);
	});

	test('undo with no answers changes nothing', () => {
		expect(reducer(started, { type: 'undo' })).toEqual(started);
	});

	test('an id outside the current pair is ignored', () => {
		expect(reducer(started, { type: 'answer', id: 'zzz' })).toEqual(started);
	});

	test('an answer after the ranking is finished is ignored', () => {
		expect(reducer(finished, { type: 'answer', id: '1' })).toEqual(finished);
	});

	test('an answer while editing is ignored', () => {
		expect(reducer(editing, { type: 'answer', id: '1' })).toEqual(editing);
	});

	test('the goal cannot change under answers already given', () => {
		const goal = { kind: 'top', count: 1 } as const;
		expect(reducer(finished, { type: 'setGoal', goal })).toEqual(finished);
	});

	test('editList keeps text and goal, clear resets', () => {
		expect(editing).toEqual({ ...started, items: null, answers: [] });
		expect(reducer(started, { type: 'clear' })).toEqual(initialSession);
	});

	test('never mutates its input', () => {
		const session = freeze(structuredClone(started));
		const answered = freeze(reducer(session, { type: 'answer', id: '1' }));
		reducer(answered, { type: 'undo' });
		reducer(answered, { type: 'editList' });
		expect(session).toEqual(started);
		expect(answered).toEqual(finished);
	});
});
