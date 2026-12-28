const crmImportHeaderMap = {
  email: 'emailId', emailid: 'emailId', experience: 'totalExperience', totalexperience: 'totalExperience',
  preferredlocation: 'preferredLocation', noticeperiod: 'noticePeriod', whatsappno: 'whatsappNo',
  candidatename: 'candidateName',
  candidate: 'candidateName',
  name: 'candidateName',
  fullname: 'candidateName',
  studentname: 'candidateName',
  applicantname: 'candidateName',
  applicant: 'candidateName',
  number: 'mobileNumber',
  mobile: 'mobileNumber',
  mobilenumber: 'mobileNumber',
  phone: 'mobileNumber',
  phonenumber: 'mobileNumber',
  contact: 'mobileNumber',
  contactnumber: 'mobileNumber',
  whatsapp: 'mobileNumber',
  whatsappnumber: 'mobileNumber',
  education: 'education',
  qualification: 'education',
  highesteducation: 'education',
  jobno: 'jobNo',
  jobnumber: 'jobNo',
  jobid: 'jobNo',
  jobcode: 'jobNo',
  jobprofile: 'jobProfile',
  currentjobprofile: 'jobProfile',
  currentdesignation: 'jobProfile',
  appliedfor: 'jobProfile',
  department: 'jobProfile',
  dept: 'jobProfile',
  jobrole: 'jobProfile',
  profile: 'jobProfile',
  position: 'jobProfile',
  designation: 'jobProfile',
  interested: 'interested',
  interestedstatus: 'interested',
  reason: 'interestedReason',
  interestedreason: 'interestedReason',
  notinterestedreason: 'interestedReason',
  availability: 'availabilityForInterview',
  availabilityforinterview: 'availabilityForInterview',
  interviewavailability: 'availabilityForInterview',
  interviewdate: 'interviewDate',
  date: 'interviewDate',
  interviewtime: 'interviewTime',
  time: 'interviewTime',
  remark: 'overallCallingRemark',
  remarks: 'overallCallingRemark',
  overallremark: 'overallCallingRemark',
  overallcallingremark: 'overallCallingRemark',
  callingremark: 'overallCallingRemark',
  class: 'candidateClass',
  candidateclass: 'candidateClass',
  registration: 'registrationInfo',
  registrationinfo: 'registrationInfo',
  reginfo: 'registrationInfo',
  source: 'registrationInfo',
  sourcedata: 'registrationInfo',
  status: 'callStatus',
  callstatus: 'callStatus'
}

const normalizeImportHeader = (value) => String(value || '').trim().toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '')

const importFieldFromHeader = (header) => {
  const normalized = normalizeImportHeader(header)
  if (!normalized) return null
  if (crmImportHeaderMap[normalized]) return crmImportHeaderMap[normalized]

  if (normalized.includes('mobile') || normalized.includes('phone') || normalized.includes('contact') || normalized === 'number') {
    return 'mobileNumber'
  }

  if (normalized === 'name' || normalized.includes('candidate') || normalized.includes('student') || normalized.includes('applicant')) {
    return 'candidateName'
  }

  if (normalized.includes('qualification') || normalized.includes('education')) return 'education'
  if (normalized.includes('job') && (normalized.includes('no') || normalized.includes('number') || normalized.includes('id') || normalized.includes('code'))) return 'jobNo'
  if (
    normalized.includes('jobprofile') ||
    normalized.includes('profile') ||
    normalized.includes('designation') ||
    normalized.includes('jobrole') ||
    normalized.includes('appliedfor') ||
    normalized.includes('department') ||
    normalized.includes('dept')
  ) {
    return 'jobProfile'
  }

  if (normalized.includes('interest')) return normalized.includes('reason') ? 'interestedReason' : 'interested'
  if (normalized.includes('reason')) return 'interestedReason'
  if (normalized.includes('availability')) return 'availabilityForInterview'
  if (normalized.includes('interview') && normalized.includes('date')) return 'interviewDate'
  if (normalized.includes('interview') && normalized.includes('time')) return 'interviewTime'
  if (normalized.includes('remark')) return 'overallCallingRemark'
  if (normalized.includes('class')) return 'candidateClass'
  if (normalized.includes('registration') || normalized.includes('reginfo') || normalized.includes('source')) return 'registrationInfo'
  if (normalized.includes('status')) return 'callStatus'

  return null
}

