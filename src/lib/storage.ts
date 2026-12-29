import type { Item } from './items';
import type { Goal } from './ranking';
import { getStep, initialSession, type Session } from './session';

export const STORAGE_KEY = 'prioritizer:session';

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null;
}

function toGoal(value: unknown): Goal {
	if (isRecord(value)) {
		const { kind, count } = value;
		if (kind === 'all') return { kind };
		if (kind === 'top' && (count === 1 || count === 3 || count === 5)) {
			return { kind, count };
		}
	}
	throw new Error('Bad goal');
}

function toItem(value: unknown): Item {
	if (isRecord(value)) {
		const { id, name } = value;
		if (typeof id === 'string' && typeof name === 'string') return { id, name };
	}
	throw new Error('Bad item');
}

function toItems(value: unknown): Item[] | null {
	if (value === null) return null;
	if (!Array.isArray(value) || value.length < 2) throw new Error('Bad items');
	const items = value.map(toItem);
	if (new Set(items.map(item => item.id)).size !== items.length) {
		throw new Error('Duplicate ids');
	}
	return items;
}

function toSession(value: unknown): Session {
	if (!isRecord(value)) throw new Error('Bad session');
	const { version, text, goal, items, answers } = value;
	if (version !== 1 || typeof text !== 'string') {
		throw new Error('Bad session');
	}
	if (
		!Array.isArray(answers) ||
		!answers.every(answer => typeof answer === 'string')
	) {
		throw new Error('Bad answers');
	}
	const session: Session = {
		version,
		text,
		goal: toGoal(goal),
		items: toItems(items),
		answers,
	};
	if (!session.items && answers.length > 0) throw new Error('Bad answers');
	getStep(session); // throws if the answers don't fit the questions
	return session;
}

export function loadSession(): Session {
	try {
		const raw = localStorage.getItem(STORAGE_KEY);
		return raw === null ? initialSession : toSession(JSON.parse(raw));
	} catch {
		return initialSession;
	}
}

export function saveSession(session: Session): void {
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
	} catch {
		// Storage can be blocked or full. The app works without it, and there is
		// nothing the user needs to do.
	}
}
