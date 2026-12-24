export type View = 'feed' | 'streak'

const DEFAULT_VIEW: View = 'feed'

function isView(name: string): name is View {
  return name === 'feed' || name === 'streak'
}

/**
 * Maps `location.hash` to a view. Anything unknown, including an empty hash,
 * shows the feed. Names are compared by equality, so `__proto__` is just unknown.
 */
export function resolveView(hash: string): View {
  const name = hash.replace(/^#\/?/, '').toLowerCase()
  return isView(name) ? name : DEFAULT_VIEW
}
