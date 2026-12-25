import { ButtonComponent, Modal, Notice, Setting } from 'obsidian';
import type { App } from 'obsidian';
import type SnippetTogglePlugin from '../main';
import { getCustomCss } from '../types';
import {
	createSnippetFile,
	getUniqueSnippetName,
	normalizeSnippetName,
	openSnippet,
	reloadSnippets,
	saveSnippetFile,
	setSnippetEnabled,
	validateSnippetName,
} from '../snippets';
import { CodeEditor } from './code-editor';

export type SnippetEditorModalMode = { type: 'create' } | { type: 'edit'; name: string };

export class SnippetEditorModal extends Modal {
	private plugin: SnippetTogglePlugin;
	private mode: SnippetEditorModalMode;
	private name = '';
	private editor: CodeEditor | null = null;
	private initialContent = '';

	constructor(app: App, plugin: SnippetTogglePlugin, mode: SnippetEditorModalMode) {
		super(app);
		this.plugin = plugin;
		this.mode = mode;
		if (mode.type === 'edit') {
			this.name = mode.name;
		}
	}

	async onOpen() {
		if (this.mode.type === 'edit') {
			try {
				this.initialContent = await this.app.vault.adapter.read(getCustomCss(this.app).getSnippetPath(this.mode.name));
			} catch (err: unknown) {
				new Notice(`Failed to read snippet: ${err instanceof Error ? err.message : String(err)}`);
				this.close();
				return;
			}
		} else {
			this.name = getUniqueSnippetName(this.app, this.plugin.settings.defaultSnippetName);
		}
		this.build();
	}

	private build() {
		const { contentEl } = this;
		contentEl.empty();
		const mode = this.mode;
		const isEdit = mode.type === 'edit';
		this.setTitle(isEdit ? `Edit ${mode.name}` : 'Create snippet');

		if (isEdit) {
			this.editor = new CodeEditor(contentEl, {
				value: this.initialContent,
				ariaLabel: 'CSS snippet code',
				onSubmit: () => {
					void this.submit(false);
				},
			});
			window.setTimeout(() => this.editor?.focus(), 0);
		} else {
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
				});

			this.editor = new CodeEditor(contentEl, {
				value: this.plugin.settings.snippetTemplate,
				ariaLabel: 'CSS snippet code',
				onSubmit: () => {
					void this.submit(false);
				},
			});
			window.setTimeout(() => {
				const input = contentEl.querySelector<HTMLInputElement>('input[type="text"]');
				input?.focus();
			}, 0);
		}

		const buttons = contentEl.createDiv({ cls: 'modal-button-container' });
		new ButtonComponent(buttons)
			.setButtonText('Open in default editor')
			.onClick(() => {
				void this.submit(true);
			});
		new ButtonComponent(buttons)
			.setButtonText(isEdit ? 'Save' : 'Create snippet')
			.setCta()
			.onClick(() => {
				void this.submit(false);
			});
	}

	private async submit(openInExternalEditor: boolean): Promise<void> {
		const content = this.editor?.getValue() ?? '';

		if (this.mode.type === 'edit') {
			const name = this.mode.name;
			try {
				await saveSnippetFile(this.app, name, content);
			} catch (err: unknown) {
				new Notice(`Failed to save snippet: ${err instanceof Error ? err.message : String(err)}`);
				return;
			}
			this.close();
			if (openInExternalEditor) {
				openSnippet(this.app, name);
			}
			return;
		}

		const name = normalizeSnippetName(this.name);
		const error = validateSnippetName(name);
		if (error) {
			new Notice(error);
			return;
		}

		try {
			const created = await createSnippetFile(this.app, name, content);
			if (!created) {
				if (!openInExternalEditor) {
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
			if (openInExternalEditor) {
				openSnippet(this.app, name);
			}
		} catch (err: unknown) {
			new Notice(`Failed to create snippet: ${err instanceof Error ? err.message : String(err)}`);
		}
	}

	onClose() {
		this.editor?.destroy();
		this.editor = null;
		this.contentEl.empty();
	}
}
