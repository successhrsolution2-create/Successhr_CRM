import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import api from '../../api/axiosInstance'
import { LeadEditor } from '../admin/LeadWorkspace'

export default function LeadRoute() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const caller = pathname.includes('/employee/')
  const [candidate, setCandidate] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!id) return
    const controller = new AbortController()
    api.get((caller ? '/candidates/' : '/admin/leads/') + id, { signal: controller.signal })
      .then(({ data }) => setCandidate(data.data.candidate))
      .catch(err => { if (!controller.signal.aborted) setError(err.response?.data?.message || 'Unable to load candidate.') })
    return () => controller.abort()
  }, [caller, id])
  if (error) return <p role="alert">{error}</p>
  if (id && !candidate) return <p>Loading candidate…</p>
  return <LeadEditor action={id ? 'edit' : 'add'} candidate={candidate} caller={caller}
    onSaved={message => toast.success(message)}
    onClose={() => navigate((caller ? '/employee' : '') + '/candidates', { replace: true })} />
}
