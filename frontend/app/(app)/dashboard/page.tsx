'use client'
import { useEffect, useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import api from '@/lib/api'
import { DashboardStats, TaskStatus } from '@/lib/types'
import { useAuth } from '@/store/auth'

const STATUS_CONFIG: Record<TaskStatus, { label: string; color: string; bg: string; icon: string }> = {
  todo: { label: 'To Do', color: '#6366f1', bg: 'bg-indigo-50', icon: '○' },
  in_progress: { label: 'In Progress', color: '#f59e0b', bg: 'bg-amber-50', icon: '◑' },
  done: { label: 'Done', color: '#10b981', bg: 'bg-emerald-50', icon: '●' },
}

function StatCard({ status, count }: { status: TaskStatus; count: number }) {
  const cfg = STATUS_CONFIG[status]
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <div className={`inline-flex items-center justify-center w-9 h-9 ${cfg.bg} rounded-lg mb-3`}>
        <span style={{ color: cfg.color, fontSize: 18 }}>{cfg.icon}</span>
      </div>
      <p className="text-3xl font-bold text-gray-900">{count}</p>
      <p className="text-sm text-gray-500 mt-0.5">{cfg.label}</p>
    </div>
  )
}

function SkeletonCard() {
  return <div className="h-32 bg-gray-100 rounded-xl animate-pulse" />
}

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [loading, setLoading] = useState(true)
  const { user } = useAuth()

  useEffect(() => {
    api.get('/tasks/dashboard')
      .then((r) => setStats(r.data.data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const statusMap = Object.fromEntries(
    (stats?.statusStats ?? []).map((s) => [s._id, s.count])
  ) as Record<TaskStatus, number>

  const total = Object.values(statusMap).reduce((a, b) => a + b, 0)

  return (
    <div className="space-y-7">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          Good morning, {user?.name?.split(' ')[0]} 👋
        </h1>
        <p className="text-gray-500 text-sm mt-1">
          {loading ? '...' : `${total} tasks across all your teams`}
        </p>
      </div>

      {/* Status cards */}
      <div className="grid grid-cols-3 gap-4">
        {loading
          ? [1, 2, 3].map((i) => <SkeletonCard key={i} />)
          : (['todo', 'in_progress', 'done'] as TaskStatus[]).map((s) => (
              <StatCard key={s} status={s} count={statusMap[s] ?? 0} />
            ))}
      </div>

      <div className="grid grid-cols-5 gap-6">
        {/* Tasks per user bar chart */}
        <div className="col-span-3 bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="font-semibold text-gray-900 mb-4">Tasks per team member</h2>
          {loading ? (
            <div className="h-52 bg-gray-100 rounded-lg animate-pulse" />
          ) : stats?.userStats.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-gray-400 text-sm">
              No assigned tasks yet
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={210}>
              <BarChart data={stats?.userStats} margin={{ left: -20, right: 10 }}>
                <XAxis dataKey="name" tick={{ fontSize: 11 }} tickFormatter={(v) => v.split(' ')[0]} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e5e7eb' }}
                />
                <Bar dataKey="done" stackId="a" fill="#10b981" name="Done" />
                <Bar dataKey="in_progress" stackId="a" fill="#f59e0b" name="In Progress" />
                <Bar dataKey="todo" stackId="a" fill="#6366f1" name="To Do" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Recent activity */}
        <div className="col-span-2 bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="font-semibold text-gray-900 mb-4">Recent activity</h2>
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-10 bg-gray-100 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {stats?.recentTasks.map((task) => {
                const cfg = STATUS_CONFIG[task.status]
                return (
                  <div key={task._id} className="flex items-start gap-2.5">
                    <span
                      className="mt-0.5 text-[10px] font-semibold px-2 py-0.5 rounded-full flex-shrink-0"
                      style={{
                        background: cfg.color + '18',
                        color: cfg.color,
                      }}
                    >
                      {cfg.label}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm text-gray-800 font-medium leading-tight truncate">
                        {task.title}
                      </p>
                      <p className="text-xs text-gray-400 mt-0.5">{task.team?.name}</p>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* Priority breakdown */}
      {!loading && (stats?.priorityStats.length ?? 0) > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="font-semibold text-gray-900 mb-4">Priority breakdown</h2>
          <div className="flex gap-6">
            {stats?.priorityStats.map((p) => (
              <div key={p._id} className="flex items-center gap-2">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    p._id === 'high' ? 'bg-red-500' : p._id === 'medium' ? 'bg-amber-500' : 'bg-gray-300'
                  }`}
                />
                <span className="text-sm capitalize text-gray-600 font-medium">{p._id}</span>
                <span className="text-sm text-gray-400">{p.count}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
