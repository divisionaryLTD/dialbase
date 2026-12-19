import { useState } from 'react'

// Chips with a text box: Enter, comma or Tab adds; Backspace on an empty box removes the last.
export default function TagInput({ value, onChange, placeholder, upper = false, suggestions = [], label }) {
  const [text, setText] = useState('')
  const norm = (t) => (upper ? t.trim().toUpperCase() : t.trim())

  function add(raw) {
    const items = raw.split(upper ? /[\s,;]+/ : /[,;\n]+/).map(norm).filter(Boolean)
    const next = [...value]
    for (const t of items) if (!next.some((v) => v.toLowerCase() === t.toLowerCase())) next.push(t)
    onChange(next); setText('')
  }

  const remaining = suggestions.filter((s) => !value.some((v) => v.toLowerCase() === s.toLowerCase()))

  return (
    <div className="stack" style={{ gap: 8 }}>
      <div className="tag-input" onClick={(e) => e.currentTarget.querySelector('input')?.focus()}>
        {value.map((v) => (
          <span key={v} className="tag">{v}<button type="button" aria-label={`Remove ${v}`} onClick={() => onChange(value.filter((x) => x !== v))}>×</button></span>
        ))}
        <input aria-label={label} value={text} placeholder={value.length ? '' : placeholder}
          onChange={(e) => (/[,;]/.test(e.target.value) ? add(e.target.value) : setText(e.target.value))}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); if (text.trim()) add(text) }
            else if (e.key === 'Tab' && text.trim()) { e.preventDefault(); add(text) }
            else if (e.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1))
          }}
          onBlur={() => text.trim() && add(text)} />
      </div>
      {remaining.length > 0 && (
        <div className="chips">
          {remaining.map((s) => <button type="button" key={s} className="chip" onClick={() => add(s)}>+ {s}</button>)}
        </div>
      )}
    </div>
  )
}
