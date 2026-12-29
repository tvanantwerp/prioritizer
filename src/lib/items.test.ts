import { afterEach, describe, expect, test, vi } from 'vitest';
import { parseItems, shuffle } from './items';

afterEach(() => {
	vi.restoreAllMocks();
});

describe('parseItems', () => {
	test('cleans pasted text', () => {
		expect(parseItems('  a \r\n\r\nb\n   \na\n').map(i => i.name)).toEqual([
			'a',
			'b',
		]);
	});

	test('numbers ids in input order, skipping dropped lines', () => {
		expect(parseItems('b\n\nb\na')).toEqual([
			{ id: '0', name: 'b' },
			{ id: '1', name: 'a' },
		]);
	});

	test('keeps names that differ only in case', () => {
		expect(parseItems('a\nA').map(i => i.name)).toEqual(['a', 'A']);
	});

	test('returns nothing for blank text', () => {
		expect(parseItems(' \n\t\n')).toEqual([]);
	});
});

describe('shuffle', () => {
	test('leaves its input alone', () => {
		const input = [1, 2, 3];
		expect(shuffle(input).toSorted()).toEqual([1, 2, 3]);
		expect(input).toEqual([1, 2, 3]);
	});

	test('swaps each position with a random earlier one or itself', () => {
		vi.spyOn(Math, 'random').mockReturnValue(0);
		expect(shuffle([1, 2, 3, 4])).toEqual([2, 3, 4, 1]);
	});

	test('can leave every item in place', () => {
		vi.spyOn(Math, 'random').mockReturnValue(0.999);
		expect(shuffle([1, 2, 3, 4])).toEqual([1, 2, 3, 4]);
	});
});
