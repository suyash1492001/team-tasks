'use client'
import { useEffect, useState, useCallback } from 'react'
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd'
import toast from 'react-hot-toast'
import api from '@/lib/api'
import { Task, TaskStatus, Team } from '@/lib/types'
import { useAuth } from '@/store/auth'
import { useSocket } from '@/hooks/useSocket'
import TaskModal from '@/components/TaskModal'

const COLUMNS: { id: TaskStatus; label: string; color: string; dot: string }[] = [
  { id: 'todo', label: 'To Do', color: 'bg-indigo-500', dot: 'bg-indigo-400' },
  { id: 'in_progress', label: 'In Progress', color: 'bg-amber-500', dot: 'bg-amber-400' },
  { id: 'done', label: 'Done', color: 'bg-emerald-500', dot: 'bg-emerald-400' },
]

const PRIORITY_STYLE: Record<string, string> = {
  low: 'bg-gray-100 text-gray-500',
  medium: 'bg-amber-100 text-amber-700',
  high: 'bg-red-100 text-red-700',
}

function TaskCard({ task, index, onClick }: { task: Task; index: number; onClick: () => void }) {
  return (
    <Draggable draggableId={task._id} index={index}>
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          onClick={onClick}
          className={`bg-white border border-gray-200 rounded-xl p-3.5 cursor-pointer select-none transition-all ${
            snapshot.isDragging
              ? 'shadow-xl border-blue-300 rotate-1 scale-105'
              : 'hover:shadow-md hover:border-gray-300'
          }`}
        >
          {/* Priority badge */}
          <div className="flex items-start justify-between gap-2 mb-2">
            <p className="text-sm font-medium text-gray-900 leading-snug">{task.title}</p>
            <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded capitalize flex-shrink-0 ${PRIORITY_STYLE[task.priority]}`}>
              {task.priority}
            </span>
          </div>

          {task.description && (
            <p className="text-xs text-gray-400 mb-2.5 line-clamp-2 leading-relaxed">{task.description}</p>
          )}

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 flex-wrap">
              {task.tags.slice(0, 2).map((tag) => (
                <span key={tag} className="text-[10px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded">
                  #{tag}
                </span>
              ))}
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              {task.dueDate && (
                <span className="text-[10px] text-gray-400 flex items-center gap-0.5">
                  <svg width="10" height="10" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                    <line x1="16" y1="2" x2="16" y2="6" />
                    <line x1="8" y1="2" x2="8" y2="6" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                  </svg>
                  {new Date(task.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                </span>
              )}
              {task.assignedTo && (
                <div
                  className="w-5 h-5 rounded-full bg-blue-500 flex items-center justify-center text-white text-[9px] font-bold"
                  title={task.assignedTo.name}
                >
                  {task.assignedTo.name.charAt(0)}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </Draggable>
  )
}

export default function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [teams, setTeams] = useState<Team[]>([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editTask, setEditTask] = useState<Task | null>(null)
  const [filterTeam, setFilterTeam] = useState('')
  const { user } = useAuth()

  const teamIds = teams.map((t) => t._id)

  const fetchTasks = useCallback(async () => {
    const params = filterTeam ? `?teamId=${filterTeam}` : ''
    try {
      const { data } = await api.get(`/tasks${params}`)
      setTasks(data.data.tasks)
    } catch {}
  }, [filterTeam])

  useEffect(() => {
    Promise.all([
      api.get('/teams').then((r) => setTeams(r.data.data)),
      api.get('/tasks').then((r) => setTasks(r.data.data.tasks)),
    ]).finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (!loading) fetchTasks()
  }, [filterTeam]) // eslint-disable-line

  useSocket(teamIds, (event, data) => {
    type SocketPayload = { task?: Task; id?: string; newStatus?: string; oldStatus?: string }
    const d = data as SocketPayload
    if (event === 'task:created' && d.task) {
      setTasks((p) => [d.task!, ...p])
      toast.success(`New task: "${d.task!.title}"`, { icon: '✨' })
    }
    if ((event === 'task:updated' || event === 'task:statusChanged') && d.task) {
      setTasks((p) => p.map((t) => (t._id === d.task!._id ? d.task! : t)))
      if (event === 'task:statusChanged') {
        const label = d.newStatus?.replace('_', ' ')
        toast(`Moved to ${label}`, { icon: '🔄' })
      }
    }
    if (event === 'task:deleted' && d.id) {
      setTasks((p) => p.filter((t) => t._id !== d.id))
    }
  })

  const onDragEnd = async (result: DropResult) => {
    const { draggableId, destination, source } = result
    if (!destination || destination.droppableId === source.droppableId) return
    const newStatus = destination.droppableId as TaskStatus
    const task = tasks.find((t) => t._id === draggableId)
    if (!task) return

    // Optimistic update
    setTasks((p) => p.map((t) => (t._id === draggableId ? { ...t, status: newStatus } : t)))

    try {
      await api.put(`/tasks/${draggableId}`, {
        title: task.title,
        description: task.description,
        status: newStatus,
        priority: task.priority,
        team: task.team._id,
        assignedTo: task.assignedTo?._id,
        dueDate: task.dueDate,
        tags: task.tags,
      })
    } catch {
      toast.error('Failed to update status')
      fetchTasks() // Revert on failure
    }
  }

  const openCreate = () => { setEditTask(null); setModalOpen(true) }
  const openEdit = (task: Task) => { setEditTask(task); setModalOpen(true) }

  const tasksByStatus = (status: TaskStatus) => tasks.filter((t) => t.status === status)

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div className="h-8 w-32 bg-gray-200 rounded animate-pulse" />
          <div className="h-9 w-28 bg-gray-200 rounded-lg animate-pulse" />
        </div>
        <div className="grid grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => <div key={i} className="h-96 bg-gray-100 rounded-xl animate-pulse" />)}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Tasks</h1>
          <p className="text-gray-500 text-sm mt-0.5">{tasks.length} tasks · drag to update status</p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={filterTeam}
            onChange={(e) => setFilterTeam(e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
          >
            <option value="">All teams</option>
            {teams.map((t) => (
              <option key={t._id} value={t._id}>{t.name}</option>
            ))}
          </select>
          <button
            onClick={openCreate}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
          >
            <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            New task
          </button>
        </div>
      </div>

      {/* Kanban */}
      <DragDropContext onDragEnd={onDragEnd}>
        <div className="grid grid-cols-3 gap-5">
          {COLUMNS.map((col) => {
            const colTasks = tasksByStatus(col.id)
            return (
              <div key={col.id} className="flex flex-col bg-gray-100/60 rounded-xl min-h-96">
                {/* Column header */}
                <div className="flex items-center gap-2 px-4 py-3">
                  <span className={`w-2 h-2 rounded-full ${col.dot}`} />
                  <span className="text-sm font-semibold text-gray-700">{col.label}</span>
                  <span className="ml-auto text-xs bg-white border border-gray-200 text-gray-500 rounded-full px-2 py-0.5 font-medium">
                    {colTasks.length}
                  </span>
                </div>

                {/* Drop zone */}
                <Droppable droppableId={col.id}>
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className={`flex-1 px-3 pb-3 space-y-2 transition-colors rounded-b-xl min-h-16 ${
                        snapshot.isDraggingOver ? 'bg-blue-50' : ''
                      }`}
                    >
                      {colTasks.map((task, i) => (
                        <TaskCard key={task._id} task={task} index={i} onClick={() => openEdit(task)} />
                      ))}
                      {provided.placeholder}
                      {colTasks.length === 0 && !snapshot.isDraggingOver && (
                        <div className="flex flex-col items-center justify-center py-10 text-gray-300">
                          <svg width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24" className="mb-2">
                            <path strokeLinecap="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                          </svg>
                          <p className="text-xs">No tasks</p>
                        </div>
                      )}
                    </div>
                  )}
                </Droppable>
              </div>
            )
          })}
        </div>
      </DragDropContext>

      {/* Modal */}
      {modalOpen && (
        <TaskModal
          task={editTask}
          teams={teams}
          onClose={() => setModalOpen(false)}
          onSaved={(saved) => {
            if (editTask) setTasks((p) => p.map((t) => (t._id === saved._id ? saved : t)))
            else setTasks((p) => [saved, ...p])
            setModalOpen(false)
          }}
          onDeleted={(id) => {
            setTasks((p) => p.filter((t) => t._id !== id))
            setModalOpen(false)
          }}
          isAdmin={user?.role === 'admin'}
        />
      )}
    </div>
  )
}