const normalizeImportText = (value) => String(value ?? '').trim()

const normalizeMobile = (value) => normalizeImportText(value).replace(/\D/g, '').replace(/^(?:91|0091|0)(?=\d{10}$)/, '')

const normalizeInterested = (value) => {
  if (!normalizeImportText(value)) return ''
  const normalized = normalizeImportHeader(value)
  if (['yes', 'y', 'true', '1', 'interested'].includes(normalized)) return 'yes'
  if (['no', 'n', 'false', '0', 'notinterested'].includes(normalized)) return 'no'
  return ''
}

const normalizeCandidateClass = (value) => {
  const normalized = normalizeImportText(value).toLowerCase()
  if (normalized.startsWith('2')) return '2nd'
  if (normalized.startsWith('3')) return '3rd'
  return '1st'
}

const normalizeRegistrationInfo = (value) => {
  const normalized = normalizeImportText(value).toLowerCase().replace(/\s+/g, ' ')
  if (normalized === 'wrc' || normalized === 'wrc data') return 'WRC data'
  if (normalized === 'college contacts' || normalized === 'college contact' || normalized === 'coleege contacts') return 'College contacts'
  return 'RC data'
}

const normalizeCallStatus = (value) => {
  const normalized = normalizeImportHeader(value)
  if (normalized.includes('follow')) return 'followup'
  if (normalized.includes('sure')) return 'sure'
  if (normalized.includes('reject')) return 'rejected'
  if (normalized.includes('called')) return 'called'
  return 'pending'
}

const columnIndexFromRef = (ref = '') => {
  const letters = String(ref).match(/^[A-Z]+/i)?.[0] || ''
  return letters.split('').reduce((sum, letter) => sum * 26 + letter.toUpperCase().charCodeAt(0) - 64, 0) - 1
}

const readUint16 = (view, offset) => view.getUint16(offset, true)
const readUint32 = (view, offset) => view.getUint32(offset, true)

const inflateRaw = async (data) => {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('This browser cannot read .xlsx files. Please use the latest Chrome or Edge.')
  }

  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

const unzipXlsxEntries = async (buffer) => {
  const view = new DataView(buffer)
  let eocdOffset = -1
  const minOffset = Math.max(0, buffer.byteLength - 66000)

  for (let offset = buffer.byteLength - 22; offset >= minOffset; offset -= 1) {
    if (readUint32(view, offset) === 0x06054b50) {
      eocdOffset = offset
      break
    }
  }

  if (eocdOffset === -1) throw new Error('Could not read Excel file.')

  const entryCount = readUint16(view, eocdOffset + 10)
  let centralOffset = readUint32(view, eocdOffset + 16)
  const decoder = new TextDecoder('utf-8')
  const entries = {}

  for (let index = 0; index < entryCount; index += 1) {
    if (readUint32(view, centralOffset) !== 0x02014b50) break

    const compression = readUint16(view, centralOffset + 10)
    const compressedSize = readUint32(view, centralOffset + 20)
    const nameLength = readUint16(view, centralOffset + 28)
    const extraLength = readUint16(view, centralOffset + 30)
    const commentLength = readUint16(view, centralOffset + 32)
    const localOffset = readUint32(view, centralOffset + 42)
    const nameBytes = new Uint8Array(buffer, centralOffset + 46, nameLength)
    const name = decoder.decode(nameBytes)

    const localNameLength = readUint16(view, localOffset + 26)
    const localExtraLength = readUint16(view, localOffset + 28)
    const dataStart = localOffset + 30 + localNameLength + localExtraLength
    const compressedData = new Uint8Array(buffer, dataStart, compressedSize)

    entries[name] = async () => {
      if (compression === 0) return compressedData
      if (compression === 8) return inflateRaw(compressedData)
      throw new Error('Unsupported Excel compression method.')
    }

    centralOffset += 46 + nameLength + extraLength + commentLength
  }

  return entries
}

