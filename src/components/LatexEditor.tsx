import React, { useEffect, useRef } from 'react';
import { EditorState, Compartment } from '@codemirror/state';
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLine,
  highlightActiveLineGutter,
  drawSelection,
} from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import {
  StreamLanguage,
  syntaxHighlighting,
  defaultHighlightStyle,
  bracketMatching,
  foldGutter,
  foldKeymap,
} from '@codemirror/language';
import { stex } from '@codemirror/legacy-modes/mode/stex';
import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap } from '@codemirror/autocomplete';
import { searchKeymap, highlightSelectionMatches } from '@codemirror/search';
import { setDiagnostics, lintGutter, Diagnostic as CmDiagnostic, Action as CmAction } from '@codemirror/lint';
import { oneDark } from '@codemirror/theme-one-dark';

import { Diagnostic, EditorSelection, SpellIssue } from '../types';
import { createLatexCompletionSource } from '../latexCompletions';

interface LatexEditorProps {
  filePath: string;
  value: string;
  theme: 'light' | 'dark';
  wordWrap: boolean;
  fontSize: number;
  spellCheckEnabled: boolean;
  bibKeys: string[];
  diagnostics: Diagnostic[];
  spellIssues: SpellIssue[];
  jumpTarget: { line: number; nonce: number } | null;
  onChange: (value: string) => void;
  onSaveAndCompile: () => void;
  onForwardSync: (line: number) => void;
  onCursorChange: (line: number, col: number) => void;
  onSelectionChange: (sel: EditorSelection | null) => void;
  onOpenCommandPalette: () => void;
  onIgnoreSpellWord: (word: string) => void;
}

const lightEditorTheme = EditorView.theme({
  '&': {
    backgroundColor: '#ffffff',
    color: '#18181b',
  },
  '.cm-gutters': {
    backgroundColor: '#fafaf9',
    color: '#a1a1aa',
    borderRight: '1px solid #e4e4e7',
  },
  '.cm-activeLineGutter': {
    backgroundColor: '#f4f4f5',
    color: '#3f3f46',
  },
  '.cm-activeLine': {
    backgroundColor: 'rgba(244, 244, 245, 0.55)',
  },
  '.cm-cursor': {
    borderLeftColor: '#059669',
    borderLeftWidth: '2px',
  },
  '.cm-lintRange-info': {
    backgroundImage: 'none',
    textDecoration: 'underline wavy #6366f1',
    textUnderlineOffset: '2px',
  },
});

const darkSpellExtras = EditorView.theme({
  '&': {
    backgroundColor: '#0f131a',
  },
  '.cm-gutters': {
    backgroundColor: '#0c0f15',
    borderRight: '1px solid #1e2532',
  },
  '.cm-lintRange-info': {
    backgroundImage: 'none',
    textDecoration: 'underline wavy #818cf8',
    textUnderlineOffset: '2px',
  },
});

