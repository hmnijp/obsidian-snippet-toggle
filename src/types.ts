import type { App, Events } from 'obsidian';

export interface CustomCss {
	snippets: string[];
	enabledSnippets: Set<string>;
	events: Events;
	csscache?: Map<string, string>;
	getSnippetsFolder(): string;
	getSnippetPath(name: string): string;
	setCssEnabledStatus(name: string, enabled: boolean): void;
	readSnippets(reload?: boolean): Promise<void>;
	requestLoadSnippets(): void;
}

export function getCustomCss(app: App): CustomCss {
	return (app as unknown as { customCss: CustomCss }).customCss;
}

interface DefaultAppOpener {
	openWithDefaultApp?: (path: string) => void;
}

export function canOpenWithDefaultApp(app: App): boolean {
	return typeof (app as unknown as DefaultAppOpener).openWithDefaultApp === 'function';
}

export function openWithDefaultApp(app: App, path: string): void {
	(app as unknown as { openWithDefaultApp(path: string): void }).openWithDefaultApp(path);
}