const parseXml = (xmlText) => {
  const xml = new DOMParser().parseFromString(xmlText, 'application/xml')
  if (xml.querySelector('parsererror')) throw new Error('Could not read Excel XML.')
  return xml
}

const readXlsxText = async (entries, path) => {
  const readEntry = entries[path]
  if (!readEntry) return ''
  const bytes = await readEntry()
  return new TextDecoder('utf-8').decode(bytes)
}

const firstElementText = (element, tagName) => element.getElementsByTagName(tagName)[0]?.textContent || ''

const readSharedStrings = async (entries) => {
  const xmlText = await readXlsxText(entries, 'xl/sharedStrings.xml')
  if (!xmlText) return []

  return Array.from(parseXml(xmlText).getElementsByTagName('si')).map((item) =>
    Array.from(item.getElementsByTagName('t'))
      .map((node) => node.textContent || '')
      .join('')
  )
}

const firstWorksheetPath = async (entries) => {
  const workbookText = await readXlsxText(entries, 'xl/workbook.xml')
  const relsText = await readXlsxText(entries, 'xl/_rels/workbook.xml.rels')

  if (!workbookText || !relsText) return 'xl/worksheets/sheet1.xml'

  const workbook = parseXml(workbookText)
  const firstSheet = workbook.getElementsByTagName('sheet')[0]
  const relationId = firstSheet?.getAttribute('r:id')

  if (!relationId) return 'xl/worksheets/sheet1.xml'

  const relation = Array.from(parseXml(relsText).getElementsByTagName('Relationship')).find(
    (item) => item.getAttribute('Id') === relationId
  )
  const target = relation?.getAttribute('Target') || 'worksheets/sheet1.xml'
  return `xl/${target}`.replace('xl//', 'xl/')
}

const cellValue = (cell, sharedStrings) => {
  const type = cell.getAttribute('t')

  if (type === 's') {
    const index = Number(firstElementText(cell, 'v'))
    return sharedStrings[index] || ''
  }

  if (type === 'inlineStr') {
    return Array.from(cell.getElementsByTagName('t'))
      .map((node) => node.textContent || '')
      .join('')
  }

  if (type === 'b') return firstElementText(cell, 'v') === '1' ? 'yes' : 'no'
  return firstElementText(cell, 'v')
}

const readXlsxRows = async (file) => {
  const entries = await unzipXlsxEntries(await file.arrayBuffer())
  const sharedStrings = await readSharedStrings(entries)
  const sheetText = await readXlsxText(entries, await firstWorksheetPath(entries))

  if (!sheetText) throw new Error('Could not find the first worksheet.')

  const rows = Array.from(parseXml(sheetText).getElementsByTagName('row'))
  const parsedRows = rows
    .map((row) => {
      const cells = Array.from(row.getElementsByTagName('c'))
      const values = []
      cells.forEach((cell, fallbackIndex) => {
        const index = Math.max(columnIndexFromRef(cell.getAttribute('r')), fallbackIndex)
        values[index] = cellValue(cell, sharedStrings)
      })
      return {
        rowNumber: Number(row.getAttribute('r')) || 0,
        values
      }
    })
    .filter((row) => row.values.some((value) => normalizeImportText(value)))

  const headerRow = findImportHeaderRow(parsedRows)
  if (!headerRow) throw new Error('No matching Excel columns found.')

  return parsedRows.slice(headerRow.index + 1).map((row) => {
    const mapped = {}
    row.values.forEach((value, index) => {
      const field = headerRow.mappedHeaders[index]
      if (field && mapped[field] === undefined) mapped[field] = value
    })
    return { rowNumber: row.rowNumber, mapped }
  })
}

