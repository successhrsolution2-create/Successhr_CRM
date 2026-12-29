import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import api from '../api/axiosInstance'
import LeadWorkspace from './admin/LeadWorkspace'
import './workspaceDashboard.css'

const number = value => value.toLocaleString('en-IN')
const statusNames = { pending: 'Pending', called: 'Called', followup: 'Follow-up', sure: 'Sure', rejected: 'Rejected' }
const colors = ['#347fc9', '#098779', '#be7317', '#8662bd', '#bc5064']
const titles = { manager: 'Manager', candidateAdmin: 'CMS Admin', crm_super_admin: 'CRM Admin', crm_employee: 'CRM Caller' }

function Breakdown({ counts, labels, choose }) {
  let stop = 0
  const entries = Object.entries(labels)
  const slices = entries.map(([key], i) => {
    const start = stop
    stop += counts.all ? counts[key] * 100 / counts.all : 0
    return colors[i] + ' ' + start + '% ' + stop + '%'
  })
  return <section className="wd-panel">
    <h2>{labels.pending ? 'Call status' : 'CRM assignment'}</h2>
    <div className="wd-breakdown">
      <div className="wd-ring" aria-hidden="true" style={{ background: counts.all ? 'conic-gradient(' + slices.join(',') + ')' : '#e2ecea' }}>
        <span>{number(counts.all)}</span>
      </div>
      <div>{entries.map(([key, label], i) =>
        <button key={key} type="button" onClick={() => choose(key)}>
          <i style={{ background: colors[i] }} />{label}<strong>{number(counts[key])}</strong>
        </button>)}</div>
    </div>
  </section>
}

