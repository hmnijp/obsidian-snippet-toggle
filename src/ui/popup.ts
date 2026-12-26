import { Notice, Setting, setIcon } from 'obsidian';
import type SnippetTogglePlugin from '../main';
import { canOpenWithDefaultApp } from '../types';
import {
	getSnippetNames,
	isSnippetEnabled,
	openSnippetsFolder,
	reloadSnippets,
	setSnippetEnabled,
} from '../snippets';

export class SnippetTogglePopup {
	plugin: SnippetTogglePlugin;
	containerEl!: HTMLElement;
	private closeHandler!: (e: MouseEvent) => void;
	private keydownHandler!: (e: KeyboardEvent) => void;
	private snapshot = '';
	private showAll = false;
	private refocusShowAll = false;

	constructor(plugin: SnippetTogglePlugin) {
		this.plugin = plugin;
	}

	private getShownNames(): string[] {
		const names = getSnippetNames(this.plugin.app);
		if (this.showAll) {
			return names;
		}
		return names.filter((name) => this.plugin.settings.managedSnippets[name]);
	}

	private computeSnapshot(): string {
		const names = this.getShownNames();
		return JSON.stringify([
			this.plugin.settings.showSettingsRow,
			this.showAll,
			names.map((name) => [name, isSnippetEnabled(this.plugin.app, name)]),
		]);
	}

	open() {
		this.containerEl = document.body.createDiv({ cls: 'snippet-toggle-popup' });
		this.containerEl.style.setProperty('--snippet-toggle-popup-scale', String(this.plugin.settings.popupScale ?? 1));

		this.render();

		this.containerEl.addEventListener('keydown', (e) => {
			if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
			e.preventDefault();
			this.containerEl.addClass('keyboard-nav');
			const toggles = this.containerEl.querySelectorAll('.checkbox-container');
			if (toggles.length === 0) return;
			const idx = Array.from(toggles).indexOf(document.activeElement as HTMLElement);
			const next = e.key === 'ArrowDown'
				? (idx + 1) % toggles.length
				: (idx - 1 + toggles.length) % toggles.length;
			(toggles[next] as HTMLElement)?.focus();
		});

		this.closeHandler = (e: MouseEvent) => {
			if (this.containerEl && !this.containerEl.contains(e.target as Node)) {
				this.close();
			}
		};

		this.keydownHandler = (e: KeyboardEvent) => {
			if (e.key === 'Escape') {
				this.close();
			}
		};

		window.setTimeout(() => {
			document.addEventListener('click', this.closeHandler);
		}, 0);
		document.addEventListener('keydown', this.keydownHandler);
	}

	refresh() {
		if (!this.containerEl) return;
		if (this.computeSnapshot() === this.snapshot) return;
		const focusedName = this.getFocusedSnippetName();
		this.render(focusedName);
	}

	private getFocusedSnippetName(): string | null {
		const active = document.activeElement as HTMLElement | null;
		const row = active?.closest('.setting-item');
		return row?.getAttribute('data-snippet-name') ?? null;
	}

