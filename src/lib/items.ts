export interface Item {
	id: string;
	name: string;
}

export function parseItems(text: string): Item[] {
	const names = text.split('\n').map(line => line.trim());
	return [...new Set(names.filter(Boolean))].map((name, i) => ({
		id: `${i}`,
		name,
	}));
}

// Fisher–Yates
export function shuffle<T>(items: readonly T[]): T[] {
	const result = [...items];
	for (let i = result.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[result[i], result[j]] = [result[j]!, result[i]!];
	}
	return result;
}
