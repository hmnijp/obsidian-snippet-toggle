import { App, PluginSettingTab, Setting, setIcon, type SettingDefinitionItem, type SettingGroupItem } from 'obsidian';
import type SnippetTogglePlugin from './main';
import { getSnippetNames, isSnippetEnabled } from './snippets';
import { canOpenWithDefaultApp } from './types';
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
	defaultSnippetName: 'snippet',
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

	getSettingDefinitions(): SettingDefinitionItem[] {
		const names = getSnippetNames(this.app);

		const snippetItems: SettingGroupItem[] = names.map((name) => ({
			id: `snippet-${name}`,
			name,
			render: (setting: Setting) => {
				this.renderSnippetRow(setting, name);
			},
		}));

		const popupItems: SettingGroupItem[] = [
			{
				name: 'Show settings row',
				desc: 'Show the bottom row of the popup with the settings, create, folder and reload buttons.',
				control: { type: 'toggle', key: 'showSettingsRow' },
			},
			{
				name: 'Popup scale',
				desc: 'Scale of the snippet toggle popup.',
				control: { type: 'slider', key: 'popupScale', min: 0.75, max: 1.5, step: 0.05 },
			},
		];
		if (canOpenWithDefaultApp(this.app)) {
			popupItems.push({
				name: 'Edit snippet button',
				desc: 'How the pencil button opens a snippet.',
				control: {
					type: 'dropdown',
					key: 'editSnippetAction',
					options: {
						external: 'System default app',
						modal: 'Built-in editor',
					},
				},
			});
		}

		const snippetListItems: SettingGroupItem[] = [
			{
				id: 'snippets-description',
				name: 'Select snippets that will appear in the quick toggle popup. Only checked snippets are shown in the status bar overlay.',
				searchable: false,
				render: (setting: Setting) => {
					setting.settingEl.empty();
					setting.settingEl.addClass('snippet-toggle-settings-desc');
					setting.settingEl.createEl('p', {
						text: 'Select snippets that will appear in the quick toggle popup. Only checked snippets are shown in the status bar overlay.',
					});
				},
			},
			...(snippetItems.length > 0
				? snippetItems
				: [{
					id: 'no-snippets',
					name: 'No snippets found.',
					desc: 'Create a snippet from the popup or add a CSS file to the snippets folder.',
					searchable: false,
				} satisfies SettingGroupItem]),
		];

		return [
			{
				type: 'group',
				id: 'popup',
				heading: 'Popup',
				cls: 'snippet-toggle-settings-block',
				items: popupItems,
			},
			{
				type: 'group',
				id: 'snippets',
				heading: 'Snippets',
				items: snippetListItems,
			},
			{
				type: 'group',
				id: 'new-snippet',
				heading: 'New snippet',
				cls: 'snippet-toggle-settings-block',
				items: [
					{
						name: 'Default name',
						desc: 'Name prefilled when creating a new snippet. If a snippet with this name exists, a number is added.',
						control: { type: 'text', key: 'defaultSnippetName', placeholder: 'Snippet' },
					},
					{
						id: 'snippet-template',
						name: 'Snippet template',
						desc: 'CSS template inserted into a new snippet.',
						render: (setting: Setting) => this.renderTemplateEditor(setting),
					},
				],
			},
		];
	}

	getControlValue(key: string): unknown {
		return (this.plugin.settings as unknown as Record<string, unknown>)[key];
	}

	async setControlValue(key: string, value: unknown): Promise<void> {
		(this.plugin.settings as unknown as Record<string, unknown>)[key] = value;
		await this.plugin.saveSettings();
	}

	private renderSnippetRow(setting: Setting, name: string): void {
		const isEnabled = isSnippetEnabled(this.app, name);

		setting.settingEl.addClass(isEnabled ? 'snippet-toggle-enabled' : 'snippet-toggle-disabled');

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

	private renderTemplateEditor(setting: Setting): () => void {
		this.cleanup();
		setting.settingEl.addClass('snippet-toggle-template-row');

		this.templateEditor = new CodeEditor(setting.settingEl, {
			value: this.plugin.settings.snippetTemplate,
			autoHeight: true,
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

		return () => {
			this.cleanup();
		};
	}
}
