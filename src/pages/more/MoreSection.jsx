import { Link, Navigate, useParams } from 'react-router-dom'
import { SECTIONS } from './sections.jsx'
import { IconBack } from '../../components/Icons.jsx'
import ComingSoon from '../../components/ComingSoon.jsx'

export default function MoreSection() {
  const { section } = useParams()
  if (section === 'feature-requests') return <Navigate to="/more/features?view=requests" replace />
  const s = SECTIONS.find((x) => x.id === section)
  if (!s) return <Navigate to="/more" replace />
  return (
    <div className="page" style={{ maxWidth: s.wide ? 1200 : 880 }}>
      <div className="stack" style={{ gap: 8 }}>
        <Link className="btn ghost sm" to="/more" style={{ alignSelf: 'flex-start', marginLeft: -12 }}><IconBack />More</Link>
        <h1 className="page-title">{s.name}</h1>
      </div>
      {s.Page ? <s.Page /> : <ComingSoon title={`${s.name} isn't built yet`} text={s.desc + '.'} />}
    </div>
  )
}