	private render(focusSnippetName: string | null = null) {
		this.containerEl.empty();
		this.snapshot = this.computeSnapshot();

		const names = this.getShownNames();

		if (names.length === 0) {
			this.containerEl.createEl('p', {
				text: this.showAll ? 'No snippets found.' : 'No snippets selected. Configure in settings.',
				cls: 'snippet-toggle-popup-empty',
			});
		}

		for (const name of names) {
			const isEnabled = isSnippetEnabled(this.plugin.app, name);

			const setting = new Setting(this.containerEl).setName(name);
			setting.settingEl.setAttribute('data-snippet-name', name);

			const openIcon = setting.controlEl.createSpan({ cls: 'snippet-toggle-icon-button' });
			setIcon(openIcon, 'pencil');
			openIcon.setAttribute('aria-label', 'Edit snippet');
			openIcon.addEventListener('click', (e) => {
				e.stopPropagation();
				this.close();
				this.plugin.editSnippet(name);
			});

			setting.addToggle((toggle) =>
				toggle
					.setValue(isEnabled)
					.onChange(async (value) => {
						setSnippetEnabled(this.plugin.app, name, value);
						setting.settingEl.removeClass('snippet-toggle-enabled');
						setting.settingEl.removeClass('snippet-toggle-disabled');
						setting.settingEl.addClass(value ? 'snippet-toggle-enabled' : 'snippet-toggle-disabled');
						this.snapshot = this.computeSnapshot();
					}),
			);

			if (isEnabled) {
				setting.settingEl.addClass('snippet-toggle-enabled');
			} else {
				setting.settingEl.addClass('snippet-toggle-disabled');
			}
		}

		if (this.plugin.settings.showSettingsRow) {
			this.renderFooter();
		}

		window.setTimeout(() => {
			if (this.refocusShowAll) {
				this.refocusShowAll = false;
				const showAllButton = this.containerEl.querySelector<HTMLElement>('[data-action="show-all"]');
				showAllButton?.focus();
				return;
			}
			if (focusSnippetName) {
				const row = this.containerEl.querySelector(`.setting-item[data-snippet-name="${CSS.escape(focusSnippetName)}"]`);
				const target = row?.querySelector('.checkbox-container') as HTMLElement | null;
				if (target) {
					target.focus();
					return;
				}
			}
			const firstToggle = this.containerEl.querySelector('.checkbox-container');
			(firstToggle as HTMLElement | null)?.focus();
		}, 0);
	}

	private renderFooter() {
		const footer = this.containerEl.createDiv({ cls: 'snippet-toggle-popup-footer' });

		const left = footer.createDiv({ cls: 'snippet-toggle-popup-footer-left' });
		const settingsButton = this.createIconButton(left, 'settings', 'Open Snippet Toggle settings');
		settingsButton.addEventListener('click', (e) => {
			e.stopPropagation();
			const setting = (this.plugin.app as unknown as { setting: { open(): void; openTabById(id: string): void } }).setting;
			setting.open();
			setting.openTabById(this.plugin.manifest.id);
			this.close();
		});
		left.createSpan({ text: 'Snippet Toggle', cls: 'snippet-toggle-popup-footer-name' });

		const actions = footer.createDiv({ cls: 'snippet-toggle-popup-footer-actions' });

		const createButton = this.createIconButton(actions, 'plus', 'Create snippet');
		createButton.addEventListener('click', (e) => {
			e.stopPropagation();
			this.close();
			this.plugin.openCreateSnippetModal();
		});

		if (canOpenWithDefaultApp(this.plugin.app)) {
			const folderButton = this.createIconButton(actions, 'folder-open', 'Open snippets folder');
			folderButton.addEventListener('click', (e) => {
				e.stopPropagation();
				void openSnippetsFolder(this.plugin.app).catch((err: unknown) => {
					new Notice(`Failed to open snippets folder: ${err instanceof Error ? err.message : String(err)}`);
				});
				this.close();
			});
		}

		const reloadButton = this.createIconButton(actions, 'refresh-cw', 'Reload snippets');
		reloadButton.addEventListener('click', (e) => {
			e.stopPropagation();
			void reloadSnippets(this.plugin.app)
				.then(() => {
					new Notice('Snippets reloaded');
					this.refresh();
				})
				.catch((err: unknown) => {
					new Notice(`Failed to reload snippets: ${err instanceof Error ? err.message : String(err)}`);
				});
		});

		const showAllButton = this.createIconButton(
			actions,
			'list',
			this.showAll ? 'Show selected snippets only' : 'Show all snippets',
		);
		showAllButton.setAttribute('data-action', 'show-all');
		if (this.showAll) {
			showAllButton.addClass('is-active');
		}
		showAllButton.addEventListener('click', (e) => {
			e.stopPropagation();
			this.showAll = !this.showAll;
			this.refocusShowAll = true;
			this.refresh();
		});
	}

	private createIconButton(parent: HTMLElement, icon: string, label: string): HTMLElement {
		const button = parent.createEl('button', {
			cls: 'snippet-toggle-icon-button',
			attr: { 'aria-label': label, type: 'button' },
		});
		setIcon(button, icon);
		return button;
	}

	close() {
		document.removeEventListener('click', this.closeHandler);
		document.removeEventListener('keydown', this.keydownHandler);
		this.containerEl?.remove();
		this.plugin.popup = null;
	}
}
