import { screen, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import html from '../index.html?raw';
import { startApp } from './app';

const user = userEvent.setup();

afterEach(() => {
	vi.restoreAllMocks();
});

function loadPage() {
	document.body.innerHTML = new DOMParser().parseFromString(
		html,
		'text/html',
	).body.innerHTML;
}

function mountPage() {
	loadPage();
	startApp(document.querySelector('main')!);
}

async function begin(text: string, goalLabel: string) {
	mountPage();
	await user.type(screen.getByRole('textbox'), text);
	await user.click(screen.getByRole('radio', { name: goalLabel }));
	await user.click(screen.getByRole('button', { name: 'Start' }));
}

function choices() {
	const group = screen.getByRole('group', { name: 'Which matters more?' });
	return within(group).getAllByRole('button');
}

async function finish() {
	while (screen.queryByRole('group', { name: 'Which matters more?' })) {
		await user.click(choices()[0]!);
	}
}

function button(name: string) {
	return screen.getByRole('button', { name });
}

function answerConfirm(answer: boolean) {
	return vi.spyOn(window, 'confirm').mockReturnValue(answer);
}

test('the page starts with an empty list and a disabled Start button', async () => {
	loadPage();
	await import('./main');
	expect(await screen.findByRole('textbox')).toHaveValue('');
	expect(button('Start')).toBeDisabled();
});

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
	await user.click(button('Undo'));
	expect(choices()).toHaveLength(2);
});

test('Edit list keeps the text', async () => {
	await begin('A\nB', 'Everything');
	await user.click(button('Edit list'));
	expect(screen.getByRole('textbox')).toHaveValue('A\nB');
});

test('Clear returns to an empty form', async () => {
	await begin('A\nB', 'Everything');
	await user.click(button('Clear'));
	expect(screen.getByRole('textbox')).toHaveValue('');
	expect(button('Start')).toBeDisabled();
	expect(screen.getByRole('radio', { name: 'Just the top one' })).toBeChecked();
});

test('unique items are counted', async () => {
	mountPage();
	expect(screen.getByText('0 unique items')).toBeVisible();
	await user.type(screen.getByRole('textbox'), 'A\n A \n\n');
	expect(screen.getByText('1 unique item')).toBeVisible();
	expect(button('Start')).toBeDisabled();
	await user.type(screen.getByRole('textbox'), 'B');
	expect(screen.getByText('2 unique items')).toBeVisible();
	expect(button('Start')).toBeEnabled();
});

test('a top 3 result names the items left over', async () => {
	await begin('A\nB\nC\nD\nE', 'Top 3');
	await finish();
	const ranked = screen.getAllByRole('listitem').map(item => item.textContent!);
	expect(ranked).toHaveLength(3);
	const heading = screen.getByRole('heading', { name: 'Not ranked' });
	const rest = heading.nextElementSibling!.textContent!.split(', ');
	expect([...ranked, ...rest].sort()).toEqual(['A', 'B', 'C', 'D', 'E']);
});

test('focus follows the view', async () => {
	answerConfirm(true);
	await begin('A\nB\nC', 'Everything');
	expect(choices()[0]).toHaveFocus();
	await user.click(choices()[0]!);
	await user.click(button('Undo'));
	expect(choices()[0]).toHaveFocus();
	await finish();
	expect(screen.getByRole('heading', { name: 'Results' })).toHaveFocus();
	await user.click(button('Undo'));
	expect(choices()[0]).toHaveFocus();
	await user.click(button('Edit list'));
	expect(screen.getByRole('textbox')).toHaveFocus();
});

test('focus stays on Undo while there is more to undo', async () => {
	await begin('A\nB\nC\nD', 'Everything');
	await user.click(choices()[0]!);
	await user.click(choices()[0]!);
	await user.click(button('Undo'));
	expect(button('Undo')).toHaveFocus();
});

test('focus goes to the textarea after Clear', async () => {
	await begin('A\nB', 'Everything');
	await user.click(button('Clear'));
	expect(screen.getByRole('textbox')).toHaveFocus();
});

function click(element: HTMLElement, detail: number) {
	element.dispatchEvent(
		new MouseEvent('click', { bubbles: true, cancelable: true, detail }),
	);
}

