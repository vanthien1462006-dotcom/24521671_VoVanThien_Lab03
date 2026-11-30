import { useAppDispatch } from '../context/AppContext.js'
import styles from './ThemeToggle.module.css'

export function ThemeToggle() {
  const dispatch = useAppDispatch()

  return (
    <button className={styles.toggle} type="button" onClick={() => dispatch({ type: 'TOGGLE_THEME' })}>
      Toggle color theme
    </button>
  )
}
