'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft, BarChart3, Loader2, Download,
  TrendingUp, TrendingDown, Minus, Shield, Search
} from 'lucide-react'

type Usuario = { cedula: string; nombre: string; rol: string; is_privileged: boolean }
type Producto = {
  id: string; codigo: string; nombre: string; categoria: string; bodega: string
  unidad_medida: string; costo_unitario: number; stock_sistema: number
  conteo_fisico: number | null; diferencia: number | null; valor_diferencia: number | null
  fecha_conteo: string | null; contado_por: string | null; ubicacion: string | null
}

const SESSION_KEY = 'almacen_usuario'
const CAT_LABEL: Record<string, string> = {
  materia_prima: 'Materias Primas', material_empaque: 'Material de Empaque', producto_terminado: 'Manufacturados',
}
const CAT_STYLE: Record<string, { color: string; label: string }> = {
  materia_prima:      { color: '#10b981', label: 'MP' },
  material_empaque:   { color: '#0ea5e9', label: 'ME' },
  producto_terminado: { color: '#f59e0b', label: 'MF' },
}
function fmtCOP(v: number) {
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(v)
}

export default function InformePage() {
  const router = useRouter()
  const hoy    = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' })
  const inicioMes = hoy.slice(0, 8) + '01'

  const [usuario,     setUsuario]     = useState<Usuario | null>(null)
  const [checking,    setChecking]    = useState(true)
  const [desde,       setDesde]       = useState(inicioMes)
  const [hasta,       setHasta]       = useState(hoy)
  const [productos,   setProductos]   = useState<Producto[]>([])
  const [totales,     setTotales]     = useState<{ total: number; contados: number; noContados: number; totalAjuste: number } | null>(null)
  const [loading,     setLoading]     = useState(false)
  const [descargando, setDescargando] = useState(false)
  const [cargado,     setCargado]     = useState(false)

  // Filtros
  const [filtroEstado,  setFiltroEstado]  = useState<'todos' | 'con_dif' | 'no_contado' | 'ok'>('todos')
  const [filtroCat,     setFiltroCat]     = useState('todas')
  const [filtroBodega,  setFiltroBodega]  = useState('todas')
  const [busqueda,      setBusqueda]      = useState('')

  useEffect(() => {
    try { const s = localStorage.getItem(SESSION_KEY); if (s) setUsuario(JSON.parse(s)) } catch { /* noop */ }
    setChecking(false)
  }, [])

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

  // Gate de roles
  if (!usuario.is_privileged) return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4" style={{ background: '#070b14' }}>
      <div className="p-4 rounded-2xl" style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)' }}>
        <Shield size={32} className="text-red-400" />
      </div>
      <p className="text-white font-bold">Acceso restringido</p>
      <p className="text-sm" style={{ color: '#64748b' }}>Solo Director, Gerencia y Almacenista pueden ver este informe</p>
      <button onClick={() => router.push('/almacen')}
        className="text-sm underline mt-2" style={{ color: '#f59e0b' }}>Volver al inicio</button>
    </div>
  )

  async function cargar() {
    setLoading(true); setCargado(false)
    try {
      const res  = await fetch(`/api/almacen/informe?desde=${desde}&hasta=${hasta}`)
      const data = await res.json()
      if (!res.ok) return
      setProductos(data.productos ?? [])
      setTotales({ total: data.total, contados: data.contados, noContados: data.noContados, totalAjuste: data.totalAjuste })
      setCargado(true)
    } catch { /* noop */ }
    finally { setLoading(false) }
  }

  async function exportar() {
    setDescargando(true)
    try {
      const res  = await fetch(`/api/almacen/informe?desde=${desde}&hasta=${hasta}&exportar=true`)
      const blob = await res.blob()
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `inventario-fisico_${desde}_${hasta}.xlsx`
      a.click()
    } catch { /* noop */ }
    finally { setDescargando(false) }
  }

  const bodegas   = [...new Set(productos.map(p => p.bodega))].sort()
  const categorias = [...new Set(productos.map(p => p.categoria))].sort()

  const filtrados = productos.filter(p => {
    const estadoOk = filtroEstado === 'todos'
      || (filtroEstado === 'no_contado' && p.conteo_fisico === null)
      || (filtroEstado === 'con_dif'    && p.diferencia !== null && p.diferencia !== 0)
      || (filtroEstado === 'ok'         && p.diferencia === 0)
    const catOk     = filtroCat    === 'todas' || p.categoria === filtroCat
    const bodegaOk  = filtroBodega === 'todas' || p.bodega    === filtroBodega
    const busOk     = !busqueda || p.nombre.toLowerCase().includes(busqueda.toLowerCase()) || p.codigo.toLowerCase().includes(busqueda.toLowerCase())
    return estadoOk && catOk && bodegaOk && busOk
  })

  const valorFiltrado = filtrados.reduce((s, p) => s + (p.valor_diferencia ?? 0), 0)

  return (
    <main className="min-h-screen" style={{ background: '#070b14' }}>
      <div className="fixed inset-0 pointer-events-none"
        style={{
          backgroundImage: 'linear-gradient(rgba(16,185,129,0.015) 1px, transparent 1px), linear-gradient(90deg, rgba(16,185,129,0.015) 1px, transparent 1px)',
          backgroundSize: '48px 48px'
        }} />

      {/* Header */}
      <header className="sticky top-0 z-20 px-6 py-4 flex items-center justify-between"
        style={{ background: 'rgba(7,11,20,0.97)', borderBottom: '1px solid #0f1e2e', backdropFilter: 'blur(12px)' }}>
        <div className="flex items-center gap-3">
          <button onClick={() => router.push('/almacen')}
            className="p-2 rounded-lg hover:bg-white/5 transition-all" style={{ color: '#64748b' }}>
            <ArrowLeft size={18} />
          </button>
          <div className="w-px h-5" style={{ background: '#1a2640' }} />
          <div className="p-1.5 rounded-lg" style={{ background: 'rgba(16,185,129,0.1)' }}>
            <BarChart3 size={16} style={{ color: '#10b981' }} />
          </div>
          <div>
            <p className="text-white font-bold text-sm">Informe de Inventario Físico</p>
            <p className="text-xs" style={{ color: '#475569' }}>Diferencias sistema vs conteo físico</p>
          </div>
        </div>
        {cargado && (
          <button onClick={exportar} disabled={descargando}
            className="flex items-center gap-2 text-xs font-bold px-4 py-2 rounded-lg transition-all hover:brightness-110 disabled:opacity-50"
            style={{ background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.3)', color: '#10b981' }}>
            {descargando ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />}
            Exportar Excel
          </button>
        )}
      </header>

      <div className="relative z-10 max-w-7xl mx-auto px-4 py-5 pb-16">

        {/* Filtros de rango */}
        <div className="rounded-2xl p-4 mb-5 flex flex-wrap items-end gap-3"
          style={{ background: '#0d1525', border: '1px solid #1a2640' }}>
          <div>
            <label className="text-xs font-bold uppercase tracking-wider block mb-1.5" style={{ color: '#475569' }}>Desde</label>
            <input type="date" value={desde} onChange={e => setDesde(e.target.value)}
              className="rounded-lg px-3 py-2 text-sm font-mono focus:outline-none"
              style={{ background: '#070b14', border: '1px solid #1a2640', color: '#f1f5f9' }} />
          </div>
          <div>
            <label className="text-xs font-bold uppercase tracking-wider block mb-1.5" style={{ color: '#475569' }}>Hasta</label>
            <input type="date" value={hasta} onChange={e => setHasta(e.target.value)}
              className="rounded-lg px-3 py-2 text-sm font-mono focus:outline-none"
              style={{ background: '#070b14', border: '1px solid #1a2640', color: '#f1f5f9' }} />
          </div>
          <button onClick={cargar} disabled={loading}
            className="px-6 py-2 rounded-lg text-sm font-bold transition-all hover:brightness-110 disabled:opacity-40 flex items-center gap-2"
            style={{ background: 'linear-gradient(135deg,#064e3b,#065f46)', border: '1px solid #10b981', color: 'white' }}>
            {loading ? <Loader2 size={14} className="animate-spin" /> : <BarChart3 size={14} />}
            {loading ? 'Cargando...' : 'Generar informe'}
          </button>
        </div>

        {/* Tiles de resumen */}
        {totales && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
            {[
              { label: 'Total productos', value: totales.total,      color: '#94a3b8', sub: 'ítems en sistema' },
              { label: 'Contados',        value: totales.contados,   color: '#10b981', sub: 'ítems verificados' },
              { label: 'No contados',     value: totales.noContados, color: '#f59e0b', sub: 'pendientes de contar' },
              { label: 'Valor ajuste',    value: fmtCOP(totales.totalAjuste), color: totales.totalAjuste < 0 ? '#ef4444' : '#10b981', sub: 'ajuste total ($)' },
            ].map(t => (
              <div key={t.label} className="rounded-xl p-4" style={{ background: '#0d1525', border: '1px solid #1a2640' }}>
                <p className="text-xs uppercase tracking-wider mb-1" style={{ color: '#334155' }}>{t.label}</p>
                <p className="text-xl font-black" style={{ color: t.color }}>{t.value}</p>
                <p className="text-xs mt-1" style={{ color: '#1e293b' }}>{t.sub}</p>
              </div>
            ))}
          </div>
        )}

        {/* Filtros de tabla */}
        {cargado && (
          <div className="rounded-2xl p-4 mb-4 flex flex-wrap gap-3 items-center"
            style={{ background: '#0d1525', border: '1px solid #1a2640' }}>

            {/* Búsqueda */}
            <div className="relative flex-1 min-w-[180px]">
              <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: '#334155' }} />
              <input type="text" placeholder="Buscar producto..." value={busqueda}
                onChange={e => setBusqueda(e.target.value)}
                className="w-full rounded-lg pl-8 pr-3 py-2 text-xs focus:outline-none"
                style={{ background: '#070b14', border: '1px solid #1a2640', color: '#f1f5f9' }} />
            </div>

            {/* Estado */}
            <div className="flex gap-1.5 flex-wrap">
              {([
                ['todos',      'Todos'],
                ['no_contado', 'No contados'],
                ['con_dif',    'Con diferencia'],
                ['ok',         'Sin diferencia'],
              ] as const).map(([v, l]) => (
                <button key={v} onClick={() => setFiltroEstado(v)}
                  className="text-xs px-3 py-1.5 rounded-lg font-bold transition-all"
                  style={{
                    background: filtroEstado === v ? '#10b981' : '#070b14',
                    border: `1px solid ${filtroEstado === v ? '#10b981' : '#1a2640'}`,
                    color: filtroEstado === v ? 'white' : '#475569',
                  }}>{l}</button>
              ))}
            </div>

            {/* Categoría */}
            <select value={filtroCat} onChange={e => setFiltroCat(e.target.value)}
              className="rounded-lg px-3 py-2 text-xs focus:outline-none"
              style={{ background: '#070b14', border: '1px solid #1a2640', color: '#94a3b8' }}>
              <option value="todas">Todas las categorías</option>
              {categorias.map(c => <option key={c} value={c}>{CAT_LABEL[c] ?? c}</option>)}
            </select>

            {/* Bodega */}
            <select value={filtroBodega} onChange={e => setFiltroBodega(e.target.value)}
              className="rounded-lg px-3 py-2 text-xs focus:outline-none"
              style={{ background: '#070b14', border: '1px solid #1a2640', color: '#94a3b8' }}>
              <option value="todas">Todas las bodegas</option>
              {bodegas.map(b => <option key={b} value={b}>Bodega {b}</option>)}
            </select>

            <span className="text-xs" style={{ color: '#334155' }}>
              {filtrados.length} resultados · Ajuste: <span style={{ color: valorFiltrado < 0 ? '#ef4444' : '#10b981' }}>{fmtCOP(valorFiltrado)}</span>
            </span>
          </div>
        )}

        {/* Tabla */}
        {!cargado && !loading && (
          <div className="text-center py-24 rounded-2xl" style={{ background: '#0d1525', border: '1px solid #1a2640' }}>
            <BarChart3 size={48} className="mx-auto mb-4" strokeWidth={1} style={{ color: '#1a2640' }} />
            <p className="font-bold" style={{ color: '#334155' }}>Selecciona un rango y genera el informe</p>
          </div>
        )}

        {cargado && filtrados.length > 0 && (
          <div className="rounded-2xl overflow-x-auto" style={{ border: '1px solid #1a2640' }}>
            <table className="w-full text-xs min-w-[900px]">
              <thead>
                <tr style={{ background: '#0a1020', borderBottom: '2px solid #0f1e2e' }}>
                  {['BOD','CAT','CÓDIGO','PRODUCTO','UM','STOCK SIST.','CONTEO FÍS.','DIFERENCIA','VALOR AJUSTE ($)','CONTADO POR','ESTADO'].map(h => (
                    <th key={h} className="px-3 py-3 text-left font-black uppercase tracking-wider whitespace-nowrap"
                      style={{ color: '#334155' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtrados.map((p, i) => {
                  const cat     = CAT_STYLE[p.categoria] ?? { color: '#64748b', label: '??' }
                  const noCount = p.conteo_fisico === null
                  const positivo = !noCount && (p.diferencia ?? 0) > 0
                  const negativo = !noCount && (p.diferencia ?? 0) < 0
                  const igual    = !noCount && p.diferencia === 0

                  return (
                    <tr key={p.id}
                      style={{ background: i % 2 === 0 ? '#0d1525' : '#070b14', borderBottom: '1px solid #0f1e2e' }}
                      className="hover:bg-white/[0.02] transition-colors">
                      {/* BOD */}
                      <td className="px-3 py-2.5">
                        <span className="font-black px-2 py-0.5 rounded font-mono"
                          style={{ background: 'rgba(14,165,233,0.1)', color: '#0ea5e9', border: '1px solid rgba(14,165,233,0.2)' }}>
                          {p.bodega}
                        </span>
                      </td>
                      {/* CAT */}
                      <td className="px-3 py-2.5">
                        <span className="font-black px-1.5 py-0.5 rounded"
                          style={{ background: `${cat.color}20`, color: cat.color }}>
                          {cat.label}
                        </span>
                      </td>
                      {/* CÓDIGO */}
                      <td className="px-3 py-2.5 font-mono" style={{ color: '#475569' }}>{p.codigo}</td>
                      {/* PRODUCTO */}
                      <td className="px-3 py-2.5 max-w-[220px]">
                        <span className="font-semibold text-white line-clamp-2">{p.nombre}</span>
                        {p.ubicacion && <span className="block text-xs mt-0.5" style={{ color: '#334155' }}>📍 {p.ubicacion}</span>}
                      </td>
                      {/* UM */}
                      <td className="px-3 py-2.5 font-mono" style={{ color: '#334155' }}>{p.unidad_medida}</td>
                      {/* STOCK SISTEMA */}
                      <td className="px-3 py-2.5">
                        <span className="font-bold font-mono" style={{ color: '#94a3b8' }}>{p.stock_sistema}</span>
                      </td>
                      {/* CONTEO FÍSICO */}
                      <td className="px-3 py-2.5">
                        {noCount
                          ? <span className="text-xs px-2 py-0.5 rounded font-bold" style={{ background: 'rgba(245,158,11,0.1)', color: '#f59e0b' }}>Pendiente</span>
                          : <span className="font-bold font-mono" style={{ color: '#f1f5f9' }}>{p.conteo_fisico}</span>
                        }
                      </td>
                      {/* DIFERENCIA */}
                      <td className="px-3 py-2.5">
                        {noCount ? <span style={{ color: '#1a2640' }}>—</span> : (
                          <div className="flex items-center gap-1">
                            {positivo && <TrendingUp size={12} style={{ color: '#10b981' }} />}
                            {negativo && <TrendingDown size={12} style={{ color: '#ef4444' }} />}
                            {igual    && <Minus size={12} style={{ color: '#475569' }} />}
                            <span className="font-black font-mono"
                              style={{ color: positivo ? '#10b981' : negativo ? '#ef4444' : '#475569' }}>
                              {(p.diferencia ?? 0) > 0 ? '+' : ''}{p.diferencia}
                            </span>
                          </div>
                        )}
                      </td>
                      {/* VALOR AJUSTE */}
                      <td className="px-3 py-2.5">
                        {p.valor_diferencia !== null && p.valor_diferencia !== 0
                          ? <span className="font-bold font-mono"
                              style={{ color: (p.valor_diferencia ?? 0) < 0 ? '#ef4444' : '#10b981' }}>
                              {fmtCOP(p.valor_diferencia ?? 0)}
                            </span>
                          : <span style={{ color: '#1a2640' }}>—</span>
                        }
                      </td>
                      {/* CONTADO POR */}
                      <td className="px-3 py-2.5" style={{ color: '#334155' }}>
                        {p.contado_por ? (
                          <div>
                            <span>{p.contado_por}</span>
                            {p.fecha_conteo && <span className="block text-xs" style={{ color: '#1e293b' }}>{p.fecha_conteo}</span>}
                          </div>
                        ) : '—'}
                      </td>
                      {/* ESTADO */}
                      <td className="px-3 py-2.5">
                        {noCount
                          ? <span className="px-2 py-0.5 rounded text-xs font-bold" style={{ background: 'rgba(245,158,11,0.1)', color: '#f59e0b', border: '1px solid rgba(245,158,11,0.2)' }}>NO CONTADO</span>
                          : igual
                          ? <span className="px-2 py-0.5 rounded text-xs font-bold" style={{ background: 'rgba(71,85,105,0.2)', color: '#475569' }}>OK</span>
                          : positivo
                          ? <span className="px-2 py-0.5 rounded text-xs font-bold" style={{ background: 'rgba(16,185,129,0.1)', color: '#10b981', border: '1px solid rgba(16,185,129,0.2)' }}>SOBRANTE</span>
                          : <span className="px-2 py-0.5 rounded text-xs font-bold" style={{ background: 'rgba(239,68,68,0.1)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.2)' }}>FALTANTE</span>
                        }
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {cargado && filtrados.length === 0 && (
          <div className="text-center py-16 rounded-2xl" style={{ background: '#0d1525', border: '1px solid #1a2640' }}>
            <p className="font-bold" style={{ color: '#334155' }}>Sin resultados con los filtros aplicados</p>
          </div>
        )}
      </div>
    </main>
  )
}