const findImportHeaderRow = (rows) => {
  let bestMatch = null

  rows.slice(0, 15).forEach((row, index) => {
    const mappedHeaders = row.values.map(importFieldFromHeader)
    const fields = new Set(mappedHeaders.filter(Boolean))
    const score =
      fields.size +
      (fields.has('candidateName') ? 3 : 0) +
      (fields.has('mobileNumber') ? 3 : 0) +
      (fields.has('jobProfile') ? 1 : 0)

    if (!bestMatch || score > bestMatch.score) {
      bestMatch = {
        index,
        mappedHeaders,
        score
      }
    }
  })

  return bestMatch?.score > 0 ? bestMatch : null
}

const buildImportPayload = (mapped) => {
  const interestedStatus = normalizeInterested(mapped.interested)
  const interestedReason = normalizeImportText(mapped.interestedReason)

  const payload = {
    candidateName: normalizeImportText(mapped.candidateName),
    mobileNumber: normalizeMobile(mapped.mobileNumber),
    education: normalizeImportText(mapped.education) || 'Not specified',
    jobNo: normalizeImportText(mapped.jobNo) || '-',
    jobProfile: normalizeImportText(mapped.jobProfile) || 'Not specified',
    availabilityForInterview: normalizeImportText(mapped.availabilityForInterview) || 'Not specified',
    interviewDate: normalizeImportText(mapped.interviewDate),
    interviewTime: normalizeImportText(mapped.interviewTime) || 'Not specified',
    overallCallingRemark: normalizeImportText(mapped.overallCallingRemark) || 'Imported from Excel',
    candidateClass: normalizeCandidateClass(mapped.candidateClass),
    registrationInfo: normalizeRegistrationInfo(mapped.registrationInfo),
    callStatus: normalizeCallStatus(mapped.callStatus)
  }

  if (interestedStatus) {
    payload.interested =
      interestedStatus === 'no'
        ? {
            status: 'no',
            reason: interestedReason || 'Imported from Excel'
          }
        : { status: 'yes' }
  }

  return payload
}

export const buildImportPreview = async (file, sparse = false) => {
  if (!file.name.toLowerCase().endsWith('.xlsx')) throw new Error('Choose a .xlsx Excel file.')
  if (file.size > 10 * 1024 * 1024) throw new Error('Choose a file smaller than 10 MB.')
  const rows = await readXlsxRows(file)
  if (!rows.length) throw new Error('The sheet has no leads below its header.')
  const seenMobiles = new Set()
  const previewRows = []
  const failedRows = []
  const skippedRows = []

  rows.forEach((row) => {
    const payload = buildImportPayload(row.mapped)
    if (sparse) {
      for (const key of Object.keys(payload)) {
        if (!normalizeImportText(row.mapped[key]) && key !== 'callStatus') delete payload[key]
      }
      payload.candidateName ||= ''
      payload.mobileNumber ||= ''
      if (payload.interested) {
        payload.interestedStatus = payload.interested.status
        payload.interestedReason = normalizeImportText(row.mapped.interestedReason)
        delete payload.interested
      }
      if (['4','5'].includes(row.mapped.candidateClass?.[0])) payload.candidateClass = row.mapped.candidateClass[0] + 'th'
      for (const key of ['emailId','whatsappNo','noticePeriod','totalExperience','preferredLocation']) {
        if (row.mapped[key]) payload[key] = normalizeImportText(row.mapped[key])
      }
    }
    const errors = []

    if (payload.candidateName.length < 2) errors.push('Candidate name is required')
    if (!/^[0-9]{10}$/.test(payload.mobileNumber)) errors.push('Mobile number must be exactly 10 digits')

    if (errors.length) {
      failedRows.push({ row: row.rowNumber, errors })
      return
    }

    if (seenMobiles.has(payload.mobileNumber)) {
      skippedRows.push({ row: row.rowNumber, reason: `Duplicate mobile in Excel: ${payload.mobileNumber}` })
      return
    }

    seenMobiles.add(payload.mobileNumber)
    previewRows.push({ rowNumber: row.rowNumber, payload })
  })

  return {
    fileName: file.name,
    totalRows: rows.length,
    importableCount: previewRows.length,
    previewRows,
    failedRows,
    skippedRows,
    failedCount: failedRows.length,
    skippedCount: skippedRows.length
  }
}
