import { App, PluginSettingTab, Setting, setIcon } from 'obsidian';
import type SnippetTogglePlugin from './main';
import { getSnippetNames, isSnippetEnabled, openSnippet } from './snippets';

export interface SnippetToggleSettings {
	managedSnippets: Record<string, boolean>;
	showSettingsRow: boolean;
	popupScale: number;
	snippetTemplate: string;
}

export const DEFAULT_SETTINGS: SnippetToggleSettings = {
	managedSnippets: {},
	showSettingsRow: true,
	popupScale: 1,
	snippetTemplate: '',
};

export class SnippetToggleSettingTab extends PluginSettingTab {
	plugin: SnippetTogglePlugin;

	constructor(app: App, plugin: SnippetTogglePlugin) {
		super(app, plugin);
		this.plugin = plugin;
		this.icon = 'palette';
	}

	display(): void {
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

		const templateBlock = containerEl.createDiv({ cls: 'snippet-toggle-settings-block' });
		templateBlock.createDiv({ text: 'Snippet template', cls: 'snippet-toggle-settings-block-title' });

		new Setting(templateBlock)
			.setClass('snippet-toggle-template-setting')
			.setName('Default CSS')
			.setDesc('CSS inserted into the code field when creating a new snippet.')
			.addTextArea((area) => {
				area
					.setPlaceholder('/* CSS */')
					.setValue(this.plugin.settings.snippetTemplate)
					.onChange(async (value) => {
						this.plugin.settings.snippetTemplate = value;
						await this.plugin.saveSettings();
					});
				area.inputEl.rows = 8;
			});

		const names = getSnippetNames(this.app);
		if (names.length === 0) {
			containerEl.createEl('p', {
				text: 'No snippets found. Create a snippet from the popup or add a CSS file to the snippets folder.',
				cls: 'snippet-toggle-settings-desc',
			});
			return;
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
			openIcon.setAttribute('aria-label', 'Open snippet');
			openIcon.addEventListener('click', () => {
				openSnippet(this.app, name);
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
	}
}
