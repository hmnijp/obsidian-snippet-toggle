import { Plugin, setIcon } from 'obsidian';
import { DEFAULT_SETTINGS, SnippetToggleSettingTab, type SnippetToggleSettings } from './settings';
import { getCustomCss } from './types';
import { SnippetTogglePopup } from './ui/popup';
import { CreateSnippetModal } from './ui/create-snippet-modal';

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
	}

	private onSnippetsChanged() {
		this.popup?.refresh();
		if (this.settingsTab.containerEl.offsetParent !== null) {
			this.settingsTab.display();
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
		new CreateSnippetModal(this.app, this).open();
	}

	async loadSettings() {
		const data = (await this.loadData()) as Partial<SnippetToggleSettings> | undefined;
		this.settings = Object.assign({}, DEFAULT_SETTINGS, data);
		if (!this.settings.managedSnippets || typeof this.settings.managedSnippets !== 'object') {
			this.settings.managedSnippets = {};
		}
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}
}
