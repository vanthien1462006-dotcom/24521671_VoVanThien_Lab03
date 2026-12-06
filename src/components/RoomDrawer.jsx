import { useId, useState } from 'react'
import styles from './RoomDrawer.module.css'

/**
 * Room switcher. A toggle button (`aria-expanded`, `aria-controls`) shows or hides a `<nav>` list of rooms
 * while the container is narrow; the stylesheet keeps the list always visible at 600px of container width
 * or more. The open flag is local state. The active room carries `aria-current`.
 * @param {import('../data/chatRooms.contract.js').RoomDrawerProps} props
 */
export function RoomDrawer({ rooms, activeRoom, onSelect }) {
  const [open, setOpen] = useState(false)
  const navId = useId()
  const active = rooms.find((room) => room.id === activeRoom)

  function handleSelect(roomId) {
    onSelect(roomId)
    setOpen(false)
  }

  return (
    <>
      <button
        type="button"
        className={styles.toggle}
        aria-expanded={open}
        aria-controls={navId}
        onClick={() => setOpen((value) => !value)}
      >
        Rooms{active ? `: ${active.label}` : ''}
      </button>
      <nav
        id={navId}
        className={styles.list}
        data-open={open}
        aria-label="Chat rooms"
        onKeyDown={(event) => {
          if (event.key === 'Escape' && open) setOpen(false)
        }}
      >
        <ul className={styles.items}>
          {rooms.map((room) => (
            <li key={room.id}>
              <button
                type="button"
                className={styles.room}
                aria-current={room.id === activeRoom ? 'true' : undefined}
                onClick={() => handleSelect(room.id)}
              >
                {room.label}
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </>
  )
}
