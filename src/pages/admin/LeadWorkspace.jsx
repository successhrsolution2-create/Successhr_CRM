import { useEffect, useRef, useState } from 'react'
import FormWindow from '../../components/FormWindow'
import LeadFields from '../../components/LeadFields'
import api from '../../api/axiosInstance'
import { buildImportPreview } from '../../utils/importLeads'
import './leads.css'

const option = user => <option key={user._id} value={user._id}>{user.name}{user.employeeId ? ' · ' + user.employeeId : ''}</option>

function Assignment({ options, owner, setOwner }) {
  return (
    <section className="lead-owner">
      <div>
        <strong>Assign leads</strong>
        <p>{owner.employeeId ? 'The caller will see these leads in Candidates.' : 'Choose a caller or let the selected manager handle calls directly.'}</p>
      </div>
      <label>Manager
        <select disabled={Boolean(options.myManagerId)} value={owner.managerId} onChange={e => setOwner({ ...owner, managerId: e.target.value })}>
          <option value="">Direct to employee</option>
          {options.managers.map(option)}
        </select>
      </label>
      <label>CRM employee
        <select value={owner.employeeId} onChange={e => setOwner({ ...owner, employeeId: e.target.value })}>
          <option value="">{owner.managerId ? 'Manager handles calls' : 'Select employee'}</option>
          {options.employees.map(option)}
        </select>
      </label>
    </section>
  )
}

