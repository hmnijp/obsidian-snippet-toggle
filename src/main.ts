import { Plugin, setIcon } from 'obsidian';
import { DEFAULT_SETTINGS, SnippetToggleSettingTab, type SnippetToggleSettings } from './settings';
import { canOpenWithDefaultApp, getCustomCss } from './types';
import { openSnippet } from './snippets';
import { SnippetTogglePopup } from './ui/popup';
import { SnippetEditorModal } from './ui/snippet-editor-modal';

export default class SnippetTogglePlugin extends Plugin {
	settings!: SnippetToggleSettings;
	popup: SnippetTogglePopup | null = null;
	private settingsTab!: SnippetToggleSettingTab;

	async onload() {
		await this.loadSettings();

		this.settingsTab = new SnippetToggleSettingTab(this.app, this);
		this.addSettingTab(this.settingsTab);

		this.addCommand({
			id: 'open-overlay',
			name: 'Open overlay',
			callback: () => this.togglePopup(),
		});

		this.addCommand({
			id: 'create-snippet',
			name: 'Create snippet',
			callback: () => this.openCreateSnippetModal(),
		});

		this.addRibbonIcon('palette', 'Snippet toggle: Open overlay', () => this.togglePopup());

		const item = this.addStatusBarItem();
		setIcon(item, 'palette');
		item.setAttribute('aria-label', 'Toggle snippets');
		item.addEventListener('click', () => this.togglePopup());

		const customCss = getCustomCss(this.app);
		if (customCss?.events) {
			this.registerEvent(customCss.events.on('change', () => this.onSnippetsChanged()));
		}
	}

	onunload() {
		this.popup?.close();
		this.settingsTab?.cleanup();
	}

	private onSnippetsChanged() {
		this.popup?.refresh();
		if (this.settingsTab.containerEl.offsetParent !== null) {
			this.settingsTab.update();
		}
	}

	togglePopup() {
		if (this.popup) {
			this.popup.close();
		} else {
			this.popup = new SnippetTogglePopup(this);
			this.popup.open();
		}
	}

	openCreateSnippetModal() {
		new SnippetEditorModal(this.app, this, { type: 'create' }).open();
	}

	editSnippet(name: string) {
		if (this.settings.editSnippetAction === 'modal' || !canOpenWithDefaultApp(this.app)) {
			new SnippetEditorModal(this.app, this, { type: 'edit', name }).open();
		} else {
			openSnippet(this.app, name);
		}
	}

	async loadSettings() {
		const data = (await this.loadData()) as Partial<SnippetToggleSettings> | undefined;
		this.settings = Object.assign({}, DEFAULT_SETTINGS, data);
		if (!this.settings.managedSnippets || typeof this.settings.managedSnippets !== 'object') {
			this.settings.managedSnippets = {};
		}
		if (this.settings.editSnippetAction !== 'external' && this.settings.editSnippetAction !== 'modal') {
			this.settings.editSnippetAction = DEFAULT_SETTINGS.editSnippetAction;
		}
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}
}
