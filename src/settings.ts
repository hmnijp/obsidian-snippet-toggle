import { App, PluginSettingTab, Setting, setIcon } from 'obsidian';
import type SnippetTogglePlugin from './main';
import { getSnippetNames, isSnippetEnabled } from './snippets';
import { CodeEditor } from './ui/code-editor';

export type SnippetEditAction = 'external' | 'modal';

export interface SnippetToggleSettings {
	managedSnippets: Record<string, boolean>;
	showSettingsRow: boolean;
	popupScale: number;
	snippetTemplate: string;
	defaultSnippetName: string;
	editSnippetAction: SnippetEditAction;
}

export const DEFAULT_SETTINGS: SnippetToggleSettings = {
	managedSnippets: {},
	showSettingsRow: true,
	popupScale: 1,
	snippetTemplate: '',
	defaultSnippetName: '',
	editSnippetAction: 'external',
};

export class SnippetToggleSettingTab extends PluginSettingTab {
	plugin: SnippetTogglePlugin;
	private templateEditor: CodeEditor | null = null;
	private templateSaveTimer: number | null = null;

	constructor(app: App, plugin: SnippetTogglePlugin) {
		super(app, plugin);
		this.plugin = plugin;
		this.icon = 'palette';
	}

	cleanup(): void {
		if (this.templateSaveTimer !== null) {
			window.clearTimeout(this.templateSaveTimer);
			this.templateSaveTimer = null;
		}
		this.templateEditor?.destroy();
		this.templateEditor = null;
	}

	hide(): void {
		this.cleanup();
	}

	display(): void {
		this.cleanup();
		const { containerEl } = this;
		containerEl.empty();

		containerEl.createEl('p', {
			text: 'Select snippets that will appear in the quick toggle popup. Only checked snippets are shown in the status bar overlay.',
			cls: 'snippet-toggle-settings-desc',
		});

		const ownSettings = containerEl.createDiv({ cls: 'snippet-toggle-settings-block' });
		ownSettings.createDiv({ text: 'Plugin settings', cls: 'snippet-toggle-settings-block-title' });

		new Setting(ownSettings)
			.setName('Show settings row')
			.setDesc('Show the bottom row of the popup with the settings, create, folder and reload buttons.')
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.showSettingsRow)
					.onChange(async (value) => {
						this.plugin.settings.showSettingsRow = value;
						await this.plugin.saveSettings();
					}),
			);

		new Setting(ownSettings)
			.setName('Popup scale')
			.setDesc('Scale of the snippet toggle popup.')
			.addSlider((slider) =>
				slider
					.setLimits(0.75, 1.5, 0.05)
					.setValue(this.plugin.settings.popupScale)
					.onChange(async (value) => {
						this.plugin.settings.popupScale = value;
						await this.plugin.saveSettings();
					}),
			);

		new Setting(ownSettings)
			.setName('Edit snippet button')
			.setDesc('How the pencil button opens a snippet.')
			.addDropdown((dropdown) =>
				dropdown
					.addOption('external', 'System default app')
					.addOption('modal', 'Built-in editor')
					.setValue(this.plugin.settings.editSnippetAction)
					.onChange(async (value) => {
						this.plugin.settings.editSnippetAction = value === 'modal' ? 'modal' : 'external';
						await this.plugin.saveSettings();
					}),
			);

		const names = getSnippetNames(this.app);
		if (names.length === 0) {
			containerEl.createEl('p', {
				text: 'No snippets found. Create a snippet from the popup or add a CSS file to the snippets folder.',
				cls: 'snippet-toggle-settings-desc',
			});
		}

		for (const name of names) {
			const isEnabled = isSnippetEnabled(this.app, name);

			const setting = new Setting(containerEl).setName(name);

			if (isEnabled) {
				setting.settingEl.addClass('snippet-toggle-enabled');
			} else {
				setting.settingEl.addClass('snippet-toggle-disabled');
			}

			const indicator = setting.settingEl.createSpan({ cls: 'snippet-toggle-indicator' });
			setting.settingEl.prepend(indicator);

			const openIcon = setting.controlEl.createSpan({ cls: 'snippet-toggle-icon-button' });
			setIcon(openIcon, 'pencil');
			openIcon.setAttribute('aria-label', 'Edit snippet');
			openIcon.addEventListener('click', () => {
				this.plugin.editSnippet(name);
			});

			setting.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.managedSnippets[name] ?? false)
					.onChange(async (value) => {
						this.plugin.settings.managedSnippets[name] = value;
						await this.plugin.saveSettings();
					}),
			);
		}

		const templateBlock = containerEl.createDiv({ cls: 'snippet-toggle-settings-block' });
		templateBlock.createDiv({ text: 'Snippet template', cls: 'snippet-toggle-settings-block-title' });

		new Setting(templateBlock)
			.setName('Default name')
			.setDesc('Name prefilled when creating a new snippet. If a snippet with this name exists, a number is added.')
			.addText((text) =>
				text
					.setPlaceholder('Snippet')
					.setValue(this.plugin.settings.defaultSnippetName)
					.onChange(async (value) => {
						this.plugin.settings.defaultSnippetName = value;
						await this.plugin.saveSettings();
					}),
			);

		this.templateEditor = new CodeEditor(templateBlock, {
			value: this.plugin.settings.snippetTemplate,
			autoHeight: true,
			lineNumbers: true,
			ariaLabel: 'Snippet template',
			onChange: (value) => {
				this.plugin.settings.snippetTemplate = value;
				if (this.templateSaveTimer !== null) {
					window.clearTimeout(this.templateSaveTimer);
				}
				this.templateSaveTimer = window.setTimeout(() => {
					this.templateSaveTimer = null;
					void this.plugin.saveSettings();
				}, 300);
			},
		});
	}
}
