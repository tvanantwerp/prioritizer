import { createFormView } from './form-view';
import { createRankingView } from './ranking-view';
import { shuffle } from './lib/items';
import { reducer, type Action } from './lib/session';
import { loadSession, saveSession } from './lib/storage';

export function startApp(root: HTMLElement): void {
	let session = loadSession();

	const dispatch = (action: Action) => {
		session = reducer(
			session,
			action.type === 'start'
				? { ...action, items: shuffle(action.items) }
				: action,
		);
		saveSession(session);
		render();
	};

	const renderForm = createFormView(root, dispatch);
	const renderRanking = createRankingView(root, dispatch);
	const render = () => {
		renderForm(session);
		renderRanking(session);
	};
	render();
}
