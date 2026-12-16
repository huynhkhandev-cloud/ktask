import type { PresenceUserDto } from '@ktask/contracts'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { io, type Socket } from 'socket.io-client'
import { notificationKeys } from '../api/notifications-api'

let sharedSocket: Socket | null = null
let activeSocketWorkspaceId: string | null = null
const presenceByProject = new Map<string, PresenceUserDto[]>()
const presenceListeners = new Set<() => void>()

function notifyPresence() {
  for (const listener of presenceListeners) listener()
}

function subscribePresence(listener: () => void) {
  presenceListeners.add(listener)
  return () => {
    presenceListeners.delete(listener)
  }
}

const EMPTY_PRESENCE: PresenceUserDto[] = []

/** Connects the session-authenticated Socket.IO channel and invalidates affected React Query caches. */
export function useRealtime(workspaceId: string | null, enabled: boolean) {
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!enabled || !workspaceId || import.meta.env.MODE === 'test') return

    const socket = io('/', {
      path: '/socket.io',
      withCredentials: true,
      transports: ['websocket', 'polling'],
      auth: { workspaceId },
    })
    sharedSocket = socket
    activeSocketWorkspaceId = workspaceId

    const invalidateAll = () => {
      void queryClient.invalidateQueries({ queryKey: [workspaceId] })
    }

    socket.on('connect', invalidateAll)
    socket.on('notification.received', () => {
      void queryClient.invalidateQueries({
        queryKey: notificationKeys.all(workspaceId),
      })
    })
    socket.on('work_item.activity', () => {
      void queryClient.invalidateQueries({ queryKey: [workspaceId, 'work-items'] })
      void queryClient.invalidateQueries({ queryKey: [workspaceId, 'collaboration'] })
    })
    socket.on('work_item.comment_changed', () => {
      void queryClient.invalidateQueries({ queryKey: [workspaceId, 'collaboration'] })
    })
    socket.on('work_item.deleted', () => {
      void queryClient.invalidateQueries({ queryKey: [workspaceId, 'work-items'] })
    })
    socket.on('project.activity', () => {
      void queryClient.invalidateQueries({ queryKey: [workspaceId, 'projects'] })
    })
    socket.on(
      'presence.changed',
      (payload: { projectId: string; users: PresenceUserDto[] }) => {
        presenceByProject.set(payload.projectId, payload.users)
        notifyPresence()
      },
    )

    return () => {
      socket.disconnect()
      if (sharedSocket === socket) {
        sharedSocket = null
        activeSocketWorkspaceId = null
      }
      presenceByProject.clear()
      notifyPresence()
    }
  }, [workspaceId, enabled, queryClient])
}

/** Joins a project Socket.IO room and returns live online users viewing that project. */
export function useProjectPresence(
  projectId: string | undefined,
  workspaceId: string | null,
): PresenceUserDto[] {
  const [, setJoinTick] = useState(0)

  useEffect(() => {
    if (!projectId || !workspaceId || !sharedSocket) return
    const socket = sharedSocket
    const join = () => {
      socket.emit(
        'project:join',
        { projectId, workspaceId: activeSocketWorkspaceId ?? workspaceId },
        (res?: { ok?: boolean; presence?: PresenceUserDto[] }) => {
          if (res?.ok && res.presence) {
            presenceByProject.set(projectId, res.presence)
            notifyPresence()
            setJoinTick((n) => n + 1)
          }
        },
      )
    }

    if (socket.connected) join()
    socket.on('connect', join)
    return () => {
      socket.off('connect', join)
      socket.emit('project:leave', { projectId })
    }
  }, [projectId, workspaceId])

  return useSyncExternalStore(
    subscribePresence,
    () => (projectId ? (presenceByProject.get(projectId) ?? EMPTY_PRESENCE) : EMPTY_PRESENCE),
    () => EMPTY_PRESENCE,
  )
}
