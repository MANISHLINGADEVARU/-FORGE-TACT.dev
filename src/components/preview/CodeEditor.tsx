import React from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { javascript } from '@codemirror/lang-javascript';
import { html } from '@codemirror/lang-html';
import { vscodeDark } from '@uiw/codemirror-theme-vscode';
import { EditorView } from '@codemirror/view';

interface CodeEditorProps {
  value: string;
  onChange?: (value: string) => void;
  language?: 'javascript' | 'typescript' | 'html' | 'markdown' | 'css';
  readOnly?: boolean;
}

export default function CodeEditor({ value, onChange, language = 'javascript', readOnly = false }: CodeEditorProps) {
  const getExtensions = () => {
    const exts = [
      EditorView.lineWrapping,
    ];

    if (language === 'javascript' || language === 'typescript') {
      exts.push(javascript({ jsx: true, typescript: language === 'typescript' }));
    } else if (language === 'html') {
      exts.push(html());
    }

    return exts;
  };

  return (
    <div className="h-full w-full overflow-hidden rounded-md border border-gray-800 bg-[#1e1e1e]">
      <CodeMirror
        value={value}
        height="100%"
        theme={vscodeDark}
        extensions={getExtensions()}
        onChange={onChange}
        readOnly={readOnly}
        basicSetup={{
          lineNumbers: true,
          highlightActiveLine: true,
          foldGutter: true,
          dropCursor: true,
          allowMultipleSelections: true,
          indentOnInput: true,
          bracketMatching: true,
          autocompletion: true,
          rectangularSelection: true,
          crosshairCursor: true,
          highlightSelectionMatches: true,
          closeBrackets: true,
          history: true,
        }}
        style={{ fontSize: '13px', fontFamily: '"JetBrains Mono", monospace' }}
      />
    </div>
  );
}