test('a double-click on a goal label is left alone, so focus stays', () => {
	mountPage();
	const label = screen.getByText('Top 3');
	click(label, 1);
	const second = new MouseEvent('click', {
		bubbles: true,
		cancelable: true,
		detail: 2,
	});
	label.dispatchEvent(second);
	expect(second.defaultPrevented).toBe(false);
	expect(screen.getByRole('radio', { name: 'Top 3' })).toBeChecked();
});

test.each(['Clear', 'Edit list', 'Undo'])(
	'a double-click on the last answer does not press %s',
	async name => {
		await begin('A\nB', 'Everything');
		click(choices()[0]!, 1);
		// A third click in the same burst is no more deliberate than the second.
		click(button(name), 2);
		click(button(name), 3);
		expect(screen.getByRole('heading', { name: 'Results' })).toBeVisible();
	},
);

test('a double-click on Edit list does not press Start', async () => {
	await begin('A\nB', 'Everything');
	click(button('Edit list'), 1);
	click(button('Start'), 2);
	expect(screen.getByRole('textbox')).toBeVisible();
});

test('a double-click on Edit list does not change the goal', async () => {
	await begin('A\nB', 'Everything');
	click(button('Edit list'), 1);
	click(screen.getByText('Top 3'), 2);
	expect(screen.getByRole('radio', { name: 'Everything' })).toBeChecked();
});

test('quick repeated clicks on Undo each undo an answer', async () => {
	await begin('A\nB\nC\nD', 'Everything');
	for (let i = 0; i < 3; i++) await user.click(choices()[0]!);
	for (const detail of [1, 2, 3]) click(button('Undo'), detail);
	expect(screen.getByText('Question 1 of at most 5')).toBeVisible();
});

test('the list is shuffled on Start', async () => {
	const random = vi.spyOn(Math, 'random').mockReturnValue(0);
	try {
		await begin('A\nB\nC', 'Everything');
		expect(
			screen.getAllByRole('listitem').map(item => item.textContent),
		).toEqual(['B', 'C', 'A']);
	} finally {
		random.mockRestore();
	}
});

test('the question is shown above the choices', async () => {
	await begin('A\nB', 'Everything');
	expect(screen.getByText('Which matters more?')).toBeVisible();
	await user.click(choices()[0]!);
	expect(screen.getByText('Which matters more?')).not.toBeVisible();
});

test('goals can be chosen by keyboard', async () => {
	mountPage();
	await user.tab();
	expect(screen.getByRole('radio', { name: 'Just the top one' })).toHaveFocus();
	await user.keyboard('{ArrowRight}');
	expect(screen.getByRole('radio', { name: 'Top 3' })).toBeChecked();
	for (const radio of screen.getAllByRole('radio')) {
		expect(radio).not.toHaveClass('hidden');
	}
});

test('Enter on a goal starts ranking', async () => {
	mountPage();
	await user.type(screen.getByRole('textbox'), 'A\nB');
	screen.getByRole('radio', { name: 'Just the top one' }).focus();
	await user.keyboard('{Enter}');
	expect(choices()).toHaveLength(2);
});

test('item names are shown as text, not markup', async () => {
	await begin('<img src=x>\nB', 'Everything');
	expect(document.querySelector('main img')).toBeNull();
	expect(choices().map(choice => choice.textContent)).toContain('<img src=x>');
});

test.each([
	['Clear', 1, 'Clear the list and your 1 answer?'],
	['Clear', 2, 'Clear the list and your 2 answers?'],
	['Edit list', 1, 'Editing the list discards your 1 answer. Continue?'],
	['Edit list', 2, 'Editing the list discards your 2 answers. Continue?'],
])('%s asks before discarding %i answer(s)', async (name, count, message) => {
	const confirm = answerConfirm(true);
	await begin('A\nB\nC\nD', 'Everything');
	for (let i = 0; i < count; i++) await user.click(choices()[0]!);
	await user.click(button(name));
	expect(confirm.mock.calls).toEqual([[message]]);
	expect(screen.getByRole('textbox')).toHaveValue(
		name === 'Clear' ? '' : 'A\nB\nC\nD',
	);
});

