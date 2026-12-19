export default function Help() {
  return (
    <div className="card stack">
      <h2 className="section-title">Getting started</h2>
      <ol className="small" style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <li><b>Add records</b> in Admin, one at a time or by importing a CSV with a header row.</li>
        <li><b>Set your calling rules</b> in More → Compliance: call hours, days and the TPS/CTPS check.</li>
        <li><b>Work the queue</b> from Dashboard → Start queue. Due callbacks come first, then new records.</li>
        <li><b>Log every call</b>: pick an outcome (keys 1–8 on a computer), add notes, then Save &amp; next call.</li>
        <li><b>Track progress</b> on Dashboard and in Admin → Networks &amp; coverage.</li>
      </ol>
    </div>
  )
}
