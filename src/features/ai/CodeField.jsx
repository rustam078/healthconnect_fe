import CodeMirror from '@uiw/react-codemirror'
import { sql as sqlLang, MySQL } from '@codemirror/lang-sql'

const SQL_EXT = [sqlLang({ dialect: MySQL })]

// A small code editor used for JSON schema / SQL fields. JSON uses a plain editor (line numbers only,
// no extra language package to install); SQL gets MySQL highlighting. Works as an Ant Form control.
export default function CodeField({ value, onChange, language = 'json', height = '150px', readOnly = false }) {
  return (
    <div style={{ border: '1px solid #d9d9d9', borderRadius: 6, overflow: 'hidden' }}>
      <CodeMirror
        value={value || ''}
        height={height}
        extensions={language === 'sql' ? SQL_EXT : []}
        editable={!readOnly}
        onChange={(v) => onChange?.(v)}
        basicSetup={{ lineNumbers: true, foldGutter: false, autocompletion: false, highlightActiveLine: !readOnly }}
        style={{ fontSize: 12 }}
      />
    </div>
  )
}
