export type Role = 'admin' | 'user'
export type TaskStatus = 'todo' | 'in_progress' | 'done'
export type TaskPriority = 'low' | 'medium' | 'high'

export interface User {
  _id: string
  name: string
  email: string
  role: Role
  avatar?: string
  teams: string[]
  createdAt?: string
}

export interface Team {
  _id: string
  name: string
  description?: string
  members: User[]
  createdBy: User
  createdAt: string
}

export interface Task {
  _id: string
  title: string
  description?: string
  status: TaskStatus
  priority: TaskPriority
  assignedTo?: User
  team: { _id: string; name: string }
  createdBy: User
  dueDate?: string
  tags: string[]
  createdAt: string
  updatedAt: string
}

export interface DashboardStats {
  statusStats: { _id: TaskStatus; count: number }[]
  priorityStats: { _id: TaskPriority; count: number }[]
  userStats: {
    _id: string
    name: string
    email: string
    todo: number
    in_progress: number
    done: number
    total: number
  }[]
  recentTasks: Task[]
}
