import { getStep, type Action, type Session } from './lib/session';

export function createRankingView(
	root: HTMLElement,
	dispatch: (action: Action) => void,
): (session: Session) => void {
	const find = <T extends HTMLElement = HTMLElement>(selector: string) =>
		root.querySelector<T>(selector)!;
	const view = find('#ranking-view');
	const question = find('#question');
	const choices = [
		...view.querySelectorAll<HTMLButtonElement>('#choices button'),
	];
	const progress = find('#progress');
	const results = find('#results');
	const heading = find('#results h2');
	const rankedList = find('#ranked');
	const unranked = find('#unranked');
	const unrankedNames = find('#unranked p');
	const itemList = find('#item-list');
	const undo = find<HTMLButtonElement>('#undo');

	let pair: [string, string] | null = null;
	let shown: 'form' | 'question' | 'results' = 'form';
	let burstTarget: EventTarget | null = null;

	// Capture phase on the root, so that clicks on Start are seen too.
	root.addEventListener(
		'click',
		event => {
			if (event.detail <= 1) burstTarget = event.target;
		},
		true,
	);

	// A double-click can carry on into a button that has just moved under it.
	function onAimedClick(button: HTMLElement, action: Action) {
		button.addEventListener('click', event => {
			if (event.detail > 1 && burstTarget !== button) return;
			dispatch(action);
		});
	}

	choices.forEach((choice, i) => {
		choice.addEventListener('click', event => {
			// The second click of a double-click would answer the next question.
			if (event.detail > 1 || !pair) return;
			dispatch({ type: 'answer', id: pair[i]! });
		});
	});
	onAimedClick(undo, { type: 'undo' });
	onAimedClick(find('#edit-list'), { type: 'editList' });
	onAimedClick(find('#clear'), { type: 'clear' });

	function listItem(name: string, className = '') {
		const li = document.createElement('li');
		li.className = `wrap-anywhere ${className}`;
		li.textContent = name;
		return li;
	}

	return session => {
		const step = getStep(session);
		view.hidden = !step;
		if (!step) {
			shown = 'form';
			return;
		}

		const items = session.items!;
		const names = new Map(items.map(item => [item.id, item.name]));
		const next = step.pair ? 'question' : 'results';
		const undoHadFocus = document.activeElement === undo;
		pair = step.pair;

		question.hidden = !pair;
		results.hidden = !!pair;
		itemList.hidden = !pair;
		undo.disabled = session.answers.length === 0;

		if (pair) {
			choices.forEach((choice, i) => {
				choice.textContent = names.get(pair![i]!)!;
			});
			const number = session.answers.length + 1;
			const { goal } = session;
			const count =
				goal.kind === 'all' ? items.length : Math.min(goal.count, items.length);
			progress.textContent =
				step.maxQuestions === null
					? `Question ${number}, ${step.ranked.length} of ${count} placed`
					: `Question ${number} of at most ${step.maxQuestions}`;
			itemList.replaceChildren(
				...items.map(item =>
					listItem(
						item.name,
						pair!.includes(item.id)
							? 'text-center py-1 px-2 mb-4 break-inside-avoid bg-green-100 text-green-600'
							: 'text-center py-1 px-2 mb-4 break-inside-avoid',
					),
				),
			);
		} else {
			progress.textContent = '';
			rankedList.replaceChildren(
				...step.ranked.map(id => listItem(names.get(id)!)),
			);
			const ranked = new Set(step.ranked);
			const rest = items.filter(item => !ranked.has(item.id));
			unranked.hidden = rest.length === 0;
			unrankedNames.textContent = rest.map(item => item.name).join(', ');
		}

		if (next !== shown) {
			(next === 'question' ? choices[0]! : heading).focus();
		} else if (undoHadFocus && undo.disabled) {
			choices[0]!.focus();
		}
		shown = next;
	};
}
