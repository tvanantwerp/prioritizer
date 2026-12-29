import type { Item } from './items';
import { nextStep, type Goal, type Step } from './ranking';

export interface Session {
	version: 1;
	text: string;
	goal: Goal;
	items: Item[] | null; // null while editing; shuffled order while ranking
	answers: string[];
}

export type Action =
	| { type: 'setText'; text: string }
	| { type: 'setGoal'; goal: Goal }
	| { type: 'start'; items: Item[] }
	| { type: 'answer'; id: string }
	| { type: 'undo' }
	| { type: 'editList' } // back to the form, keeping text and goal
	| { type: 'clear' };

export const initialSession: Session = {
	version: 1,
	text: '',
	goal: { kind: 'top', count: 1 },
	items: null,
	answers: [],
};

export function getStep({ items, answers, goal }: Session): Step | null {
	if (!items) return null;
	return nextStep(
		items.map(item => item.id),
		answers,
		goal,
	);
}

export function reducer(session: Session, action: Action): Session {
	switch (action.type) {
		case 'setText':
			return { ...session, text: action.text };
		case 'setGoal':
			// Answers already given may not fit another goal's questions.
			if (session.items) return session;
			return { ...session, goal: action.goal };
		case 'start':
			return { ...session, items: action.items, answers: [] };
		case 'answer':
			// A stale or repeated click would make nextStep throw.
			if (!getStep(session)?.pair?.includes(action.id)) return session;
			return { ...session, answers: [...session.answers, action.id] };
		case 'undo':
			return { ...session, answers: session.answers.slice(0, -1) };
		case 'editList':
			return { ...session, items: null, answers: [] };
		case 'clear':
			return initialSession;
	}
}
