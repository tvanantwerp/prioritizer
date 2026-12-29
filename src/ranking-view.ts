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
	let answerCount = 0;
	let shown: 'form' | 'question' | 'results' | null = null; // null until drawn
	let burstTarget: EventTarget | null = null;

	// A double-click can carry on into a control that has just moved under it.
	// Capturing on the root covers the form as well as this view.
	root.addEventListener(
		'click',
		event => {
			// A label's click is followed by one on its control: treat them as one.
			const target =
				(event.target as Element).closest('label')?.control ?? event.target;
			if (event.detail <= 1) burstTarget = target;
			else if (target !== burstTarget) {
				event.preventDefault(); // also stops submit and label activation
				event.stopPropagation();
			}
		},
		true,
	);

	function mayDiscard(message: (answers: string) => string) {
		if (answerCount === 0) return true;
		const answers = `${answerCount} ${answerCount === 1 ? 'answer' : 'answers'}`;
		return window.confirm(message(answers));
	}

	choices.forEach((choice, i) => {
		choice.addEventListener('click', event => {
			// The second click of a double-click would answer the next question.
			if (event.detail > 1 || !pair) return;
			dispatch({ type: 'answer', id: pair[i]! });
		});
		// Holding Enter would click again for every repeat.
		choice.addEventListener('keydown', event => {
			if (event.key === 'Enter' && event.repeat) event.preventDefault();
		});
	});
	undo.addEventListener('click', () => dispatch({ type: 'undo' }));
	find('#edit-list').addEventListener('click', () => {
		if (
			mayDiscard(
				answers => `Editing the list discards your ${answers}. Continue?`,
			)
		) {
			dispatch({ type: 'editList' });
		}
	});
	find('#clear').addEventListener('click', () => {
		if (mayDiscard(answers => `Clear the list and your ${answers}?`)) {
			dispatch({ type: 'clear' });
		}
	});

	function listItem(name: string, className = '') {
		const li = document.createElement('li');
		li.className = `wrap-anywhere ${className}`;
		li.textContent = name;
		return li;
	}

	return session => {
		const step = getStep(session);
		answerCount = session.answers.length;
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
		undo.disabled = answerCount === 0;

		if (pair) {
			choices.forEach((choice, i) => {
				choice.textContent = names.get(pair![i]!)!;
			});
			const number = answerCount + 1;
			const { goal } = session;
			const count =
				goal.kind === 'all' ? items.length : Math.min(goal.count, items.length);
			progress.textContent =
				step.maxQuestions === null
					? `Question ${number}, ${step.ranked.length} of ${count} placed`
					: `Question ${number} of at most ${step.maxQuestions}`;
			const [first, second] = pair.map(id => names.get(id)!);
			const announcement = document.createElement('span');
			announcement.className = 'sr-only';
			announcement.textContent = `: ${first}, or ${second}?`;
			progress.append(announcement);
			itemList.replaceChildren(
				...items.map(item =>
					listItem(
						item.name,
						pair!.includes(item.id)
							? 'text-center py-1 px-2 mb-4 break-inside-avoid bg-green-100 text-green-800'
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

		// A restored session must not take focus when the page loads.
		if (shown !== null && next !== shown) {
			(next === 'question' ? choices[0]! : heading).focus();
		} else if (undoHadFocus && undo.disabled) {
			choices[0]!.focus();
		}
		shown = next;
	};
}
