import type { App } from 'obsidian';
import { getCustomCss, openWithDefaultApp } from './types';

const INVALID_NAME_CHARS = /[\\/:*?"<>|]/;

export function normalizeSnippetName(raw: string): string {
	return raw.trim().replace(/\.css$/i, '').trim();
}

export function validateSnippetName(name: string): string | null {
	if (!name) {
		return 'Enter a snippet name.';
	}
	if (name.startsWith('.')) {
		return 'Snippet name cannot start with a dot.';
	}
	if (name.includes('..')) {
		return 'Snippet name cannot contain "..".';
	}
	if (INVALID_NAME_CHARS.test(name)) {
		return 'Snippet name contains invalid characters.';
	}
	return null;
}

export function getSnippetNames(app: App): string[] {
	return [...getCustomCss(app).snippets].sort((a, b) => a.localeCompare(b));
}

export function isSnippetEnabled(app: App, name: string): boolean {
	return getCustomCss(app).enabledSnippets.has(name);
}

export function setSnippetEnabled(app: App, name: string, enabled: boolean): void {
	getCustomCss(app).setCssEnabledStatus(name, enabled);
}

export function openSnippet(app: App, name: string): void {
	openWithDefaultApp(app, getCustomCss(app).getSnippetPath(name));
}

export async function ensureSnippetsFolder(app: App): Promise<string> {
	const folder = getCustomCss(app).getSnippetsFolder();
	if (!(await app.vault.adapter.exists(folder))) {
		await app.vault.createFolder(folder);
	}
	return folder;
}

export async function openSnippetsFolder(app: App): Promise<void> {
	const folder = await ensureSnippetsFolder(app);
	openWithDefaultApp(app, folder);
}

function invalidateSnippetCache(app: App, path: string): void {
	getCustomCss(app).csscache?.delete(path);
}

export async function reloadSnippets(app: App): Promise<void> {
	const customCss = getCustomCss(app);
	for (const name of customCss.snippets) {
		invalidateSnippetCache(app, customCss.getSnippetPath(name));
	}
	await customCss.readSnippets(true);
}

export async function saveSnippetFile(app: App, name: string, content: string): Promise<void> {
	const customCss = getCustomCss(app);
	const path = customCss.getSnippetPath(name);
	await app.vault.adapter.write(path, content);
	invalidateSnippetCache(app, path);
	await customCss.readSnippets(true);
}

export function getUniqueSnippetName(app: App, rawBase: string): string {
	const base = normalizeSnippetName(rawBase);
	if (!base) {
		return '';
	}
	const existing = new Set(getCustomCss(app).snippets);
	if (!existing.has(base)) {
		return base;
	}
	let index = 1;
	while (existing.has(`${base}-${index}`)) {
		index++;
	}
	return `${base}-${index}`;
}

export async function createSnippetFile(app: App, name: string, content: string): Promise<boolean> {
	const path = getCustomCss(app).getSnippetPath(name);
	if (await app.vault.adapter.exists(path)) {
		return false;
	}
	await ensureSnippetsFolder(app);
	await app.vault.create(path, content);
	return true;
}
