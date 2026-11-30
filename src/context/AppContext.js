import { createContext, useContext } from 'react'

/** @typedef {import('./appReducer.contract.js').AppState} AppState */

/** @type {import('react').Context<AppState | null>} */
export const AppStateContext = createContext(null)

/** @type {import('react').Context<import('react').Dispatch<import('./appReducer.contract.js').AppAction> | null>} */
export const AppDispatchContext = createContext(null)

/** @returns {AppState} */
export function useAppState() {
  const state = useContext(AppStateContext)
  if (state === null) throw new Error('useAppState must be used inside <AppProvider>')
  return state
}

/** @returns {import('react').Dispatch<import('./appReducer.contract.js').AppAction>} */
export function useAppDispatch() {
  const dispatch = useContext(AppDispatchContext)
  if (dispatch === null) throw new Error('useAppDispatch must be used inside <AppProvider>')
  return dispatch
}
