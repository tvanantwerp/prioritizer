import { screen } from '@testing-library/dom';
import { expect, test } from 'vitest';
import html from '../index.html?raw';

test('the page starts with an empty list and a disabled Start button', async () => {
	document.body.innerHTML = new DOMParser().parseFromString(
		html,
		'text/html',
	).body.innerHTML;
	await import('./main');
	expect(await screen.findByRole('textbox')).toHaveValue('');
	expect(screen.getByRole('button', { name: 'Start' })).toBeDisabled();
});
