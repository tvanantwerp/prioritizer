import { expect, test } from 'vitest';
import { nextStep, type Goal } from './ranking';

const ids = (n: number): string[] =>
	Array.from({ length: n }, (_, i) => `${i}`);

// Always answers with the lower number, so the right ranking is ascending.
function play(order: readonly string[], goal: Goal) {
	const answers: string[] = [];
	const seen = new Set<string>();
	let step = nextStep(order, answers, goal);
	while (step.pair) {
		const [a, b] = step.pair;
		const key = [a, b].sort().join();
		if (seen.has(key)) throw new Error(`repeated pair ${key}: ${order}`);
		seen.add(key);
		answers.push(Number(a) < Number(b) ? a : b);
		step = nextStep(order, answers, goal);
	}
	return {
		ranked: step.ranked,
		asked: answers.length,
		maxQuestions: step.maxQuestions,
	};
}

function* permutations(items: string[]): Generator<string[]> {
	if (items.length < 2) {
		yield items;
		return;
	}
	for (const [i, first] of items.entries()) {
		for (const rest of permutations(items.toSpliced(i, 1))) {
			yield [first, ...rest];
		}
	}
}

function shuffled(items: string[]): string[] {
	const copy = [...items];
	for (let i = copy.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[copy[i], copy[j]] = [copy[j]!, copy[i]!];
	}
	return copy;
}

// Known worst-case counts for Ford–Johnson, sizes 1 to 8
const worst = [0, 1, 3, 5, 7, 10, 13, 16];
test.each(worst.map((max, i) => [i + 1, max] as const))(
	'sorts every ordering of %i items in at most %i questions',
	(n, max) => {
		let most = 0;
		for (const order of permutations(ids(n))) {
			const result = play(order, { kind: 'all' });
			if (result.ranked.join() !== ids(n).join()) {
				throw new Error(`wrong: ${order}`);
			}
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

test.each([
	[5, 7],
	[10, 22],
	[20, 62],
	[30, 111],
])('%i items need at most %i', (n, max) => {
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
	const top5 = { kind: 'top', count: 5 } as const;
	expect(nextStep(ids(4), [], top5).maxQuestions).toBe(5);
	expect(nextStep(ids(6), [], top5).maxQuestions).toBe(10);
	expect(nextStep(ids(7), [], top5).maxQuestions).toBeNull();
});

test('rejects answers that do not fit the list', () => {
	expect(() => nextStep(['a', 'b'], ['z'], { kind: 'all' })).toThrow();
	expect(() => nextStep(['a', 'b'], ['a', 'a'], { kind: 'all' })).toThrow();
});
