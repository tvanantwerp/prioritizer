import { createFormView } from './form-view';
import { createRankingView } from './ranking-view';
import { shuffle } from './lib/items';
import { initialSession, reducer, type Action } from './lib/session';

export function startApp(root: HTMLElement): void {
	let session = initialSession;

	const dispatch = (action: Action) => {
		session = reducer(
			session,
			action.type === 'start'
				? { ...action, items: shuffle(action.items) }
				: action,
		);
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
