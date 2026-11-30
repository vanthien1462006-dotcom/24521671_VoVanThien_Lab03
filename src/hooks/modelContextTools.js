export function resolveModelContext(doc = globalThis.document, nav = globalThis.navigator) {
  return doc?.modelContext || nav?.modelContext || null
}

export function registerToolWithLifecycle(modelContext, tool, { onError = () => {} } = {}) {
  const controller = new AbortController()
  let registration
  try {
    registration = Promise.resolve(modelContext.registerTool(tool, { signal: controller.signal })).catch((error) => {
      if (!controller.signal.aborted) onError(error)
    })
  } catch (error) {
    onError(error)
    registration = Promise.resolve()
  }
  modelContext.waitForToolsUntil?.(registration)
  return () => controller.abort()
}
