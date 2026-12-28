'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import {
  Warehouse, Loader2, LogOut, Upload, ClipboardList,
  BarChart3, Package, TrendingUp, ArrowRight, Shield, RefreshCw
} from 'lucide-react'

type Usuario = { cedula: string; nombre: string; rol: string; is_privileged: boolean }
const SESSION_KEY = 'almacen_usuario'

export default function AlmacenPage() {
  const router   = useRouter()
  const [cedula,   setCedula]   = useState('')
  const [loading,  setLoading]  = useState(false)
  const [error,    setError]    = useState('')
  const [usuario,  setUsuario]  = useState<Usuario | null>(null)
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    try {
      const s = localStorage.getItem(SESSION_KEY)
      if (s) setUsuario(JSON.parse(s))
    } catch { /* noop */ }
    setChecking(false)
  }, [])

  async function login(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true); setError('')
    try {
      const res  = await fetch('/api/almacen/auth', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cedula: cedula.trim() }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.error || 'Acceso denegado'); return }
      localStorage.setItem(SESSION_KEY, JSON.stringify(data.usuario))
      setUsuario(data.usuario)
    } catch { setError('Error de conexión') }
    finally { setLoading(false) }
  }

  function salir() { localStorage.removeItem(SESSION_KEY); setUsuario(null); setCedula('') }

  if (checking) return (
    <div className="min-h-screen flex items-center justify-center bg-white">
      <Loader2 size={32} className="animate-spin text-amber-500" />
    </div>
  )

  /* ── LOGIN ── */
  if (!usuario) return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-gray-50">
      <div className="w-full max-w-sm px-6">

        {/* Logo */}
        <div className="flex flex-col items-center mb-10">
          <div className="w-20 h-20 rounded-2xl flex items-center justify-center mb-4"
            style={{ background: 'linear-gradient(135deg,#b45309,#d97706)', boxShadow: '0 8px 24px rgba(217,119,6,0.3)' }}>
            <Warehouse size={40} className="text-white" strokeWidth={1.5} />
          </div>
          <h1 className="text-3xl font-black text-gray-900 tracking-tight">ALMACÉN</h1>
          <p className="text-sm text-gray-500 mt-1">Control de inventario y existencias</p>
        </div>

        {/* Card login */}
        <div className="bg-white rounded-2xl p-8 shadow-lg border border-gray-200">
          <div className="flex items-center gap-2 mb-6">
            <Shield size={16} className="text-amber-500" />
            <p className="text-sm font-semibold text-gray-600">Acceso con cédula</p>
          </div>

          <form onSubmit={login} className="flex flex-col gap-4">
            <div>
              <label className="text-sm font-bold text-gray-700 block mb-2">Número de cédula</label>
              <input
                type="text" inputMode="numeric" required autoFocus
                placeholder="Ej: 1234567890"
                value={cedula} onChange={e => { setCedula(e.target.value); setError('') }}
                className="w-full rounded-xl px-4 py-4 text-xl font-mono font-bold border-2 focus:outline-none transition-all text-gray-900 bg-gray-50"
                style={{ borderColor: error ? '#ef4444' : '#e5e7eb' }}
                onFocus={e => { if (!error) e.target.style.borderColor = '#d97706' }}
                onBlur={e => { if (!error) e.target.style.borderColor = '#e5e7eb' }}
              />
            </div>

            {error && (
              <div className="flex items-center gap-2 text-sm px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-red-700 font-semibold">
                {error}
              </div>
            )}

            <button type="submit" disabled={loading || !cedula.trim()}
              className="w-full font-bold rounded-xl py-4 text-lg flex items-center justify-center gap-2 transition-all hover:brightness-110 disabled:opacity-40 mt-1 text-white"
              style={{ background: 'linear-gradient(135deg,#b45309,#d97706)', boxShadow: '0 4px 16px rgba(217,119,6,0.25)' }}>
              {loading ? <Loader2 size={20} className="animate-spin" /> : <ArrowRight size={20} />}
              {loading ? 'Verificando...' : 'Ingresar'}
            </button>
          </form>
        </div>

        <p className="text-center text-sm text-gray-400 mt-6">
          Acceso habilitado para todo el personal activo
        </p>
      </div>
    </main>
  )

  /* ── DASHBOARD ── */
  const allCards = [
    {
      title: 'Inventario',
      desc:  'Conteo físico de productos a ciegas',
      icon:  <ClipboardList size={32} strokeWidth={1.5} />,
      href:  '/almacen/inventario',
      accent:'#0369a1',
      bg:    '#eff6ff',
      border:'#bfdbfe',
      tag:   'CONTAR',
      privileged: false,
    },
    {
      title: 'Reconteo',
      desc:  'Verificar ítems con diferencia · Columna separada en informe',
      icon:  <RefreshCw size={32} strokeWidth={1.5} />,
      href:  '/almacen/reconteo',
      accent:'#c2410c',
      bg:    '#fff7ed',
      border:'#fed7aa',
      tag:   'VERIFICAR',
      privileged: false,
    },
    {
      title: 'Informe de Inventario',
      desc:  'Diferencias físico vs sistema · Ajuste de inventario',
      icon:  <BarChart3 size={32} strokeWidth={1.5} />,
      href:  '/almacen/informe',
      accent:'#047857',
      bg:    '#f0fdf4',
      border:'#bbf7d0',
      tag:   'ANALIZAR',
      privileged: true,
    },
    {
      title: 'Cargar Inventario',
      desc:  'Importar productos desde Excel ERP',
      icon:  <Upload size={32} strokeWidth={1.5} />,
      href:  '/almacen/carga',
      accent:'#b45309',
      bg:    '#fffbeb',
      border:'#fde68a',
      tag:   'IMPORTAR',
      privileged: true,
    },
  ]
  const cards = allCards.filter(c => !c.privileged || usuario.is_privileged)

  return (
    <main className="min-h-screen bg-gray-50">

      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{ background: 'linear-gradient(135deg,#b45309,#d97706)' }}>
            <Warehouse size={22} className="text-white" />
          </div>
          <div>
            <p className="font-black text-gray-900 text-base tracking-wide">ALMACÉN</p>
            <p className="text-xs text-gray-500">Gestión de inventario</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex flex-col items-end">
            <p className="text-sm font-bold text-gray-800">{usuario.nombre}</p>
            <span className="text-xs font-bold px-2 py-0.5 rounded-md text-amber-700 bg-amber-100">
              {usuario.rol.toUpperCase()}
            </span>
          </div>
          <button onClick={salir}
            className="flex items-center gap-1.5 text-sm px-3 py-2 rounded-lg border border-gray-200 text-gray-500 hover:border-red-200 hover:text-red-500 hover:bg-red-50 transition-all font-semibold">
            <LogOut size={14} /> Salir
          </button>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-6 py-10">

        {/* Hero */}
        <div className="mb-8">
          <h2 className="text-3xl font-black text-gray-900">
            Control de <span className="text-amber-600">Existencias</span>
          </h2>
          <p className="text-base text-gray-500 mt-2">
            Materia prima · Material de empaque · Productos manufacturados
          </p>
        </div>

        {/* Info strip */}
        <div className="rounded-xl px-5 py-4 mb-8 flex items-start gap-4 bg-amber-50 border border-amber-200">
          <Package size={22} className="text-amber-600 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-sm font-bold text-amber-900">Flujo de trabajo</p>
            <p className="text-sm mt-1 text-amber-700">
              1. Carga el Excel del ERP → 2. Personal realiza el conteo a ciegas → 3. Director revisa el informe de diferencias
            </p>
          </div>
          <TrendingUp size={18} className="text-amber-500 flex-shrink-0" />
        </div>

        {/* Module cards */}
        <div className="flex flex-col gap-4">
          {cards.map((c) => (
            <button key={c.href} onClick={() => router.push(c.href)}
              className="group w-full rounded-2xl p-6 flex items-center gap-5 transition-all hover:scale-[1.01] active:scale-[0.99] text-left shadow-sm hover:shadow-md"
              style={{ background: c.bg, border: `2px solid ${c.border}` }}>

              <div className="flex-shrink-0 w-16 h-16 rounded-2xl flex items-center justify-center"
                style={{ background: 'white', border: `2px solid ${c.border}`, color: c.accent }}>
                {c.icon}
              </div>

              <div className="flex-1">
                <p className="font-black text-xl text-gray-900 leading-tight">{c.title}</p>
                <p className="text-sm mt-1 text-gray-600">{c.desc}</p>
              </div>

              <ArrowRight size={22} style={{ color: c.accent }}
                className="flex-shrink-0 opacity-50 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
            </button>
          ))}
        </div>
      </div>
    </main>
  )
}
