import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { css } from '@codemirror/lang-css';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { EditorState } from '@codemirror/state';
import { drawSelection, EditorView, keymap, lineNumbers } from '@codemirror/view';
import { tags as t } from '@lezer/highlight';

const obsidianHighlightStyle = HighlightStyle.define([
	{ tag: [t.comment, t.lineComment, t.blockComment, t.docComment], class: 'cm-comment' },
	{ tag: [t.keyword, t.controlKeyword, t.definitionKeyword, t.moduleKeyword, t.operatorKeyword, t.modifier], class: 'cm-keyword' },
	{ tag: [t.tagName, t.labelName], class: 'cm-tag' },
	{ tag: [t.className], class: 'cm-qualifier' },
	{ tag: [t.propertyName], class: 'cm-property' },
	{ tag: [t.attributeName], class: 'cm-attribute' },
	{ tag: [t.typeName, t.namespace], class: 'cm-type' },
	{ tag: [t.variableName], class: 'cm-variable' },
	{ tag: [t.function(t.variableName), t.function(t.propertyName), t.macroName], class: 'cm-def' },
	{ tag: [t.string, t.character, t.regexp, t.attributeValue], class: 'cm-string' },
	{ tag: [t.number, t.integer, t.float, t.unit, t.color, t.atom, t.bool, t.null, t.constant(t.name)], class: 'cm-number' },
	{ tag: [t.operator, t.arithmeticOperator, t.compareOperator, t.logicOperator, t.definitionOperator, t.derefOperator], class: 'cm-operator' },
	{ tag: [t.punctuation, t.separator], class: 'cm-punctuation' },
	{ tag: [t.bracket, t.paren, t.squareBracket, t.brace, t.angleBracket], class: 'cm-bracket' },
	{ tag: [t.meta, t.documentMeta, t.annotation, t.processingInstruction], class: 'cm-meta' },
	{ tag: [t.url, t.link], class: 'cm-url' },
]);

export interface CodeEditorOptions {
	value: string;
	compact?: boolean;
	autoHeight?: boolean;
	lineNumbers?: boolean;
	ariaLabel?: string;
	onChange?: (value: string) => void;
	onSubmit?: () => void;
}

export class CodeEditor {
	private readonly view: EditorView;

	constructor(containerEl: HTMLElement, options: CodeEditorOptions) {
		const wrapper = containerEl.createDiv({ cls: 'snippet-toggle-code-editor' });
		if (options.compact) {
			wrapper.addClass('is-compact');
		}
		if (options.autoHeight) {
			wrapper.addClass('is-auto');
		}

		const submitBindings = options.onSubmit
			? [{
				key: 'Mod-s',
				preventDefault: true,
				run: () => {
					options.onSubmit?.();
					return true;
				},
			}]
			: [];

		this.view = new EditorView({
			parent: wrapper,
			state: EditorState.create({
				doc: options.value,
				extensions: [
					history(),
					drawSelection(),
					EditorView.lineWrapping,
					options.lineNumbers ? lineNumbers() : [],
					css(),
					syntaxHighlighting(obsidianHighlightStyle),
					keymap.of([...submitBindings, ...defaultKeymap, ...historyKeymap, indentWithTab]),
					EditorView.contentAttributes.of({ 'aria-label': options.ariaLabel ?? 'CSS' }),
					EditorView.updateListener.of((update) => {
						if (update.docChanged) {
							options.onChange?.(update.state.doc.toString());
						}
					}),
				],
			}),
		});
	}

	getValue(): string {
		return this.view.state.doc.toString();
	}

	setValue(value: string): void {
		if (value === this.getValue()) {
			return;
		}
		this.view.dispatch({
			changes: { from: 0, to: this.view.state.doc.length, insert: value },
		});
	}

	focus(): void {
		this.view.focus();
	}

	destroy(): void {
		this.view.destroy();
	}
}