export default function WorkspaceDashboard({ role, access = [], prefix = '', staffApi, revision = 0 }) {
  const manager = role === 'manager'
  const caller = role === 'crm_employee'
  const cmsAllowed = role === 'candidateAdmin' || (manager && access.includes('candidateManagement'))
  const crmAllowed = !cmsAllowed || (manager && access.includes('crmManagement'))
  const [area, setArea] = useState(crmAllowed ? 'crm' : 'cms')
  const [filter, setFilter] = useState('all')
  const [page, setPage] = useState(1)
  const [reload, setReload] = useState(0)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editor, setEditor] = useState(null)
  const crm = area === 'crm'
  const staff = manager || role === 'candidateAdmin'
  const list = crm ? prefix + (caller ? '/employee/candidates' : '/candidates') : '/admin/cms/candidates'
  const refresh = () => setReload(n => n + 1)
  const choose = key => { setFilter(key); setPage(1) }
  const switchArea = key => { if (key !== area) { setData(null); setArea(key); choose('all') } }

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')
    const client = staff ? staffApi : api
    client.get(staff ? '/auth/workspace-summary' : '/dashboard/summary', {
      params: { area, filter, page }, signal: controller.signal
    }).then(({ data }) => {
      if (controller.signal.aborted) return
      if (data.pages < page) { setPage(data.pages); return }
      setData(data)
    }).catch(err => {
      if (controller.signal.aborted) return
      setData(null)
      setError(err.response?.data?.message || 'Could not load your candidates. Please retry.')
    }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [area, filter, page, reload, staff, staffApi, revision])

  const labels = crm ? {
    all: manager ? 'My team’s leads' : caller ? 'Assigned to me' : 'Active leads',
    ...(caller ? { pending: 'Pending' } : { assigned: manager ? 'Assigned to me' : 'With a manager' }),
    added: 'Added by me',
    ...(caller ? { followup: 'Follow-ups' } : { delegated: 'With a caller' })
  } : { all: manager ? 'My CMS entries' : 'CMS candidates', ...(manager ? { today: 'Added today' } : { added: 'Added by me' }), assigned: 'Assigned in CRM', waiting: 'No CRM assignment' }
  const breakdown = crm ? statusNames : { assigned: labels.assigned, waiting: labels.waiting }
  const counts = data?.totals
  const heading = labels[filter] || breakdown[filter]
  const detail = crm
    ? manager ? 'Your own calls and the leads you manage for your team.' : caller ? 'Candidates currently assigned to your account.' : 'Active leads across the CRM team.'
    : manager ? 'CMS candidates you added or imported.' : 'The CMS register and your own registrations.'

  return <div className="wd-home">
    <header>
      <div>
        <p className="wd-date">{titles[role]} · {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h1>Dashboard</h1>
        <p>{detail}</p>
      </div>
      <div className="wd-tools">
        {manager && cmsAllowed && crmAllowed && <div className="wd-tabs">
          {['crm', 'cms'].map(key => <button key={key} type="button" aria-pressed={area === key}
            onClick={() => switchArea(key)}>{key.toUpperCase()}</button>)}
        </div>}
        <button type="button" disabled={loading} onClick={refresh}>Refresh</button>
      </div>
    </header>
    {error && <p role="alert">{error}</p>}
    {!data && loading && <p role="status">Loading your dashboard…</p>}
    {data && <>
      <div className="wd-cards">
        {Object.entries(labels).map(([key, label]) =>
          <button type="button" key={key} aria-pressed={filter === key} onClick={() => choose(key)}>
            <span>{label}</span><strong>{number(counts[key])}</strong><span aria-hidden="true">↗</span>
          </button>)}
      </div>
      <div className="wd-panels">
        <Breakdown counts={counts} labels={breakdown} choose={choose} />
        <section className="wd-panel wd-shortcuts">
          <h2>Quick actions</h2>
          {crm ? <button type="button" onClick={() => setEditor({ action: 'add' })}>Add CRM candidate</button>
            : <Link to={list + '/new'}>Add candidate</Link>}
          {crm && !caller && <button type="button" onClick={() => setEditor({ action: 'import' })}>Import Excel and assign leads</button>}
          {!crm && <Link to="/admin/cms/interviews">Interviews</Link>}
          {caller && <button type="button" onClick={() => choose('followup')}>Review follow-ups</button>}
          <Link to={list}>{crm && !caller ? 'Manage candidates and assignments' : 'Open candidate list'}</Link>
        </section>
      </div>
      <section className="wd-panel wd-records" aria-busy={loading}>
        <header>
          <h2>{heading} · {number(counts[filter])}</h2>
          {filter !== 'all' && <button type="button" onClick={() => choose('all')}>Show all</button>}
        </header>
        {loading ? <p role="status">Loading candidates…</p> : !data.rows.length ? <p>No matching candidates.</p> :
          <ul>{data.rows.map(row => (
            <li key={row._id}>
              <div>
                <strong>{row.name || row.candidateCode}</strong>
                {row.mobile && <a href={'tel:' + row.mobile}>{row.mobile}</a>}
              </div>
              <div><span>{row.job || row.candidateCode || '—'}</span>
                {row.mine && <small>Added by me</small>}
              </div>
              <div>
                <span>{crm ? row.caller || row.manager || 'Unassigned' : row.assigned ? 'Assigned in CRM' : 'No CRM assignment'}</span>
                {crm && <small>{statusNames[row.callStatus] || 'Pending'}</small>}
              </div>
              {crm ? <button type="button" onClick={() => setEditor({ action: 'edit', id: row._id })}>Edit</button>
                : <Link to={list + '/' + row._id + '/edit'}>Edit</Link>}
            </li>
          ))}</ul>}
        {data.pages > 1 && <footer>
          <button type="button" disabled={loading || page <= 1} onClick={() => setPage(p => p - 1)}>Previous</button>
          <span>Page {page} of {data.pages}</span>
          <button type="button" disabled={loading || page >= data.pages} onClick={() => setPage(p => p + 1)}>Next</button>
        </footer>}
      </section>
    </>}
    {editor && <LeadWorkspace {...editor} caller={caller} onClose={() => setEditor(null)}
      onSaved={message => { if (message) toast.success(message); refresh() }} />}
  </div>
}
