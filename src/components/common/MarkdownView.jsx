import { BRAND } from '../../app/theme.js'

// Lightweight, dependency-free Markdown renderer. Supports headings, paragraphs, bold,
// inline code, fenced code blocks, bullet/numbered lists, blockquotes, tables and rules.
// We author the guide content ourselves so this limited subset is enough.

const INLINE = /(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g

function renderInline(text) {
  const out = []
  let last = 0
  let m
  let i = 0
  while ((m = INLINE.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const tok = m[0]
    if (tok.startsWith('`')) {
      out.push(<code key={i++} style={codeInline}>{tok.slice(1, -1)}</code>)
    } else if (tok.startsWith('**')) {
      out.push(<strong key={i++}>{tok.slice(2, -2)}</strong>)
    } else {
      const label = tok.slice(1, tok.indexOf(']'))
      const href = tok.slice(tok.indexOf('(') + 1, -1)
      out.push(<a key={i++} href={href} style={{ color: BRAND.primary }}>{label}</a>)
    }
    last = m.index + tok.length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

function tableBlock(lines, key) {
  const cells = (row) => row.replace(/^\||\|$/g, '').split('|').map((c) => c.trim())
  const head = cells(lines[0])
  const body = lines.slice(2).map(cells)
  return (
    <table key={key} style={tableStyle}>
      <thead>
        <tr>{head.map((h, i) => <th key={i} style={thStyle}>{renderInline(h)}</th>)}</tr>
      </thead>
      <tbody>
        {body.map((r, ri) => (
          <tr key={ri}>{r.map((c, ci) => <td key={ci} style={tdStyle}>{renderInline(c)}</td>)}</tr>
        ))}
      </tbody>
    </table>
  )
}

// Walks the lines once, grouping consecutive lines into block elements.
function parse(md) {
  const lines = md.replace(/\r\n/g, '\n').split('\n')
  const blocks = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    if (!line.trim()) { i++; continue }

    if (line.startsWith('```')) {
      const buf = []
      i++
      while (i < lines.length && !lines[i].startsWith('```')) { buf.push(lines[i]); i++ }
      i++
      blocks.push(<pre key={blocks.length} style={preStyle}><code>{buf.join('\n')}</code></pre>)
      continue
    }

    const heading = line.match(/^(#{1,6})\s+(.*)$/)
    if (heading) {
      blocks.push(headingNode(heading[1].length, heading[2], blocks.length))
      i++
      continue
    }

    if (/^(---|\*\*\*)\s*$/.test(line)) {
      blocks.push(<hr key={blocks.length} style={hrStyle} />)
      i++
      continue
    }

    if (line.startsWith('>')) {
      const buf = []
      while (i < lines.length && lines[i].startsWith('>')) { buf.push(lines[i].replace(/^>\s?/, '')); i++ }
      blocks.push(<blockquote key={blocks.length} style={quoteStyle}>{renderInline(buf.join(' '))}</blockquote>)
      continue
    }

    if (line.includes('|') && lines[i + 1] && /^\s*\|?[\s:-]*\|[\s:|-]*$/.test(lines[i + 1])) {
      const buf = []
      while (i < lines.length && lines[i].includes('|')) { buf.push(lines[i]); i++ }
      blocks.push(tableBlock(buf, blocks.length))
      continue
    }

    if (/^\s*[-*]\s+/.test(line)) {
      const buf = []
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) { buf.push(lines[i].replace(/^\s*[-*]\s+/, '')); i++ }
      blocks.push(<ul key={blocks.length} style={listStyle}>{buf.map((t, k) => <li key={k} style={liStyle}>{renderInline(t)}</li>)}</ul>)
      continue
    }

    if (/^\s*\d+\.\s+/.test(line)) {
      const buf = []
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) { buf.push(lines[i].replace(/^\s*\d+\.\s+/, '')); i++ }
      blocks.push(<ol key={blocks.length} style={listStyle}>{buf.map((t, k) => <li key={k} style={liStyle}>{renderInline(t)}</li>)}</ol>)
      continue
    }

    const buf = []
    while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i], lines[i + 1])) { buf.push(lines[i]); i++ }
    blocks.push(<p key={blocks.length} style={pStyle}>{renderInline(buf.join(' '))}</p>)
  }
  return blocks
}

// A paragraph ends when the next line begins some other block.
function isBlockStart(line, next) {
  return line.startsWith('```') || /^#{1,6}\s/.test(line) || /^(---|\*\*\*)\s*$/.test(line) ||
    line.startsWith('>') || /^\s*[-*]\s+/.test(line) || /^\s*\d+\.\s+/.test(line) ||
    (line.includes('|') && next && /^\s*\|?[\s:-]*\|[\s:|-]*$/.test(next))
}

function headingNode(level, text, key) {
  const sizes = { 1: 28, 2: 22, 3: 18, 4: 16, 5: 14, 6: 13 }
  const Tag = `h${level}`
  return (
    <Tag key={key} style={{
      color: BRAND.heading,
      fontSize: sizes[level],
      fontWeight: level <= 2 ? 700 : 600,
      margin: level === 1 ? '4px 0 16px' : '26px 0 10px',
      paddingBottom: level <= 2 ? 8 : 0,
      borderBottom: level <= 2 ? `1px solid ${BRAND.border}` : 'none',
      lineHeight: 1.3,
    }}>
      {renderInline(text)}
    </Tag>
  )
}

export default function MarkdownView({ source }) {
  return <div style={{ color: '#2A3A37', lineHeight: 1.7, fontSize: 15 }}>{parse(source)}</div>
}

const codeInline = {
  background: '#EEF4F2',
  color: '#0B5B52',
  padding: '1px 6px',
  borderRadius: 5,
  fontSize: 13.5,
  fontFamily: "'Fira Code', 'Consolas', monospace",
}
const preStyle = {
  background: '#0B3B37',
  color: '#D7F3EE',
  padding: '14px 16px',
  borderRadius: 10,
  overflowX: 'auto',
  fontSize: 13,
  lineHeight: 1.6,
  margin: '12px 0',
}
const pStyle = { margin: '10px 0' }
const listStyle = { margin: '8px 0', paddingInlineStart: 24 }
const liStyle = { margin: '5px 0' }
const hrStyle = { border: 'none', borderTop: `1px solid ${BRAND.border}`, margin: '24px 0' }
const quoteStyle = {
  margin: '12px 0',
  padding: '10px 16px',
  background: '#F0F7F5',
  borderInlineStart: `4px solid ${BRAND.primaryBright}`,
  borderRadius: 6,
  color: '#33413E',
}
const tableStyle = { borderCollapse: 'collapse', width: '100%', margin: '14px 0', fontSize: 14 }
const thStyle = {
  background: '#ECF3F1',
  color: BRAND.heading,
  textAlign: 'left',
  padding: '10px 12px',
  border: `1px solid ${BRAND.border}`,
  fontWeight: 600,
}
const tdStyle = { padding: '9px 12px', border: `1px solid ${BRAND.border}`, verticalAlign: 'top' }
