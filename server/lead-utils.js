export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export function requiredText(value, field, maxLength) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maxLength) {
    throw new HttpError(400, `${field} is required and must be at most ${maxLength} characters.`)
  }
  return value.trim()
}

export function validateSelections(value, service) {
  if (value === undefined) value = {}
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new HttpError(400, 'Project selections must be an object.')
  }

  const groups = new Map(service.selectionGroups.map((group) => [group.id, group]))
  if (Object.keys(value).some((key) => !groups.has(key))) {
    throw new HttpError(400, 'One or more project selections are not valid for this service.')
  }

  const selections = {}
  for (const group of service.selectionGroups) {
    const selected = value[group.id]
    const conditionSatisfied = group.requiredWhen
      && value[group.requiredWhen.groupId] === group.requiredWhen.value
    const isAvailable = !group.requiredWhen || conditionSatisfied
    const isRequired = Boolean(group.required || conditionSatisfied)
    const allowed = new Set(group.options.map((option) => option.value))

    if (!isAvailable && selected !== undefined) {
      throw new HttpError(400, 'One or more project selections are not valid for this service.')
    }

    if (group.type === 'multi') {
      if (selected !== undefined && (!Array.isArray(selected) || selected.some((item) => typeof item !== 'string' || !allowed.has(item)))) {
        throw new HttpError(400, `Choose valid options for "${group.label}".`)
      }
      const uniqueSelections = [...new Set(selected || [])]
      if (isRequired && uniqueSelections.length === 0) {
        throw new HttpError(400, `Please select at least one option for "${group.label}".`)
      }
      if (uniqueSelections.length) selections[group.id] = uniqueSelections
      continue
    }

    if (selected !== undefined && (typeof selected !== 'string' || !allowed.has(selected))) {
      throw new HttpError(400, `Choose a valid option for "${group.label}".`)
    }
    if (isRequired && selected === undefined) {
      throw new HttpError(400, `Please choose an option for "${group.label}".`)
    }
    if (selected !== undefined) selections[group.id] = selected
  }

  return selections
}

function selectedOptionLabel(service, groupId, selected = null) {
  const group = service.selectionGroups.find((item) => item.id === groupId)
  if (!group || !selected) return ''
  const values = Array.isArray(selected) ? selected : [selected]
  return values
    .map((value) => group.options.find((option) => option.value === value)?.label)
    .filter(Boolean)
    .join(', ')
}

export function createSheetLead(lead, service, selections, token) {
  const requirements = Object.fromEntries(service.selectionGroups.flatMap((group) => {
    const label = selectedOptionLabel(service, group.id, selections[group.id])
    return label ? [[group.label, label]] : []
  }))
  const projectTypeGroup = ['projectType', 'assetType', 'productType', 'videoFormat', 'designType', 'websiteType', 'appType', 'marketingGoal']
    .find((groupId) => selections[groupId])
  const platformGroup = ['technology', 'platform', 'storePlatform']
    .find((groupId) => selections[groupId])

  return {
    token,
    submittedAt: lead.createdAt,
    leadId: lead.id,
    name: lead.name,
    whatsapp: lead.whatsapp,
    service: service.title,
    workType: selectedOptionLabel(service, 'workType', selections.workType),
    projectType: selectedOptionLabel(service, projectTypeGroup, selections[projectTypeGroup]),
    technologyPlatform: selectedOptionLabel(service, platformGroup, selections[platformGroup]),
    requirements,
    budget: lead.budget,
    projectDetails: lead.message,
    authorization: selectedOptionLabel(service, 'authorization', selections.authorization),
    status: 'New',
  }
}