function SheetPreview({ sheet, selected, select }) {
  const rows = sheet.previewRows
  const all = rows.length && selected.length === rows.length
  return (
    <section className="space-y-3">
      <p><strong>{selected.length} selected</strong> of {sheet.totalRows} rows · {sheet.skippedCount} repeated in file · {sheet.failedCount} invalid</p>
      {(sheet.failedCount + sheet.skippedCount > 0) && (
        <details>
          <summary className="cursor-pointer font-semibold">Review excluded rows</summary>
          {[...sheet.failedRows, ...sheet.skippedRows].map(item => <p key={item.row}>Row {item.row} — {item.errors?.join(', ') || item.reason}</p>)}
        </details>
      )}
      {!!rows.length && <div className="lead-preview">
        <table>
          <thead><tr>
            <th><input type="checkbox" checked={!!all} aria-label="Select all import rows" onChange={() => select(all ? [] : rows.map(row => row.rowNumber))} /></th>
            <th>Row</th><th>Candidate</th><th>Mobile</th><th>Education</th><th>Job profile</th>
          </tr></thead>
          <tbody>{rows.map(({ rowNumber, payload }) => (
            <tr key={rowNumber}>
              <td><input type="checkbox" aria-label={'Select row ' + rowNumber} checked={selected.includes(rowNumber)}
                onChange={e => select(e.target.checked ? [...selected, rowNumber] : selected.filter(n => n !== rowNumber))} /></td>
              <td>{rowNumber}</td><td>{payload.candidateName}</td><td>{payload.mobileNumber}</td>
              <td>{payload.education || '–'}</td><td>{payload.jobProfile || '–'}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>}
    </section>
  )
}

function ImportSummary({ results, sheet }) {
  const imported = results.filter(r => r.status === 'imported').length
  const duplicates = results.filter(r => r.status === 'duplicate').length + sheet.skippedCount
  const failed = results.filter(r => r.status === 'failed').length + sheet.failedCount
  return <section role="status" className="space-y-3">
    <h2>Import complete</h2>
    <p>{imported} imported · {duplicates} duplicates skipped · {failed} invalid</p>
    {results.filter(r => r.status !== 'imported').map(r => <p key={r.row}>Row {r.row} — {r.reason || 'Already in CRM. Original assignment kept.'}</p>)}
    {[...sheet.failedRows, ...sheet.skippedRows].map(r => <p key={r.row}>Row {r.row} — {r.errors?.join(', ') || r.reason}</p>)}
  </section>
}

export function LeadEditor({ action, candidate, ids, caller = false, onClose, onSaved, setBusy, onEdit }) {
  const [options, setOptions] = useState(null)
  const [owner, setOwner] = useState({ employeeId: '', managerId: '' })
  const [sheet, setSheet] = useState(null)
  const [selected, select] = useState([])
  const [edits, setEdits] = useState({})
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [result, setResult] = useState(null)
  const locked = useRef(false)
  const adding = action === 'add'
  const importing = action === 'import'
  const assigning = action === 'assign'
  const viewing = action === 'view'
  const needsOwner = !caller && (adding || importing || assigning)
  const details = { ...candidate, interestedStatus: candidate?.interested?.status,
    interestedReason: candidate?.interested?.reason, callStatus: candidate?.callStatus || 'pending', ...edits }

  useEffect(() => {
    if (!needsOwner) return
    const controller = new AbortController()
    api.get('/admin/leads/options', { signal: controller.signal }).then(({ data }) => {
      setOptions(data.data)
      if (data.data.myManagerId) setOwner({ employeeId: '', managerId: data.data.myManagerId })
    }).catch(() => { if (!controller.signal.aborted) setError('Unable to load active managers and employees.') })
    return () => controller.abort()
  }, [needsOwner])

  const read = async e => {
    const file = e.target.files?.[0]
    if (!file) return
    setSheet(null)
    select([])
    setError('')
    setSaving(true)
    try {
      const preview = await buildImportPreview(file, true)
      setSheet(preview)
      select(preview.previewRows.map(row => row.rowNumber))
    } catch (err) { setError(err.message) }
    finally { setSaving(false) }
  }

  async function save(e) {
    e.preventDefault()
    if (locked.current || viewing) return
    setError('')
    locked.current = true
    setSaving(true)
    setBusy?.(true)
    try {
      if (importing) {
        const rows = sheet.previewRows.filter(row => selected.includes(row.rowNumber))
        const { data } = await api.post('/admin/leads/import', { ...owner, rows })
        setResult(data.data.results)
        onSaved?.()
      } else if (assigning) {
        const { data } = await api.post('/admin/leads/assign', { ...owner, ids })
        onSaved?.(data.data.assigned + ' assigned · ' + data.data.skipped + ' skipped')
        onClose()
      } else {
        const path = caller ? '/candidates/leads' : '/admin/leads'
        const editsForSave = { ...edits }
        if (!adding && Object.hasOwn(edits, 'interestedReason') && !Object.hasOwn(edits, 'interestedStatus')) {
          editsForSave.interestedStatus = details.interestedStatus
        }
        if (adding) await api.post(path, { ...owner, details: edits })
        else await api.put(path + '/' + candidate._id, { details: editsForSave, updatedAt: candidate.updatedAt })
        onSaved?.(adding ? 'Candidate added' : 'Candidate updated')
        onClose()
      }
    } catch (err) { setError(err.response?.data?.message || 'Unable to save. Please check the details and retry.') }
    finally { setBusy?.(false); setSaving(false); locked.current = false }
  }

  const disabled = saving || (needsOwner && !(owner.employeeId || owner.managerId)) ||
    (importing && (!selected.length || selected.length > 500))
  return <form onSubmit={save} className="lead-panel">
    {result ? <ImportSummary results={result} sheet={sheet} /> : <>
      {importing && <div className="space-y-3">
        <h2>Import candidates</h2>
        <p>Choose an Excel workbook (.xlsx) with Name and Mobile columns. Select up to 500 leads per import. Existing numbers stay with their current owner.</p>
        <input aria-label="Excel file" type="file" accept=".xlsx" disabled={saving} onChange={read} />
        {sheet && <SheetPreview sheet={sheet} selected={selected} select={select} />}
        {selected.length > 500 && <p role="alert">Reduce the selection to 500 rows or fewer.</p>}
      </div>}
      {assigning && <p>Assign <strong>{ids.length} selected {ids.length === 1 ? 'lead' : 'leads'}</strong>. This replaces the current manager and caller.</p>}
      {needsOwner && (!importing || sheet) && (options
        ? <Assignment options={options} owner={owner} setOwner={setOwner} />
        : !error && <p>Loading assignment options…</p>)}
      {!importing && !assigning && <>
        <div>
          <h2>{candidate?.candidateName || 'Candidate information'}</h2>
          {viewing ? <p>{[candidate.manager?.name, candidate.recruiter?.name].filter(Boolean).join(' · ')}</p> :
            <p>Enter the candidate’s name. Other details can be added later.</p>}
        </div>
        <LeadFields details={details} setEdits={setEdits} disabled={saving || viewing} />
      </>}
    </>}
    <footer>
      {error && <p role="alert">{error}</p>}
      <button type="button" className="crm-button-secondary" onClick={onClose} disabled={saving}>{result || viewing ? 'Close' : 'Cancel'}</button>
      {viewing && onEdit && <button type="button" className="crm-button-primary" onClick={onEdit}>Edit candidate</button>}
      {!viewing && !result && <button className="crm-button-primary" type="submit" disabled={disabled}>
        {saving ? 'Working…' : importing ? 'Import and assign (' + selected.length + ')' : assigning ? 'Assign leads' : adding ? 'Add candidate' : 'Update candidate'}
      </button>}
    </footer>
  </form>
}

export default function LeadWorkspace({ action, onClose, ...props }) {
  const [busy, setBusy] = useState(false)
  const [record, setRecord] = useState(null)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(action === 'edit')
  const id = props.id || props.candidate?._id
  useEffect(() => {
    if (!id) return
    const controller = new AbortController()
    const path = props.caller ? '/candidates/' : '/admin/leads/'
    api.get(path + id, { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setRecord(data.data.candidate) })
      .catch(err => { if (!controller.signal.aborted) setError(err.response?.data?.message || 'Could not open this candidate.') })
    return () => controller.abort()
  }, [id, props.caller])
  const mode = editing ? 'edit' : action
  const titles = { add: 'Add CRM candidate', edit: 'Edit CRM candidate', view: 'Candidate details', import: 'Import Excel', assign: 'Assign leads' }
  return <FormWindow title={titles[mode]} onClose={onClose} busy={busy} compact>
    {error ? <p role="alert">{error}</p> : id && !record ? <p role="status">Loading candidate…</p> :
      <LeadEditor {...props} candidate={record ? { ...props.candidate, ...record } : props.candidate}
        action={mode} onClose={onClose} setBusy={setBusy} onEdit={() => setEditing(true)} />}
  </FormWindow>
}
