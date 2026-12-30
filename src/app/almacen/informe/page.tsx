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
  conteo_fisico: number | null; reconteo_fisico: number | null
  diferencia: number | null; valor_diferencia: number | null
  fecha_conteo: string | null; contado_por: string | null; ubicacion: string | null
}

const SESSION_KEY = 'almacen_usuario'
const CAT_LABEL: Record<string, string> = {
  materia_prima: 'Materias Primas', material_empaque: 'Material de Empaque', producto_terminado: 'Manufacturados',
}
const CAT_STYLE: Record<string, { bg: string; color: string; label: string }> = {
  materia_prima:      { bg: '#dcfce7', color: '#15803d', label: 'MP' },
  material_empaque:   { bg: '#dbeafe', color: '#1d4ed8', label: 'ME' },
  producto_terminado: { bg: '#fef9c3', color: '#a16207', label: 'MF' },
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

  const [filtroEstado,  setFiltroEstado]  = useState<'todos' | 'con_dif' | 'no_contado' | 'ok' | 'contado'>('todos')
  const [filtroCat,     setFiltroCat]     = useState('todas')
  const [filtroBodega,  setFiltroBodega]  = useState('todas')
  const [filtroStock,   setFiltroStock]   = useState<'todos' | 'con_stock' | 'sin_stock'>('todos')
  const [busqueda,      setBusqueda]      = useState('')

  useEffect(() => {
    try { const s = localStorage.getItem(SESSION_KEY); if (s) setUsuario(JSON.parse(s)) } catch { /* noop */ }
    setChecking(false)
  }, [])

  if (checking) return (
    <div className="min-h-screen flex items-center justify-center bg-white">
      <Loader2 size={32} className="animate-spin text-amber-500" />
    </div>
  )
  if (!usuario) return (
    <div className="min-h-screen flex items-center justify-center bg-white">
      <button onClick={() => router.push('/almacen')} className="text-sm font-semibold text-amber-600 underline">Ir al inicio</button>
    </div>
  )

  if (!usuario.is_privileged) return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-gray-50">
      <div className="p-5 rounded-2xl bg-red-50 border border-red-200">
        <Shield size={36} className="text-red-500" />
      </div>
      <p className="text-xl font-black text-gray-900">Acceso restringido</p>
      <p className="text-sm text-gray-500">Solo Director, Gerencia y Almacenista pueden ver este informe</p>
      <button onClick={() => router.push('/almacen')}
        className="text-sm font-bold underline mt-2 text-amber-600">Volver al inicio</button>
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

  const bodegas    = [...new Set(productos.map(p => p.bodega))].sort()
  const categorias = [...new Set(productos.map(p => p.categoria))].sort()

  const filtrados = productos.filter(p => {
    const estadoOk = filtroEstado === 'todos'
      || (filtroEstado === 'no_contado' && p.conteo_fisico === null)
      || (filtroEstado === 'contado'    && p.conteo_fisico !== null)
      || (filtroEstado === 'con_dif'    && p.diferencia !== null && p.diferencia !== 0)
      || (filtroEstado === 'ok'         && p.diferencia === 0)
    const catOk     = filtroCat    === 'todas' || p.categoria === filtroCat
    const bodegaOk  = filtroBodega === 'todas' || p.bodega    === filtroBodega
    const stockOk   = filtroStock  === 'todos'
      || (filtroStock === 'con_stock' && p.stock_sistema > 0)
      || (filtroStock === 'sin_stock' && p.stock_sistema <= 0)
    const busOk     = !busqueda || p.nombre.toLowerCase().includes(busqueda.toLowerCase()) || p.codigo.toLowerCase().includes(busqueda.toLowerCase())
    return estadoOk && catOk && bodegaOk && stockOk && busOk
  })

  // Orden: 1° faltantes (rojo, dif<0), 2° sobrantes (verde, dif>0), 3° sin diferencia, 4° no contados con stock, 5° no contados sin stock
  const ordenados = [...filtrados].sort((a, b) => {
    const prioridad = (p: Producto) => {
      if (p.conteo_fisico === null) return p.stock_sistema > 0 ? 4 : 5
      if ((p.diferencia ?? 0) < 0)  return 1
      if ((p.diferencia ?? 0) > 0)  return 2
      return 3
    }
    const pa = prioridad(a), pb = prioridad(b)
    if (pa !== pb) return pa - pb
    return b.stock_sistema - a.stock_sistema
  })

  const hayFiltro  = filtroEstado !== 'todos' || filtroCat !== 'todas' || filtroBodega !== 'todas' || filtroStock !== 'todos' || !!busqueda
  const valorFiltrado = filtrados.reduce((s, p) => s + (p.valor_diferencia ?? 0), 0)
  const totalsFilt = {
    total:      filtrados.length,
    contados:   filtrados.filter(p => p.conteo_fisico !== null).length,
    noContados: filtrados.filter(p => p.conteo_fisico === null).length,
    ajuste:     valorFiltrado,
  }

  return (
    <main className="min-h-screen bg-gray-50">

      {/* Header */}
      <header className="sticky top-0 z-20 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => router.push('/almacen')}
            className="p-2 rounded-lg hover:bg-gray-100 transition-all text-gray-500">
            <ArrowLeft size={20} />
          </button>
          <div className="w-px h-6 bg-gray-200" />
          <div className="p-2 rounded-xl bg-green-50">
            <BarChart3 size={20} className="text-green-700" />
          </div>
          <div>
            <p className="font-black text-gray-900 text-base">Informe de Inventario Físico</p>
            <p className="text-xs text-gray-500">Diferencias sistema vs conteo físico</p>
          </div>
        </div>
        {cargado && (
          <button onClick={exportar} disabled={descargando}
            className="flex items-center gap-2 text-sm font-bold px-5 py-2.5 rounded-xl transition-all hover:brightness-110 disabled:opacity-50 bg-green-600 text-white shadow-sm">
            {descargando ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
            Exportar Excel
          </button>
        )}
      </header>

      <div className="w-full px-4 py-5 pb-16 max-w-[1600px] mx-auto">

        {/* Filtros de rango */}
        <div className="bg-white rounded-2xl p-5 mb-5 flex flex-wrap items-end gap-4 border border-gray-200 shadow-sm">
          <div>
            <label className="text-sm font-bold text-gray-700 block mb-1.5">Desde</label>
            <input type="date" value={desde} onChange={e => setDesde(e.target.value)}
              className="rounded-xl px-4 py-2.5 text-sm font-mono focus:outline-none border-2 border-gray-200 text-gray-900 bg-gray-50"
              onFocus={e => { e.target.style.borderColor = '#16a34a' }}
              onBlur={e => { e.target.style.borderColor = '#e5e7eb' }} />
          </div>
          <div>
            <label className="text-sm font-bold text-gray-700 block mb-1.5">Hasta</label>
            <input type="date" value={hasta} onChange={e => setHasta(e.target.value)}
              className="rounded-xl px-4 py-2.5 text-sm font-mono focus:outline-none border-2 border-gray-200 text-gray-900 bg-gray-50"
              onFocus={e => { e.target.style.borderColor = '#16a34a' }}
              onBlur={e => { e.target.style.borderColor = '#e5e7eb' }} />
          </div>
          <button onClick={cargar} disabled={loading}
            className="px-7 py-2.5 rounded-xl text-sm font-black transition-all hover:brightness-110 disabled:opacity-40 flex items-center gap-2 bg-green-600 text-white shadow-sm">
            {loading ? <Loader2 size={16} className="animate-spin" /> : <BarChart3 size={16} />}
            {loading ? 'Cargando...' : 'Generar informe'}
          </button>
        </div>

        {/* Tiles de resumen — reflejan el filtro activo */}
        {totales && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-5">
            {([
              { label: 'Total productos', value: totalsFilt.total,      color: '#1e40af', bg: '#eff6ff', border: '#bfdbfe', sub: hayFiltro ? '(filtrado)' : 'ítems en sistema' },
              { label: 'Contados',        value: totalsFilt.contados,   color: '#15803d', bg: '#f0fdf4', border: '#bbf7d0', sub: hayFiltro ? '(filtrado)' : 'ítems verificados' },
              { label: 'No contados',     value: totalsFilt.noContados, color: '#b45309', bg: '#fffbeb', border: '#fde68a', sub: hayFiltro ? '(filtrado)' : 'pendientes' },
              {
                label: 'Valor ajuste', value: fmtCOP(totalsFilt.ajuste),
                color: totalsFilt.ajuste < 0 ? '#dc2626' : '#15803d',
                bg:    totalsFilt.ajuste < 0 ? '#fef2f2' : '#f0fdf4',
                border:totalsFilt.ajuste < 0 ? '#fecaca' : '#bbf7d0',
                sub: hayFiltro ? '(filtrado)' : 'ajuste total ($)'
              },
            ] as { label: string; value: string | number; color: string; bg: string; border: string; sub: string }[]).map(t => (
              <div key={t.label} className="rounded-2xl p-5 shadow-sm border"
                style={{ background: t.bg, borderColor: t.border }}>
                <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">{t.label}</p>
                <p className="text-2xl font-black" style={{ color: t.color }}>{t.value}</p>
                <p className="text-xs mt-1 text-gray-400">{t.sub}</p>
              </div>
            ))}
            {hayFiltro && (
              <div className="col-span-2 sm:col-span-4 text-xs text-gray-400 -mt-2 px-1">
                Sistema completo: {totales.total} productos · {totales.contados} contados · {fmtCOP(totales.totalAjuste)} ajuste global
              </div>
            )}
          </div>
        )}

        {/* Filtros de tabla */}
        {cargado && (
          <div className="bg-white rounded-2xl p-4 mb-4 flex flex-wrap gap-3 items-center border border-gray-200 shadow-sm">
            <div className="relative flex-1 min-w-[180px]">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input type="text" placeholder="Buscar producto..." value={busqueda}
                onChange={e => setBusqueda(e.target.value)}
                className="w-full rounded-xl pl-9 pr-3 py-2.5 text-sm focus:outline-none border-2 border-gray-200 text-gray-900 bg-gray-50"
                onFocus={e => { e.target.style.borderColor = '#16a34a' }}
                onBlur={e => { e.target.style.borderColor = '#e5e7eb' }} />
            </div>

            <div className="flex gap-2 flex-wrap">
              {([
                ['todos',      'Todos'],
                ['contado',    'Contados'],
                ['no_contado', 'No contados'],
                ['con_dif',    'Con diferencia'],
                ['ok',         'Sin diferencia'],
              ] as const).map(([v, l]) => (
                <button key={v} onClick={() => setFiltroEstado(v)}
                  className="text-sm px-4 py-2 rounded-xl font-bold transition-all border-2"
                  style={{
                    background: filtroEstado === v ? '#16a34a' : 'white',
                    borderColor: filtroEstado === v ? '#16a34a' : '#e5e7eb',
                    color: filtroEstado === v ? 'white' : '#6b7280',
                  }}>{l}</button>
              ))}
            </div>

            <select value={filtroCat} onChange={e => setFiltroCat(e.target.value)}
              className="rounded-xl px-4 py-2.5 text-sm focus:outline-none border-2 border-gray-200 text-gray-700 bg-gray-50">
              <option value="todas">Todas las categorías</option>
              {categorias.map(c => <option key={c} value={c}>{CAT_LABEL[c] ?? c}</option>)}
            </select>

            <select value={filtroBodega} onChange={e => setFiltroBodega(e.target.value)}
              className="rounded-xl px-4 py-2.5 text-sm focus:outline-none border-2 border-gray-200 text-gray-700 bg-gray-50">
              <option value="todas">Todas las bodegas</option>
              {bodegas.map(b => <option key={b} value={b}>Bodega {b}</option>)}
            </select>

            <select value={filtroStock} onChange={e => setFiltroStock(e.target.value as 'todos' | 'con_stock' | 'sin_stock')}
              className="rounded-xl px-4 py-2.5 text-sm focus:outline-none border-2 border-gray-200 text-gray-700 bg-gray-50">
              <option value="todos">Todo el stock</option>
              <option value="con_stock">Con unidades (&gt; 0)</option>
              <option value="sin_stock">En cero (= 0)</option>
            </select>

            <span className="text-sm font-semibold text-gray-600">
              {filtrados.length} resultados · Ajuste: <span className="font-black" style={{ color: valorFiltrado < 0 ? '#dc2626' : '#15803d' }}>{fmtCOP(valorFiltrado)}</span>
            </span>
          </div>
        )}

        {/* Tabla */}
        {!cargado && !loading && (
          <div className="text-center py-24 rounded-2xl bg-white border border-gray-200">
            <BarChart3 size={56} className="mx-auto mb-4 text-gray-200" strokeWidth={1} />
            <p className="text-lg font-bold text-gray-500">Selecciona un rango y genera el informe</p>
          </div>
        )}

        {cargado && filtrados.length > 0 && (
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
            {/* Hint scroll */}
            <div className="px-4 py-2 bg-gray-50 border-b border-gray-100 text-xs text-gray-400 flex items-center gap-1.5">
              <span>←</span>
              <span>Desliza la tabla horizontalmente para ver todas las columnas</span>
              <span>→</span>
            </div>
            <div className="overflow-x-auto">
            <table className="text-sm" style={{ minWidth: '1200px', width: '100%' }}>
              <thead>
                <tr className="border-b-2 border-gray-100 bg-gray-50">
                  <th className="px-2 py-3 text-left text-xs font-black uppercase tracking-wider text-gray-500 whitespace-nowrap sticky left-0 bg-gray-50 z-10 border-r border-gray-200">BOD</th>
                  <th className="px-2 py-3 text-left text-xs font-black uppercase tracking-wider text-gray-500 whitespace-nowrap">CAT</th>
                  <th className="px-2 py-3 text-left text-xs font-black uppercase tracking-wider text-gray-500 whitespace-nowrap">CÓDIGO</th>
                  <th className="px-2 py-3 text-left text-xs font-black uppercase tracking-wider text-gray-500 sticky left-[52px] bg-gray-50 z-10 border-r border-gray-200" style={{ minWidth: '180px' }}>PRODUCTO</th>
                  <th className="px-2 py-3 text-left text-xs font-black uppercase tracking-wider text-gray-500 whitespace-nowrap">UM</th>
                  <th className="px-2 py-3 text-left text-xs font-black uppercase tracking-wider text-gray-500 whitespace-nowrap">STOCK</th>
                  <th className="px-2 py-3 text-left text-xs font-black uppercase tracking-wider text-gray-500 whitespace-nowrap">CONTEO</th>
                  <th className="px-2 py-3 text-left text-xs font-black uppercase tracking-wider text-gray-500 whitespace-nowrap">RECONTEO</th>
                  <th className="px-2 py-3 text-left text-xs font-black uppercase tracking-wider text-gray-500 whitespace-nowrap">DIFERENCIA</th>
                  <th className="px-2 py-3 text-left text-xs font-black uppercase tracking-wider text-gray-500 whitespace-nowrap">VALOR AJUSTE</th>
                  <th className="px-2 py-3 text-left text-xs font-black uppercase tracking-wider text-gray-500 whitespace-nowrap">CONTADO POR</th>
                  <th className="px-2 py-3 text-left text-xs font-black uppercase tracking-wider text-gray-500 whitespace-nowrap">ESTADO</th>
                </tr>
              </thead>
              <tbody>
                {ordenados.map((p, i) => {
                  const cat     = CAT_STYLE[p.categoria] ?? { bg: '#f3f4f6', color: '#6b7280', label: '??' }
                  const noCount = p.conteo_fisico === null
                  const positivo = !noCount && (p.diferencia ?? 0) > 0
                  const negativo = !noCount && (p.diferencia ?? 0) < 0
                  const igual    = !noCount && p.diferencia === 0

                  return (
                    <tr key={p.id}
                      className="border-b border-gray-50 hover:bg-gray-50 transition-colors"
                      style={{ background: i % 2 === 0 ? 'white' : '#fafafa' }}>
                      {/* BOD — sticky */}
                      <td className="px-2 py-2 sticky left-0 z-10 border-r border-gray-100" style={{ background: i % 2 === 0 ? 'white' : '#fafafa' }}>
                        <span className="text-sm font-black px-2 py-0.5 rounded-lg bg-blue-100 text-blue-800">
                          {p.bodega}
                        </span>
                      </td>
                      {/* CAT */}
                      <td className="px-2 py-2">
                        <span className="text-xs font-black px-2 py-0.5 rounded-lg"
                          style={{ background: cat.bg, color: cat.color }}>
                          {cat.label}
                        </span>
                      </td>
                      {/* CÓDIGO */}
                      <td className="px-2 py-2 font-mono text-xs text-gray-500 whitespace-nowrap">{p.codigo}</td>
                      {/* PRODUCTO — sticky */}
                      <td className="px-2 py-2 sticky left-[52px] z-10 border-r border-gray-100" style={{ background: i % 2 === 0 ? 'white' : '#fafafa', minWidth: '180px', maxWidth: '220px' }}>
                        <span className="text-sm font-bold text-gray-900 leading-tight block">{p.nombre}</span>
                        {p.ubicacion && <span className="text-xs text-gray-400 mt-0.5 block">📍 {p.ubicacion}</span>}
                      </td>
                      {/* UM */}
                      <td className="px-2 py-2 font-mono text-xs text-gray-500">{p.unidad_medida}</td>
                      {/* STOCK SISTEMA */}
                      <td className="px-2 py-2">
                        <span className="text-sm font-bold font-mono text-gray-700">{p.stock_sistema}</span>
                      </td>
                      {/* CONTEO FÍSICO */}
                      <td className="px-2 py-2">
                        {noCount
                          ? <span className="text-xs px-2 py-0.5 rounded-lg font-bold bg-amber-100 text-amber-700">Pend.</span>
                          : <span className="text-sm font-bold font-mono text-gray-900">{p.conteo_fisico}</span>
                        }
                      </td>
                      {/* RECONTEO */}
                      <td className="px-2 py-2">
                        {p.reconteo_fisico !== null
                          ? <span className="text-sm font-bold font-mono text-orange-700 bg-orange-50 px-2 py-0.5 rounded-lg border border-orange-200">↺{p.reconteo_fisico}</span>
                          : <span className="text-gray-300">—</span>
                        }
                      </td>
                      {/* DIFERENCIA */}
                      <td className="px-2 py-2">
                        {noCount ? <span className="text-gray-300">—</span> : (
                          <div className="flex items-center gap-1">
                            {positivo && <TrendingUp size={12} className="text-green-600" />}
                            {negativo && <TrendingDown size={12} className="text-red-600" />}
                            {igual    && <Minus size={12} className="text-gray-400" />}
                            <span className="text-sm font-black font-mono"
                              style={{ color: positivo ? '#16a34a' : negativo ? '#dc2626' : '#6b7280' }}>
                              {(p.diferencia ?? 0) > 0 ? '+' : ''}{p.diferencia}
                            </span>
                          </div>
                        )}
                      </td>
                      {/* VALOR AJUSTE */}
                      <td className="px-2 py-2">
                        {p.valor_diferencia !== null && p.valor_diferencia !== 0
                          ? <span className="text-xs font-black font-mono"
                              style={{ color: (p.valor_diferencia ?? 0) < 0 ? '#dc2626' : '#16a34a' }}>
                              {fmtCOP(p.valor_diferencia ?? 0)}
                            </span>
                          : <span className="text-gray-300">—</span>
                        }
                      </td>
                      {/* CONTADO POR */}
                      <td className="px-2 py-2 text-xs text-gray-600 max-w-[120px]">
                        {p.contado_por ? (
                          <div>
                            <span className="font-semibold leading-tight block">{p.contado_por}</span>
                            {p.fecha_conteo && <span className="text-gray-400">{p.fecha_conteo}</span>}
                          </div>
                        ) : <span className="text-gray-300">—</span>}
                      </td>
                      {/* ESTADO */}
                      <td className="px-2 py-2 whitespace-nowrap">
                        {noCount
                          ? <span className="px-2 py-0.5 rounded-lg text-xs font-black bg-amber-100 text-amber-700">NO CONT.</span>
                          : igual
                          ? <span className="px-2 py-0.5 rounded-lg text-xs font-black bg-gray-100 text-gray-600">OK</span>
                          : positivo
                          ? <span className="px-2 py-0.5 rounded-lg text-xs font-black bg-green-100 text-green-700">SOBRANTE</span>
                          : <span className="px-2 py-0.5 rounded-lg text-xs font-black bg-red-100 text-red-700">FALTANTE</span>
                        }
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            </div>
          </div>
        )}

        {cargado && filtrados.length === 0 && (
          <div className="text-center py-16 rounded-2xl bg-white border border-gray-200">
            <p className="text-lg font-bold text-gray-500">Sin resultados con los filtros aplicados</p>
          </div>
        )}
      </div>
    </main>
  )
}
