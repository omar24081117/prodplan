'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft, Search, CheckCircle2, Loader2, X,
  ScanLine, Package, ClipboardList, MapPin
} from 'lucide-react'

type Usuario = { cedula: string; nombre: string; rol: string; is_privileged: boolean }
type Producto = {
  id: string; codigo: string; nombre: string; categoria: string
  bodega: string; unidad_medida: string; costo_unitario: number; stock_sistema: number
}
type ConteoRegistrado = {
  producto_id: string; fecha: string; conteo_fisico: number
  contado_por_nombre: string | null; observacion: string | null
  almacen_productos: { id: string; codigo: string; nombre: string; categoria: string; bodega: string; unidad_medida: string; stock_sistema: number } | null
}

const SESSION_KEY = 'almacen_usuario'
const CAT_STYLE: Record<string, { bg: string; color: string; label: string }> = {
  materia_prima:      { bg: 'rgba(16,185,129,0.12)',  color: '#10b981', label: 'MP' },
  material_empaque:   { bg: 'rgba(14,165,233,0.12)',  color: '#0ea5e9', label: 'ME' },
  producto_terminado: { bg: 'rgba(245,158,11,0.12)',  color: '#f59e0b', label: 'MF' },
}

export default function InventarioPage() {
  const router = useRouter()
  const hoy    = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' })

  const [usuario,    setUsuario]    = useState<Usuario | null>(null)
  const [checking,   setChecking]   = useState(true)

  // Búsqueda
  const [busqueda,   setBusqueda]   = useState('')
  const [resultados, setResultados] = useState<Producto[]>([])
  const [buscando,   setBuscando]   = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Conteo de un producto
  const [seleccionado, setSeleccionado] = useState<Producto | null>(null)
  const [cantidad,     setCantidad]     = useState('')
  const [ubicacion,    setUbicacion]    = useState('')
  const [guardando,    setGuardando]    = useState(false)
  const [exito,        setExito]        = useState(false)

  // Conteos del día
  const [conteosHoy,     setConteosHoy]     = useState<ConteoRegistrado[]>([])
  const [cargandoHoy,    setCargandoHoy]    = useState(false)

  useEffect(() => {
    try { const s = localStorage.getItem(SESSION_KEY); if (s) setUsuario(JSON.parse(s)) } catch { /* noop */ }
    setChecking(false)
  }, [])

  const cargarConteosHoy = useCallback(async () => {
    setCargandoHoy(true)
    try {
      const res  = await fetch(`/api/almacen/conteos?fecha=${hoy}&solo_conteos=true`)
      const data = await res.json()
      setConteosHoy(data.conteos ?? [])
    } catch { /* noop */ }
    finally { setCargandoHoy(false) }
  }, [hoy])

  useEffect(() => { if (!checking) cargarConteosHoy() }, [checking, cargarConteosHoy])

  // Búsqueda con debounce
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (!busqueda.trim()) { setResultados([]); return }
    debounceRef.current = setTimeout(async () => {
      setBuscando(true)
      try {
        const res  = await fetch(`/api/almacen/productos?q=${encodeURIComponent(busqueda.trim())}&limit=15`)
        const data = await res.json()
        setResultados(Array.isArray(data) ? data : [])
      } catch { setResultados([]) }
      finally { setBuscando(false) }
    }, 300)
  }, [busqueda])

  function seleccionar(p: Producto) {
    setSeleccionado(p)
    setCantidad('')
    setUbicacion('')
    setExito(false)
    setBusqueda('')
    setResultados([])
  }

  function cancelar() { setSeleccionado(null); setCantidad(''); setUbicacion('') }

  async function guardarConteo() {
    if (!seleccionado || cantidad === '') return
    setGuardando(true)
    try {
      const res = await fetch('/api/almacen/conteos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fecha: hoy,
          conteos: [{ producto_id: seleccionado.id, conteo_fisico: Number(cantidad), observacion: ubicacion.trim() || null }],
          usuario_cedula: usuario?.cedula,
          usuario_nombre: usuario?.nombre,
        }),
      })
      if (res.ok) {
        setExito(true)
        setSeleccionado(null)
        setCantidad('')
        setUbicacion('')
        cargarConteosHoy()
        setTimeout(() => setExito(false), 3000)
      }
    } catch { /* noop */ }
    finally { setGuardando(false) }
  }

  if (checking) return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: '#070b14' }}>
      <Loader2 size={28} className="animate-spin" style={{ color: '#f59e0b' }} />
    </div>
  )
  if (!usuario) return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: '#070b14' }}>
      <button onClick={() => router.push('/almacen')} className="text-sm underline" style={{ color: '#f59e0b' }}>Ir al inicio</button>
    </div>
  )

  return (
    <main className="min-h-screen" style={{ background: '#070b14' }}>
      {/* Grid bg */}
      <div className="fixed inset-0 pointer-events-none"
        style={{
          backgroundImage: 'linear-gradient(rgba(14,165,233,0.015) 1px, transparent 1px), linear-gradient(90deg, rgba(14,165,233,0.015) 1px, transparent 1px)',
          backgroundSize: '48px 48px'
        }} />

      {/* Header */}
      <header className="sticky top-0 z-30 px-6 py-4 flex items-center justify-between"
        style={{ background: 'rgba(7,11,20,0.97)', borderBottom: '1px solid #0f1e2e', backdropFilter: 'blur(12px)' }}>
        <div className="flex items-center gap-3">
          <button onClick={() => router.push('/almacen')}
            className="p-2 rounded-lg hover:bg-white/5 transition-all" style={{ color: '#64748b' }}>
            <ArrowLeft size={18} />
          </button>
          <div className="w-px h-5" style={{ background: '#1a2640' }} />
          <div className="p-1.5 rounded-lg" style={{ background: 'rgba(14,165,233,0.1)' }}>
            <ScanLine size={16} style={{ color: '#0ea5e9' }} />
          </div>
          <div>
            <p className="text-white font-bold text-sm">Conteo de Inventario</p>
            <p className="text-xs" style={{ color: '#475569' }}>{usuario.nombre} · {hoy}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {exito && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold"
              style={{ background: 'rgba(16,185,129,0.15)', color: '#10b981', border: '1px solid rgba(16,185,129,0.3)' }}>
              <CheckCircle2 size={12} /> Guardado
            </div>
          )}
          <div className="text-xs px-3 py-1.5 rounded-lg font-bold"
            style={{ background: 'rgba(14,165,233,0.1)', color: '#0ea5e9', border: '1px solid rgba(14,165,233,0.2)' }}>
            {conteosHoy.length} contados hoy
          </div>
        </div>
      </header>

      <div className="relative z-10 max-w-2xl mx-auto px-4 py-6">

        {/* Modal de conteo */}
        {seleccionado && (
          <div className="fixed inset-0 z-40 flex items-center justify-center px-4"
            style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(4px)' }}>
            <div className="w-full max-w-sm rounded-2xl p-6"
              style={{ background: '#0d1525', border: '1px solid #1a2640', boxShadow: '0 24px 64px rgba(0,0,0,0.6)' }}>

              {/* Producto seleccionado */}
              <div className="flex items-start gap-3 mb-5">
                <div className="p-2.5 rounded-xl flex-shrink-0"
                  style={{ background: CAT_STYLE[seleccionado.categoria]?.bg ?? 'rgba(100,116,139,0.1)' }}>
                  <Package size={20} style={{ color: CAT_STYLE[seleccionado.categoria]?.color ?? '#64748b' }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-white font-bold text-sm leading-tight">{seleccionado.nombre}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-xs font-mono" style={{ color: '#475569' }}>{seleccionado.codigo}</span>
                    <span className="text-xs px-1.5 py-0.5 rounded font-bold"
                      style={{ background: CAT_STYLE[seleccionado.categoria]?.bg, color: CAT_STYLE[seleccionado.categoria]?.color }}>
                      {CAT_STYLE[seleccionado.categoria]?.label}
                    </span>
                    <span className="text-xs px-1.5 py-0.5 rounded font-bold"
                      style={{ background: 'rgba(14,165,233,0.1)', color: '#0ea5e9' }}>
                      BOD {seleccionado.bodega}
                    </span>
                  </div>
                </div>
                <button onClick={cancelar} style={{ color: '#475569' }} className="hover:text-white transition-colors">
                  <X size={16} />
                </button>
              </div>

              {/* Cantidad */}
              <div className="mb-4">
                <label className="text-xs font-bold uppercase tracking-wider block mb-2" style={{ color: '#64748b' }}>
                  Cantidad contada <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <input
                  type="number" step="0.001" min="0" autoFocus required
                  placeholder={`0 ${seleccionado.unidad_medida}`}
                  value={cantidad}
                  onChange={e => setCantidad(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && cantidad !== '') guardarConteo() }}
                  className="w-full rounded-xl px-4 py-3 text-2xl font-bold font-mono text-right focus:outline-none transition-all"
                  style={{ background: '#070b14', border: '1px solid #0ea5e9', color: '#f1f5f9' }}
                />
                <p className="text-xs mt-1 text-right" style={{ color: '#334155' }}>
                  Unidad: {seleccionado.unidad_medida}
                </p>
              </div>

              {/* Bodega (read only) + Ubicación */}
              <div className="grid grid-cols-2 gap-3 mb-5">
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider block mb-2" style={{ color: '#64748b' }}>Bodega</label>
                  <div className="rounded-xl px-4 py-3 text-sm font-mono font-bold"
                    style={{ background: '#070b14', border: '1px solid #1a2640', color: '#0ea5e9' }}>
                    {seleccionado.bodega}
                  </div>
                </div>
                <div>
                  <label className="text-xs font-bold uppercase tracking-wider block mb-2" style={{ color: '#64748b' }}>
                    <MapPin size={10} className="inline mr-1" />Ubicación
                    <span className="ml-1 text-gray-600 normal-case font-normal">(opc.)</span>
                  </label>
                  <input
                    type="text" placeholder="Estante, rack..."
                    value={ubicacion}
                    onChange={e => setUbicacion(e.target.value)}
                    className="w-full rounded-xl px-4 py-3 text-sm focus:outline-none transition-all"
                    style={{ background: '#070b14', border: '1px solid #1a2640', color: '#f1f5f9' }}
                  />
                </div>
              </div>

              {/* Botones */}
              <div className="flex gap-3">
                <button onClick={cancelar}
                  className="flex-1 py-3 rounded-xl text-sm font-bold transition-all hover:brightness-110"
                  style={{ background: '#070b14', border: '1px solid #1a2640', color: '#475569' }}>
                  Cancelar
                </button>
                <button onClick={guardarConteo}
                  disabled={guardando || cantidad === ''}
                  className="flex-1 py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all hover:brightness-110 disabled:opacity-40"
                  style={{ background: 'linear-gradient(135deg,#0c4a6e,#0369a1)', border: '1px solid #0ea5e9', color: 'white' }}>
                  {guardando ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                  {guardando ? 'Guardando...' : 'Registrar conteo'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Búsqueda */}
        <div className="mb-6">
          <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: '#0ea5e9' }}>
            Buscar producto para contar
          </p>
          <div className="relative">
            <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2" style={{ color: '#334155' }} />
            {buscando && <Loader2 size={14} className="absolute right-4 top-1/2 -translate-y-1/2 animate-spin" style={{ color: '#0ea5e9' }} />}
            <input
              type="text"
              placeholder="Código o nombre del producto..."
              value={busqueda}
              onChange={e => setBusqueda(e.target.value)}
              className="w-full rounded-2xl pl-11 pr-11 py-4 text-sm focus:outline-none transition-all"
              style={{ background: '#0d1525', border: '1px solid #1a2640', color: '#f1f5f9', fontSize: '1rem' }}
              onFocus={e => { e.target.style.borderColor = '#0ea5e9' }}
              onBlur={e => { e.target.style.borderColor = busqueda ? '#0ea5e9' : '#1a2640' }}
            />
            {busqueda && (
              <button onClick={() => { setBusqueda(''); setResultados([]) }}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-600 hover:text-white transition-colors">
                <X size={14} />
              </button>
            )}
          </div>

          {/* Resultados de búsqueda */}
          {resultados.length > 0 && (
            <div className="mt-2 rounded-2xl overflow-hidden" style={{ border: '1px solid #1a2640' }}>
              {resultados.map((p, i) => {
                const cat = CAT_STYLE[p.categoria] ?? { bg: 'rgba(100,116,139,0.1)', color: '#64748b', label: '??' }
                const yaContado = conteosHoy.some(c => c.producto_id === p.id)
                return (
                  <button
                    key={p.id}
                    onClick={() => seleccionar(p)}
                    className="w-full px-4 py-3 flex items-center gap-3 transition-all hover:brightness-125 text-left"
                    style={{ background: i % 2 === 0 ? '#0d1525' : '#070b14', borderBottom: i < resultados.length - 1 ? '1px solid #0f1e2e' : 'none' }}>
                    <div className="flex-shrink-0 w-9 h-9 rounded-lg flex items-center justify-center"
                      style={{ background: cat.bg }}>
                      <span className="text-xs font-black" style={{ color: cat.color }}>{cat.label}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-white truncate">{p.nombre}</p>
                        {yaContado && (
                          <span className="flex-shrink-0 text-xs font-bold px-1.5 py-0.5 rounded"
                            style={{ background: 'rgba(16,185,129,0.1)', color: '#10b981' }}>✓</span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-xs font-mono" style={{ color: '#475569' }}>{p.codigo}</span>
                        <span className="text-xs" style={{ color: '#334155' }}>·</span>
                        <span className="text-xs" style={{ color: '#0ea5e9' }}>BOD {p.bodega}</span>
                        <span className="text-xs" style={{ color: '#334155' }}>·</span>
                        <span className="text-xs" style={{ color: '#475569' }}>{p.unidad_medida}</span>
                      </div>
                    </div>
                    <span className="flex-shrink-0 text-xs" style={{ color: '#1a2640' }}>→</span>
                  </button>
                )
              })}
            </div>
          )}

          {busqueda && !buscando && resultados.length === 0 && (
            <div className="mt-2 rounded-2xl px-4 py-5 text-center" style={{ background: '#0d1525', border: '1px solid #1a2640' }}>
              <p className="text-sm" style={{ color: '#334155' }}>Sin resultados para "{busqueda}"</p>
            </div>
          )}
        </div>

        {/* Instrucción si no hay búsqueda */}
        {!busqueda && resultados.length === 0 && conteosHoy.length === 0 && !cargandoHoy && (
          <div className="text-center py-16 rounded-2xl mb-6"
            style={{ background: 'rgba(14,165,233,0.03)', border: '1px dashed #1a2640' }}>
            <ScanLine size={40} className="mx-auto mb-4" style={{ color: '#1a2640' }} />
            <p className="font-bold" style={{ color: '#334155' }}>Busca un producto para comenzar</p>
            <p className="text-xs mt-2" style={{ color: '#1e293b' }}>El conteo es a ciegas — no se muestra el stock del sistema</p>
          </div>
        )}

        {/* Conteos del día */}
        {(conteosHoy.length > 0 || cargandoHoy) && (
          <div>
            <div className="flex items-center gap-2 mb-3">
              <ClipboardList size={14} style={{ color: '#10b981' }} />
              <p className="text-xs font-bold uppercase tracking-widest" style={{ color: '#10b981' }}>
                Contados hoy — {conteosHoy.length} ítem{conteosHoy.length !== 1 ? 's' : ''}
              </p>
            </div>
            {cargandoHoy ? (
              <div className="flex justify-center py-8">
                <Loader2 size={20} className="animate-spin" style={{ color: '#0ea5e9' }} />
              </div>
            ) : (
              <div className="rounded-2xl overflow-hidden" style={{ border: '1px solid #1a2640' }}>
                {conteosHoy.map((c, i) => {
                  const p = c.almacen_productos
                  const cat = p ? (CAT_STYLE[p.categoria] ?? { bg: 'rgba(100,116,139,0.1)', color: '#64748b', label: '??' }) : null
                  return (
                    <div key={`${c.producto_id}-${i}`}
                      className="px-4 py-3 flex items-center gap-3"
                      style={{ background: i % 2 === 0 ? '#0d1525' : '#070b14', borderBottom: i < conteosHoy.length - 1 ? '1px solid #0f1e2e' : 'none' }}>
                      <div className="flex-shrink-0 w-7 h-7 rounded-lg flex items-center justify-center"
                        style={{ background: cat?.bg ?? 'rgba(100,116,139,0.1)' }}>
                        <span className="text-xs font-black" style={{ color: cat?.color ?? '#64748b' }}>{cat?.label ?? '?'}</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-white truncate">{p?.nombre ?? c.producto_id}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          {c.observacion && (
                            <span className="text-xs" style={{ color: '#334155' }}>
                              <MapPin size={9} className="inline mr-0.5" />{c.observacion}
                            </span>
                          )}
                          <span className="text-xs" style={{ color: '#1e293b' }}>{c.contado_por_nombre ?? ''}</span>
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <span className="text-lg font-black font-mono" style={{ color: '#10b981' }}>{c.conteo_fisico}</span>
                        <span className="text-xs ml-1" style={{ color: '#334155' }}>{p?.unidad_medida ?? ''}</span>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  )
}
