import { ButtonComponent, Modal, Notice, Setting } from 'obsidian';
import type { App } from 'obsidian';
import type SnippetTogglePlugin from '../main';
import { createSnippetFile, normalizeSnippetName, openSnippet, reloadSnippets, setSnippetEnabled, validateSnippetName } from '../snippets';

export class CreateSnippetModal extends Modal {
	private plugin: SnippetTogglePlugin;
	private name = '';
	private css = '';

	constructor(app: App, plugin: SnippetTogglePlugin) {
		super(app);
		this.plugin = plugin;
	}

	onOpen() {
		const { contentEl } = this;
		contentEl.empty();
		this.setTitle('Create snippet');
		this.css = this.plugin.settings.snippetTemplate;

		new Setting(contentEl)
			.setName('Name')
			.setDesc('File name without the .css extension.')
			.addText((text) => {
				text
					.setValue(this.name)
					.onChange((value) => {
						this.name = value;
					});
				text.inputEl.addEventListener('keydown', (e) => {
					if (e.key === 'Enter') {
						e.preventDefault();
						void this.submit(false);
					}
				});
				window.setTimeout(() => text.inputEl.focus(), 0);
			});

		new Setting(contentEl)
			.setName('CSS')
			.setDesc('Content of the snippet file.')
			.addTextArea((area) => {
				area
					.setPlaceholder('/* CSS */')
					.setValue(this.css)
					.onChange((value) => {
						this.css = value;
					});
				area.inputEl.rows = 14;
			});

		const buttons = contentEl.createDiv({ cls: 'modal-button-container' });
		new ButtonComponent(buttons)
			.setButtonText('Open in default editor')
			.onClick(() => {
				void this.submit(true);
			});
		new ButtonComponent(buttons)
			.setButtonText('Create snippet')
			.setCta()
			.onClick(() => {
				void this.submit(false);
			});
	}

	private async submit(openInEditor: boolean): Promise<void> {
		const name = normalizeSnippetName(this.name);
		const error = validateSnippetName(name);
		if (error) {
			new Notice(error);
			return;
		}

		try {
			const created = await createSnippetFile(this.app, name, this.css);
			if (!created) {
				if (!openInEditor) {
					new Notice(`"${name}.css" already exists.`);
					return;
				}
				new Notice(`"${name}.css" already exists. Opening the existing file.`);
				this.close();
				openSnippet(this.app, name);
				return;
			}

			await reloadSnippets(this.app);
			setSnippetEnabled(this.app, name, true);
			this.plugin.settings.managedSnippets[name] = true;
			await this.plugin.saveSettings();

			this.close();
			if (openInEditor) {
				openSnippet(this.app, name);
			}
		} catch (err: unknown) {
			new Notice(`Failed to create snippet: ${err instanceof Error ? err.message : String(err)}`);
		}
	}

	onClose() {
		this.contentEl.empty();
	}
}
