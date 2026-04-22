'use client'
import { useEffect, useState } from 'react'
import api from '@/lib/api'
import { Team, User } from '@/lib/types'
import { useAuth } from '@/store/auth'
import toast from 'react-hot-toast'

export default function TeamsPage() {
  const [teams, setTeams] = useState<Team[]>([])
  const [allUsers, setAllUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [form, setForm] = useState({ name: '', description: '' })
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin'

  useEffect(() => {
    Promise.all([
      api.get('/teams').then((r) => {
        setTeams(r.data.data)
        if (r.data.data.length > 0) setExpanded(r.data.data[0]._id)
      }),
      isAdmin ? api.get('/users').then((r) => setAllUsers(r.data.data)) : Promise.resolve(),
    ]).finally(() => setLoading(false))
  }, [isAdmin])

  const createTeam = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const { data } = await api.post('/teams', form)
      setTeams((p) => [data.data, ...p])
      setForm({ name: '', description: '' })
      setCreating(false)
      setExpanded(data.data._id)
      toast.success('Team created')
    } catch {
      toast.error('Failed to create team')
    }
  }

  const addMember = async (teamId: string, userId: string) => {
    try {
      const { data } = await api.post(`/teams/${teamId}/members`, { userId })
      setTeams((p) => p.map((t) => (t._id === teamId ? data.data : t)))
      toast.success('Member added')
    } catch {
      toast.error('Failed to add member')
    }
  }

  const removeMember = async (teamId: string, userId: string) => {
    if (!confirm('Remove this member from the team?')) return
    try {
      await api.delete(`/teams/${teamId}/members/${userId}`)
      setTeams((p) =>
        p.map((t) =>
          t._id === teamId ? { ...t, members: t.members.filter((m) => m._id !== userId) } : t
        )
      )
      toast.success('Member removed')
    } catch {
      toast.error('Failed to remove member')
    }
  }

  const deleteTeam = async (teamId: string) => {
    if (!confirm('Delete this team? Tasks will not be deleted.')) return
    try {
      await api.delete(`/teams/${teamId}`)
      setTeams((p) => p.filter((t) => t._id !== teamId))
      toast.success('Team deleted')
    } catch {
      toast.error('Failed to delete team')
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-32 bg-gray-200 rounded animate-pulse" />
        {[1, 2].map((i) => <div key={i} className="h-48 bg-gray-100 rounded-xl animate-pulse" />)}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Teams</h1>
          <p className="text-gray-500 text-sm mt-0.5">{teams.length} teams</p>
        </div>
        {isAdmin && (
          <button
            onClick={() => setCreating(true)}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
          >
            <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
              <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            New team
          </button>
        )}
      </div>

      {/* Create form */}
      {creating && (
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h2 className="font-semibold text-gray-900 mb-4">New team</h2>
          <form onSubmit={createTeam} className="space-y-3">
            <input
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Team name *"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              required
            />
            <input
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Description (optional)"
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            />
            <div className="flex gap-2">
              <button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium">
                Create
              </button>
              <button type="button" onClick={() => setCreating(false)} className="border border-gray-300 px-4 py-2 rounded-lg text-sm hover:bg-gray-50">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Teams list */}
      {teams.length === 0 ? (
        <div className="text-center py-20 text-gray-400">
          <svg width="40" height="40" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24" className="mx-auto mb-3">
            <path strokeLinecap="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
          <p>No teams yet{isAdmin ? ' — create one above' : ''}</p>
        </div>
      ) : (
        teams.map((team) => {
          const isOpen = expanded === team._id
          const nonMembers = allUsers.filter((u) => !team.members.some((m) => m._id === u._id))

          return (
            <div key={team._id} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              {/* Team header */}
              <div
                className="flex items-center justify-between px-5 py-4 cursor-pointer hover:bg-gray-50"
                onClick={() => setExpanded(isOpen ? null : team._id)}
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 bg-blue-100 rounded-lg flex items-center justify-center">
                    <svg width="16" height="16" fill="none" stroke="#3b82f6" strokeWidth="1.75" viewBox="0 0 24 24">
                      <path strokeLinecap="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                  </div>
                  <div>
                    <h2 className="font-semibold text-gray-900">{team.name}</h2>
                    {team.description && <p className="text-xs text-gray-400">{team.description}</p>}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-gray-400 font-medium">{team.members.length} members</span>
                  <svg
                    width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"
                    className={`transition-transform text-gray-400 ${isOpen ? 'rotate-180' : ''}`}
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </div>
              </div>

              {/* Expanded */}
              {isOpen && (
                <div className="border-t border-gray-100 px-5 py-4 space-y-2">
                  {team.members.map((member) => (
                    <div key={member._id} className="flex items-center justify-between py-1.5">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-400 to-indigo-500 flex items-center justify-center text-white text-xs font-bold">
                          {member.name.charAt(0)}
                        </div>
                        <div>
                          <p className="text-sm font-medium text-gray-900">{member.name}</p>
                          <p className="text-xs text-gray-400">{member.email}</p>
                        </div>
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${member.role === 'admin' ? 'bg-purple-100 text-purple-700' : 'bg-gray-100 text-gray-500'}`}>
                          {member.role}
                        </span>
                      </div>
                      {isAdmin && member._id !== user?._id && (
                        <button
                          onClick={() => removeMember(team._id, member._id)}
                          className="text-gray-300 hover:text-red-500 transition-colors p-1"
                          title="Remove member"
                        >
                          <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                            <path strokeLinecap="round" d="M13 7a4 4 0 11-8 0 4 4 0 018 0zM9 14a6 6 0 00-6 6v1h12v-1a6 6 0 00-6-6zM21 12h-6" />
                          </svg>
                        </button>
                      )}
                    </div>
                  ))}

                  {/* Add members */}
                  {isAdmin && nonMembers.length > 0 && (
                    <div className="pt-3 border-t border-gray-100">
                      <p className="text-xs text-gray-400 mb-2 font-medium">Add members</p>
                      <div className="flex flex-wrap gap-2">
                        {nonMembers.map((u) => (
                          <button
                            key={u._id}
                            onClick={() => addMember(team._id, u._id)}
                            className="flex items-center gap-1.5 text-xs border border-gray-200 rounded-lg px-2.5 py-1.5 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700 transition-colors"
                          >
                            <svg width="10" height="10" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                              <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                            </svg>
                            {u.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Admin actions */}
                  {isAdmin && (
                    <div className="pt-3 border-t border-gray-100 flex justify-end">
                      <button
                        onClick={() => deleteTeam(team._id)}
                        className="text-xs text-red-400 hover:text-red-600 transition-colors"
                      >
                        Delete team
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })
      )}
    </div>
  )
}