export const LatexEditor: React.FC<LatexEditorProps> = React.memo(
  ({
    filePath,
    value,
    theme,
    wordWrap,
    fontSize,
    spellCheckEnabled,
    bibKeys,
    diagnostics,
    spellIssues,
    jumpTarget,
    onChange,
    onSaveAndCompile,
    onForwardSync,
    onCursorChange,
    onSelectionChange,
    onOpenCommandPalette,
    onIgnoreSpellWord,
  }) => {
    const hostRef = useRef<HTMLDivElement | null>(null);
    const viewRef = useRef<EditorView | null>(null);

    const themeComp = useRef(new Compartment());
    const wrapComp = useRef(new Compartment());
    const fontComp = useRef(new Compartment());
    const spellComp = useRef(new Compartment());

    const bibKeysRef = useRef(bibKeys);
    bibKeysRef.current = bibKeys;

    const callbacksRef = useRef({
      onChange,
      onSaveAndCompile,
      onForwardSync,
      onCursorChange,
      onSelectionChange,
      onOpenCommandPalette,
      onIgnoreSpellWord,
    });
    callbacksRef.current = {
      onChange,
      onSaveAndCompile,
      onForwardSync,
      onCursorChange,
      onSelectionChange,
      onOpenCommandPalette,
      onIgnoreSpellWord,
    };

    const ignoreNextChange = useRef(false);

    useEffect(() => {
      if (!hostRef.current) return;

      const customKeymap = keymap.of([
        {
          key: 'Mod-s',
          preventDefault: true,
          run: () => {
            callbacksRef.current.onSaveAndCompile();
            return true;
          },
        },
        {
          key: 'Mod-Enter',
          preventDefault: true,
          run: () => {
            callbacksRef.current.onSaveAndCompile();
            return true;
          },
        },
        {
          key: 'Mod-Shift-j',
          preventDefault: true,
          run: (view) => {
            const line = view.state.doc.lineAt(view.state.selection.main.head).number;
            callbacksRef.current.onForwardSync(line);
            return true;
          },
        },
        {
          key: 'Mod-k',
          preventDefault: true,
          run: () => {
            callbacksRef.current.onOpenCommandPalette();
            return true;
          },
        },
      ]);

      const state = EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(),
          highlightActiveLineGutter(),
          highlightActiveLine(),
          history(),
          foldGutter(),
          drawSelection(),
          bracketMatching(),
          closeBrackets(),
          highlightSelectionMatches(),
          lintGutter(),
          StreamLanguage.define(stex),
          syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
          autocompletion({
            override: [createLatexCompletionSource(() => bibKeysRef.current)],
            activateOnTyping: true,
            maxRenderedOptions: 18,
          }),
          customKeymap,
          keymap.of([
            ...closeBracketsKeymap,
            ...defaultKeymap,
            ...searchKeymap,
            ...historyKeymap,
            ...foldKeymap,
            ...completionKeymap,
            indentWithTab,
          ]),
          themeComp.current.of(theme === 'dark' ? [oneDark, darkSpellExtras] : lightEditorTheme),
          wrapComp.current.of(wordWrap ? EditorView.lineWrapping : []),
          spellComp.current.of(
            EditorView.contentAttributes.of({
              spellcheck: spellCheckEnabled ? 'true' : 'false',
              autocorrect: spellCheckEnabled ? 'on' : 'off',
            })
          ),
          fontComp.current.of(
            EditorView.theme({
              '&': { fontSize: `${fontSize}px`, height: '100%' },
              '.cm-scroller': {
                fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
                lineHeight: '1.65',
                overflow: 'auto',
              },
              '.cm-content': { padding: '14px 0' },
            })
          ),
          EditorView.updateListener.of((update) => {
            if (update.docChanged && !ignoreNextChange.current) {
              callbacksRef.current.onChange(update.state.doc.toString());
            }
            if (update.selectionSet || update.docChanged) {
              const sel = update.state.selection.main;
              const lineInfo = update.state.doc.lineAt(sel.head);
              callbacksRef.current.onCursorChange(lineInfo.number, sel.head - lineInfo.from + 1);

              if (!sel.empty && sel.to - sel.from >= 4) {
                const text = update.state.sliceDoc(sel.from, sel.to);
                const fromLine = update.state.doc.lineAt(sel.from).number;
                const toLine = update.state.doc.lineAt(sel.to).number;
                const coords = update.view.coordsAtPos(sel.from);
                const hostRect = hostRef.current?.getBoundingClientRect();
                const rect =
                  coords && hostRect
                    ? {
                        top: Math.max(8, coords.top - hostRect.top - 42),
                        left: Math.min(Math.max(12, coords.left - hostRect.left), Math.max(12, hostRect.width - 330)),
                      }
                    : undefined;
                callbacksRef.current.onSelectionChange({
                  text,
                  from: sel.from,
                  to: sel.to,
                  fromLine,
                  toLine,
                  rect,
                });
              } else {
                callbacksRef.current.onSelectionChange(null);
              }
            }
          }),
        ],
      });

      const view = new EditorView({ state, parent: hostRef.current });
      viewRef.current = view;

      return () => {
        view.destroy();
        viewRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [filePath]);

    // Sync external value updates
    useEffect(() => {
      const view = viewRef.current;
      if (!view) return;
      const current = view.state.doc.toString();
      if (current !== value) {
        ignoreNextChange.current = true;
        view.dispatch({ changes: { from: 0, to: current.length, insert: value } });
        ignoreNextChange.current = false;
      }
    }, [value]);

    // Dynamic theme
    useEffect(() => {
      viewRef.current?.dispatch({
        effects: themeComp.current.reconfigure(theme === 'dark' ? [oneDark, darkSpellExtras] : lightEditorTheme),
      });
    }, [theme]);

    // Dynamic word wrap
    useEffect(() => {
      viewRef.current?.dispatch({
        effects: wrapComp.current.reconfigure(wordWrap ? EditorView.lineWrapping : []),
      });
    }, [wordWrap]);

    // Dynamic native spellcheck attribute
    useEffect(() => {
      viewRef.current?.dispatch({
        effects: spellComp.current.reconfigure(
          EditorView.contentAttributes.of({
            spellcheck: spellCheckEnabled ? 'true' : 'false',
            autocorrect: spellCheckEnabled ? 'on' : 'off',
          })
        ),
      });
    }, [spellCheckEnabled]);

    // Dynamic font size
    useEffect(() => {
      viewRef.current?.dispatch({
        effects: fontComp.current.reconfigure(
          EditorView.theme({
            '&': { fontSize: `${fontSize}px`, height: '100%' },
            '.cm-scroller': {
              fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
              lineHeight: '1.65',
              overflow: 'auto',
            },
            '.cm-content': { padding: '14px 0' },
          })
        ),
      });
    }, [fontSize]);

    // Merge compiler diagnostics + LaTeX-aware spellcheck diagnostics with interactive quick-fix buttons
    useEffect(() => {
      const view = viewRef.current;
      if (!view) return;
      const doc = view.state.doc;
      const docLen = doc.length;
      const baseName = filePath.split('/').pop() || filePath;

      const cmDiags: CmDiagnostic[] = [];

      for (const d of diagnostics) {
        if (!d.line) continue;
        if (d.file !== filePath && d.file !== baseName) continue;
        if (d.category === 'typesetting') continue;
        const clampedLine = Math.max(1, Math.min(d.line, doc.lines));
        const lineObj = doc.line(clampedLine);
        cmDiags.push({
          from: lineObj.from,
          to: Math.max(lineObj.from, lineObj.to),
          severity: d.severity,
          message: d.context ? `${d.message} (${d.context})` : d.message,
        });
      }

      if (spellCheckEnabled) {
        for (const s of spellIssues) {
          if (s.from < 0 || s.to > docLen || s.from >= s.to) continue;
          const actions: CmAction[] = s.suggestions.slice(0, 4).map((suggestion) => ({
            name: suggestion,
            apply(v, from, to) {
              v.dispatch({ changes: { from, to, insert: suggestion } });
            },
          }));
          actions.push({
            name: '+ Dictionary',
            apply() {
              callbacksRef.current.onIgnoreSpellWord(s.word);
            },
          });

          cmDiags.push({
            from: s.from,
            to: s.to,
            severity: 'info',
            source: 'Spellcheck',
            message: `Possible typo: "${s.word}"`,
            actions,
          });
        }
      }

      view.dispatch(setDiagnostics(view.state, cmDiags));
    }, [diagnostics, spellIssues, spellCheckEnabled, filePath]);

    // Jump to line
    useEffect(() => {
      const view = viewRef.current;
      if (!view || !jumpTarget) return;
      const doc = view.state.doc;
      const lineNum = Math.max(1, Math.min(jumpTarget.line, doc.lines));
      const lineObj = doc.line(lineNum);
      view.dispatch({
        selection: { anchor: lineObj.from },
        effects: EditorView.scrollIntoView(lineObj.from, { y: 'center' }),
      });
      view.focus();
    }, [jumpTarget]);

    return <div ref={hostRef} className="cm-host" />;
  }
);
