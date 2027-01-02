// Third-party code used by the IDE, bundled so the page works without other CDNs.
export { default as JSZip } from 'jszip';
export { EditorState, Compartment } from '@codemirror/state';
export { EditorView, ViewPlugin, Decoration, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection, highlightSpecialChars } from '@codemirror/view';
export { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
export { syntaxTree, indentUnit, bracketMatching, indentOnInput, foldGutter, foldKeymap, syntaxHighlighting, defaultHighlightStyle } from '@codemirror/language';
export { startCompletion, snippetCompletion, autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap, completeAnyWord, completeFromList } from '@codemirror/autocomplete';
export { search, searchKeymap, highlightSelectionMatches } from '@codemirror/search';
export { setDiagnostics, lintGutter } from '@codemirror/lint';
export { java } from '@codemirror/lang-java';
export { oneDark } from '@codemirror/theme-one-dark';
