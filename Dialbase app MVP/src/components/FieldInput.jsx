import TagInput from './TagInput.jsx'

// One input for a network field, by its type.
export default function FieldInput({ field, value, onChange }) {
  const id = `f-${field.id}`
  switch (field.type) {
    case 'yes_no':
      return (
        <div className="chips" role="group" aria-label={field.label}>
          {[[true, 'Yes'], [false, 'No']].map(([v, l]) => (
            <button type="button" key={l} className={`chip ${value === v ? 'on' : ''}`} aria-pressed={value === v} onClick={() => onChange(value === v ? null : v)}>{l}</button>
          ))}
        </div>
      )
    case 'number':
      return <input id={id} className="input" type="number" inputMode="numeric" value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))} />
    case 'date':
      return <input id={id} className="input" type="date" value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} />
    case 'choice':
      if (!field.options?.length) return <input id={id} className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />
      return (
        <div className="chips" role="group" aria-label={field.label}>
          {field.options.map((o) => (
            <button type="button" key={o} className={`chip ${value === o ? 'on' : ''}`} aria-pressed={value === o} onClick={() => onChange(value === o ? null : o)}>{o}</button>
          ))}
        </div>
      )
    case 'company_list':
      return <TagInput label={field.label} value={Array.isArray(value) ? value : []} onChange={onChange} placeholder="Type a company and press Enter" suggestions={field.options || []} />
    default:
      return <input id={id} className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />
  }
}

export function formatAnswer(field, v) {
  if (v === null || v === undefined || v === '') return ''
  if (field.type === 'yes_no') return v ? 'Yes' : 'No'
  if (field.type === 'date') return new Date(v).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
  if (Array.isArray(v)) return v.join(', ')
  return String(v)
}
