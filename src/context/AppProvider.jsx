import { useEffect, useReducer } from 'react'
import { appReducer, initialAppState } from './appReducer.js'
import { AppDispatchContext, AppStateContext } from './AppContext.js'

/**
 * @param {{ children: import('react').ReactNode, initialState?: import('./appReducer.contract.js').AppState }} props
 */
export function AppProvider({ children, initialState = initialAppState }) {
  const [state, dispatch] = useReducer(appReducer, initialState)

  useEffect(() => {
    document.documentElement.dataset.theme = state.theme
  }, [state.theme])

  return (
    <AppStateContext.Provider value={state}>
      <AppDispatchContext.Provider value={dispatch}>{children}</AppDispatchContext.Provider>
    </AppStateContext.Provider>
  )
}
