export type Goal = { kind: 'all' } | { kind: 'top'; count: number };

export interface Step {
	pair: [string, string] | null; // null means finished
	// Best first. A knockout fills this as it goes; a full sort only at the end.
	ranked: string[];
	maxQuestions: number | null; // worst case for a full sort; null for a knockout
}

// Yields a pair and receives the winner of it.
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
function* tournament(
	ids: readonly string[],
	count: number,
	ranked: string[],
): Asker {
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

function fullSortMaxQuestions(size: number): number {
	let total = 0;
	for (let i = 2; i <= size; i++) total += Math.ceil(Math.log2(0.75 * i));
	return total;
}

export function nextStep(
	ids: readonly string[],
	answers: readonly string[], // winning ids, in the order asked
	goal: Goal,
): Step {
	const count = goal.kind === 'all' ? ids.length : goal.count;
	// A knockout saves nothing when nearly every item has to be placed.
	const fullSort = count >= ids.length - 1;
	const ranked: string[] = [];
	const asker = fullSort ? mergeInsertion(ids) : tournament(ids, count, ranked);

	let turn = asker.next();
	for (const answer of answers) {
		if (turn.done || !turn.value.includes(answer)) {
			throw new Error(`Answer does not fit the list: ${answer}`);
		}
		turn = asker.next(answer);
	}

	return {
		pair: turn.done ? null : turn.value,
		ranked: turn.done ? turn.value.slice(0, count) : [...ranked],
		maxQuestions: fullSort ? fullSortMaxQuestions(ids.length) : null,
	};
}