test.each(['Clear', 'Edit list'])(
	'declining the %s prompt changes nothing',
	async name => {
		const confirm = answerConfirm(false);
		await begin('A\nB\nC\nD', 'Everything');
		await user.click(choices()[0]!);
		const before = choices().map(choice => choice.textContent);
		await user.click(button(name));
		expect(confirm).toHaveBeenCalledOnce();
		expect(screen.getByText('Question 2 of at most 5')).toBeVisible();
		expect(choices().map(choice => choice.textContent)).toEqual(before);
	},
);

test.each(['Clear', 'Edit list'])(
	'%s does not ask when there are no answers',
	async name => {
		const confirm = answerConfirm(false);
		await begin('A\nB', 'Everything');
		await user.click(button(name));
		expect(confirm).not.toHaveBeenCalled();
		expect(screen.getByRole('textbox')).toBeVisible();
	},
);

test('the pair is announced with the progress', async () => {
	await begin('A\nB\nC\nD', 'Everything');
	await user.click(choices()[0]!);
	const [first, second] = choices().map(choice => choice.textContent);
	const progress = screen.getByText('Question 2 of at most 5');
	expect(progress).toHaveAttribute('aria-live', 'polite');
	expect(progress).toHaveTextContent(
		`Question 2 of at most 5: ${first}, or ${second}?`,
	);
	expect(screen.getByText(`: ${first}, or ${second}?`)).toHaveClass('sr-only');
});

test('holding Enter does not keep answering', async () => {
	await begin('A\nB\nC\nD', 'Everything');
	for (const choice of choices()) {
		for (const repeat of [false, true]) {
			const event = new KeyboardEvent('keydown', {
				key: 'Enter',
				bubbles: true,
				cancelable: true,
				repeat,
			});
			choice.dispatchEvent(event);
			expect(event.defaultPrevented).toBe(repeat);
		}
	}
});

test('resumes after a reload', async () => {
	await begin('A\nB\nC\nD', 'Everything');
	await user.click(choices()[0]!);
	const before = choices().map(choice => choice.textContent);
	mountPage();
	expect(screen.getByText('Question 2 of at most 5')).toBeVisible();
	expect(choices().map(choice => choice.textContent)).toEqual(before);
});

test('a reload during ranking does not move focus', async () => {
	await begin('A\nB\nC', 'Everything');
	mountPage();
	expect(document.body).toHaveFocus();
	await finish();
	expect(screen.getByRole('heading', { name: 'Results' })).toHaveFocus();
});

test('a reload on the results does not move focus', async () => {
	await begin('A\nB', 'Everything');
	await finish();
	mountPage();
	expect(screen.getByRole('heading', { name: 'Results' })).toBeVisible();
	expect(document.body).toHaveFocus();
	await user.click(button('Undo'));
	expect(choices()[0]).toHaveFocus();
});

test('a reload restores the form', async () => {
	mountPage();
	await user.type(screen.getByRole('textbox'), 'A\nB\nC');
	await user.click(screen.getByRole('radio', { name: 'Top 3' }));
	mountPage();
	expect(screen.getByRole('textbox')).toHaveValue('A\nB\nC');
	expect(screen.getByRole('radio', { name: 'Top 3' })).toBeChecked();
	expect(screen.getByText('3 unique items')).toBeVisible();
	expect(button('Start')).toBeEnabled();
	expect(document.body).toHaveFocus();
});

test('a reload after Clear shows an empty form', async () => {
	await begin('A\nB', 'Everything');
	await user.click(button('Clear'));
	mountPage();
	expect(screen.getByRole('textbox')).toHaveValue('');
	expect(button('Start')).toBeDisabled();
});

test.each(['Clear', 'Edit list'])(
	'declining the %s prompt keeps the saved session',
	async name => {
		answerConfirm(false);
		await begin('A\nB\nC\nD', 'Everything');
		await user.click(choices()[0]!);
		const before = choices().map(choice => choice.textContent);
		await user.click(button(name));
		mountPage();
		expect(screen.getByText('Question 2 of at most 5')).toBeVisible();
		expect(choices().map(choice => choice.textContent)).toEqual(before);
	},
);
