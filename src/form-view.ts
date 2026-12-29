import { parseItems } from './lib/items';
import type { Goal } from './lib/ranking';
import type { Action, Session } from './lib/session';

function toGoal(value: string): Goal {
	return value === 'all'
		? { kind: 'all' }
		: { kind: 'top', count: Number(value) };
}

export function createFormView(
	root: HTMLElement,
	dispatch: (action: Action) => void,
): (session: Session) => void {
	const form = root.querySelector<HTMLFormElement>('#form-view')!;
	const textarea = form.querySelector('textarea')!;
	const radios = form.querySelectorAll<HTMLInputElement>('input[name="goal"]');
	const count = form.querySelector('#item-count')!;
	const start = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;

	textarea.addEventListener('input', () =>
		dispatch({ type: 'setText', text: textarea.value }),
	);
	for (const radio of radios) {
		radio.addEventListener('change', () =>
			dispatch({ type: 'setGoal', goal: toGoal(radio.value) }),
		);
	}
	form.addEventListener('submit', event => {
		event.preventDefault();
		dispatch({ type: 'start', items: parseItems(textarea.value) });
	});

	return ({ text, goal, items }) => {
		const returning = form.hidden && !items;
		form.hidden = items !== null;
		// Assigning the same value can still move the caret.
		if (textarea.value !== text) textarea.value = text;
		const selected = goal.kind === 'all' ? 'all' : `${goal.count}`;
		for (const radio of radios) radio.checked = radio.value === selected;
		const unique = parseItems(text).length;
		count.textContent = `${unique} unique ${unique === 1 ? 'item' : 'items'}`;
		start.disabled = unique < 2;
		if (returning) textarea.focus();
	};
}
