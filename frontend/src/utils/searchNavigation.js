export function suggestionAction(event, index, count) {
  const { key, altKey, ctrlKey, metaKey, shiftKey, nativeEvent } = event
  if (nativeEvent?.isComposing || altKey || ctrlKey || metaKey || shiftKey) return null
  if (key === 'Escape') return { type: 'close' }
  if (key !== 'ArrowDown' && key !== 'ArrowUp') {
    return key === 'Enter' && index >= 0 && index < count ? { type: 'select' } : null
  }

  // An empty list can still open while the product request is pending.
  if (!count) return { type: 'move', index: -1 }
  if (key === 'ArrowDown') return { type: 'move', index: (index + 1) % count }
  return { type: 'move', index: index <= 0 ? count - 1 : index - 1 }
}
