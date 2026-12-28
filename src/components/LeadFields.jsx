const fields = [
  { key: 'candidateName', label: 'Candidate name', max: 150 },
  { key: 'mobileNumber', label: 'Mobile number', type: 'tel', max: 20 },
  { key: 'education', label: 'Education', max: 150 },
  { key: 'whatsappNo', label: 'WhatsApp', max: 30 },
  { key: 'emailId', label: 'Email', max: 254 },
  { key: 'preferredLocation', label: 'Preferred location', max: 180 },
  { key: 'totalExperience', label: 'Total experience', max: 80 },
  { key: 'noticePeriod', label: 'Notice period', max: 100 },
  { key: 'jobNo', label: 'Job number', max: 80 },
  { key: 'jobProfile', label: 'Job profile', max: 180 },
  { key: 'interestedStatus', label: 'Interested', choices: [['yes', 'Yes'], ['no', 'No']] },
  { key: 'interestedReason', label: 'Reason for not being interested', max: 1000, wide: true },
  { key: 'availabilityForInterview', label: 'Interview availability', max: 180, multiline: true },
  { key: 'interviewDate', label: 'Interview date', type: 'date' },
  { key: 'interviewTime', label: 'Interview time', max: 120 },
  { key: 'candidateClass', label: 'Candidate class', choices: ['1st', '2nd', '3rd', '4th', '5th'] },
  { key: 'registrationInfo', label: 'Source', choices: ['RC data', 'WRC data', 'College contacts'] },
  { key: 'callStatus', label: 'Call status', choices: [
    ['pending', 'Pending'], ['called', 'Called'], ['followup', 'Follow-up'], ['sure', 'Sure'], ['rejected', 'Rejected']
  ] },
  { key: 'overallCallingRemark', label: 'Overall remark', max: 3000, multiline: true, wide: true }
]

function TransferField({ field, value, onChange }) {
  const props = {
    name: field.key,
    value: value || '',
    onChange: event => onChange(event.target.value)
  }
  return (
    <label className={field.wide ? 'col-span-full' : ''}>
      <span>{field.label}</span>
      {field.choices ? (
        <select {...props}>
          <option value="">Not specified</option>
          {field.choices.map(choice => {
            const [key, label] = Array.isArray(choice) ? choice : [choice, choice]
            return <option key={key} value={key}>{label}</option>
          })}
        </select>
      ) : field.multiline ? (
        <textarea {...props} maxLength={field.max} rows={field.wide ? 2 : 1} />
      ) : (
        <input {...props} type={field.type || 'text'} maxLength={field.max} />
      )}
    </label>
  )
}

export default function LeadFields({ details, setEdits, disabled }) {
  return (
    <fieldset disabled={disabled} className="lead-fields">
      {fields.map(field => field.key === 'interestedReason' && details.interestedStatus !== 'no' ? null : (
        <TransferField
          key={field.key}
          field={field}
          value={details[field.key]}
          onChange={value => setEdits(current => ({ ...current, [field.key]: value }))}
        />
      ))}
    </fieldset>
  )
}
