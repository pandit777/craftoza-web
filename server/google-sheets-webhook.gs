const REQUIRED_HEADERS = [
  'Submitted At',
  'Lead ID',
  'Name',
  'WhatsApp',
  'Service',
  'Work Type',
  'Website/Product Type',
  'Technology/Platform',
  'Requirements',
  'Budget',
  'Project Details',
  'Authorization',
  'Status',
]

const HEADER_ALIASES = {
  'Submitted At': ['Submitted At', 'Timestamp'],
  'Project Details': ['Project Details', 'Message'],
}

function doGet() {
  return jsonResponse_({ ok: true, message: 'Croftoza Leads webhook is ready.' })
}

function generateWebhookToken() {
  const token = Utilities.getUuid() + Utilities.getUuid().replace(/-/g, '')
  PropertiesService.getScriptProperties().setProperty('WEBHOOK_TOKEN', token)
  console.log(`Set GOOGLE_SHEETS_WEBHOOK_TOKEN to: ${token}`)
}

function authorizeSpreadsheetAccess() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet()
  if (!spreadsheet) throw new Error('No spreadsheet is bound to this Apps Script project.')
  spreadsheet.getSheets()
  console.log('Spreadsheet access is ready.')
}

function doPost(event) {
  const lock = LockService.getScriptLock()
  try {
    const body = event && event.postData && event.postData.contents
    if (!body) return jsonResponse_({ ok: false, error: 'Request body is missing.' })

    const data = JSON.parse(body)
    const expectedToken = PropertiesService.getScriptProperties().getProperty('WEBHOOK_TOKEN')
    if (!expectedToken || data.token !== expectedToken) {
      return jsonResponse_({ ok: false, error: 'Unauthorized.' })
    }

    const name = String(data.name || '').trim()
    const whatsapp = String(data.whatsapp || '').replace(/\D/g, '')
    const service = String(data.service || '').trim()
    const budget = String(data.budget || '').trim()
    const message = String(data.projectDetails || data.message || '').trim()
    if (!name || !whatsapp || !service || !message) {
      return jsonResponse_({ ok: false, error: 'Required lead fields are missing.' })
    }
    if (!lock.tryLock(10000)) {
      return jsonResponse_({ ok: false, error: 'The sheet is busy. Please retry.' })
    }

    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet()
    if (!spreadsheet) throw new Error('No active spreadsheet found.')
    const sheet = spreadsheet.getSheetByName('Leads') || spreadsheet.getActiveSheet()
    if (!sheet) throw new Error('No active sheet tab found.')

    const headers = ensureHeaders_(sheet)
    const leadId = String(data.leadId || '')
    const leadIdColumn = headers.indexOf('Lead ID') + 1
    if (leadId && sheet.getLastRow() > 1) {
      const existingLead = sheet
        .getRange(2, leadIdColumn, sheet.getLastRow() - 1, 1)
        .createTextFinder(leadId)
        .matchEntireCell(true)
        .findNext()
      if (existingLead) return jsonResponse_({ ok: true, duplicate: true, leadId })
    }

    const timestamp = Utilities.formatDate(
      new Date(data.submittedAt || Date.now()),
      'Asia/Kolkata',
      'dd/MM/yyyy HH:mm:ss',
    )
    const requirements = typeof data.requirements === 'string'
      ? data.requirements
      : JSON.stringify(data.requirements || {})
    const row = {
      'Submitted At': timestamp,
      'Lead ID': leadId,
      'Name': name,
      'WhatsApp': whatsapp,
      'Service': service,
      'Work Type': data.workType || '',
      'Website/Product Type': data.projectType || '',
      'Technology/Platform': data.technologyPlatform || '',
      'Requirements': requirements,
      'Budget': budget,
      'Project Details': message,
      'Authorization': data.authorization || '',
      'Status': data.status || 'New',
    }
    sheet.appendRow(headers.map((header) => {
      const canonicalHeader = REQUIRED_HEADERS.find((required) =>
        (HEADER_ALIASES[required] || [required]).includes(header),
      )
      return safeCellValue_(canonicalHeader ? row[canonicalHeader] || '' : '')
    }))

    const safeName = name.replace(/[\r\n]+/g, ' ').trim() || 'Client'
    const whatsappLink = whatsapp
      ? `https://wa.me/${whatsapp}`
      : 'Not provided'
    const emailBody = [
      'New inquiry received on craftoza.in:',
      '',
      `Time: ${timestamp}`,
      `Name: ${name || 'N/A'}`,
      `WhatsApp: ${whatsapp || 'N/A'}`,
      `Service: ${service || 'N/A'}`,
      `Work type: ${row['Work Type'] || 'N/A'}`,
      `Website/product type: ${row['Website/Product Type'] || 'N/A'}`,
      `Technology/platform: ${row['Technology/Platform'] || 'N/A'}`,
      `Requirements: ${requirements || 'N/A'}`,
      `Budget: ${budget || 'N/A'}`,
      `Authorization: ${row.Authorization || 'N/A'}`,
      `Project details: ${message || 'N/A'}`,
      '',
      `Direct WhatsApp link: ${whatsappLink}`,
    ].join('\n')

    try {
      MailApp.sendEmail({
        to: 'gs8901346287@gmail.com',
        subject: `New Craftoza lead: ${safeName}`,
        body: emailBody,
      })
    } catch (emailError) {
      console.error('Lead saved to the sheet, but email notification failed:', emailError)
    }

    return jsonResponse_({ ok: true, leadId })
  } catch (error) {
    console.error('Lead sheet write failed:', error)
    return jsonResponse_({ ok: false, error: error.message || 'Could not save the lead to the sheet.' })
  } finally {
    if (lock.hasLock()) lock.releaseLock()
  }
}

function ensureHeaders_(sheet) {
  const lastColumn = sheet.getLastColumn()
  if (lastColumn === 0) {
    sheet.getRange(1, 1, 1, REQUIRED_HEADERS.length).setValues([REQUIRED_HEADERS])
    return REQUIRED_HEADERS
  }

  const headers = sheet.getRange(1, 1, 1, lastColumn).getDisplayValues()[0].map((value) => value.trim())
  if (!headers.some(Boolean)) {
    sheet.getRange(1, 1, 1, REQUIRED_HEADERS.length).setValues([REQUIRED_HEADERS])
    return REQUIRED_HEADERS
  }
  if (!headers.includes('Name') && !headers.includes('Lead ID')) {
    throw new Error('Row 1 must contain the existing lead column headers.')
  }

  for (const required of REQUIRED_HEADERS) {
    const aliases = HEADER_ALIASES[required] || [required]
    if (!aliases.some((alias) => headers.includes(alias))) headers.push(required)
  }
  sheet.getRange(1, 1, 1, headers.length).setValues([headers])
  return headers
}

function safeCellValue_(value) {
  const text = String(value)
  return /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text
}

function jsonResponse_(body) {
  return ContentService
    .createTextOutput(JSON.stringify(body))
    .setMimeType(ContentService.MimeType.JSON)
}

function testCraftozaEmail() {
  const recipientEmail = 'gs8901346287@gmail.com'
  Logger.log(`Remaining daily email quota: ${MailApp.getRemainingDailyQuota()}`)
  MailApp.sendEmail({
    to: recipientEmail,
    subject: 'Craftoza email notification test',
    body: 'Test email from your Craftoza Google Apps Script.',
  })
  Logger.log(`Test email sent to ${recipientEmail}`)
}
