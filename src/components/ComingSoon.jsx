export default function ComingSoon({ title, text }) {
  return (
    <div className="card empty">
      <span className="badge">Coming soon</span>
      <h2 className="section-title">{title}</h2>
      <p className="small muted" style={{ maxWidth: 440 }}>{text}</p>
    </div>
  )
}
