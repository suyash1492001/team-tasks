'use client'
import { useEffect, useRef } from 'react'
import { io, Socket } from 'socket.io-client'

type EventHandler = (event: string, data: unknown) => void

export function useSocket(teamIds: string[], onEvent: EventHandler) {
  const socketRef = useRef<Socket | null>(null)
  const onEventRef = useRef(onEvent)
  onEventRef.current = onEvent

  useEffect(() => {
    if (!teamIds.length) return

    const socket = io(process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:5000', {
      transports: ['websocket'],
    })
    socketRef.current = socket

    teamIds.forEach((id) => socket.emit('join:team', id))

    const events = ['task:created', 'task:updated', 'task:statusChanged', 'task:deleted']
    events.forEach((evt) => {
      socket.on(evt, (data: unknown) => onEventRef.current(evt, data))
    })

    return () => {
      teamIds.forEach((id) => socket.emit('leave:team', id))
      socket.disconnect()
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teamIds.join(',')])

  return socketRef.current
}
