// Names customers can give a saved address. "Other" lets them type their own.
export const ADDRESS_LABELS = ['Home', 'Office', 'Other']
export const LABEL_MAX = 30

// Which of the buttons a saved name belongs to; '' when the address has no name yet.
export function labelChoice(label) {
  const text = (label || '').trim()
  if (!text) return ''
  return ADDRESS_LABELS.find((name) => name.toLowerCase() === text.toLowerCase()) || 'Other'
}

export const addressTitle = (address) => address.label?.trim() || address.address_line1 || address.recipient_name
