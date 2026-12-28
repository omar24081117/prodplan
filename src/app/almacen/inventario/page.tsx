'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft, Search, CheckCircle2, Loader2, X,
  ScanLine, Package, ClipboardList, MapPin, Trash2, Camera, ImageOff
} from 'lucide-react'

type Usuario = { cedula: string; nombre: string; rol: string; is_privileged: boolean }
type Producto = {
  id: string; codigo: string; nombre: string; categoria: string
  bodega: string; unidad_medida: string; costo_unitario: number; stock_sistema: number
}
type ConteoRegistrado = {
  id: string; producto_id: string; fecha: string; created_at: string | null; conteo_fisico: number
  contado_por_nombre: string | null; observacion: string | null; foto_url: string | null
  almacen_productos: { id: string; codigo: string; nombre: string; categoria: string; bodega: string; unidad_medida: string; stock_sistema: number } | null
}

const SESSION_KEY = 'almacen_usuario'
const CAT_STYLE: Record<string, { bg: string; color: string; label: string }> = {
  materia_prima:      { bg: '#dcfce7', color: '#15803d', label: 'MP' },
  material_empaque:   { bg: '#dbeafe', color: '#1d4ed8', label: 'ME' },
  producto_terminado: { bg: '#fef9c3', color: '#a16207', label: 'MF' },
}

export default function InventarioPage() {
  const router = useRouter()
  const hoy    = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' })

  const [usuario,    setUsuario]    = useState<Usuario | null>(null)
  const [checking,   setChecking]   = useState(true)

  const [busqueda,   setBusqueda]   = useState('')
  const [resultados, setResultados] = useState<Producto[]>([])
  const [buscando,   setBuscando]   = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [seleccionado,    setSeleccionado]    = useState<Producto | null>(null)
  const [productoEfectivo, setProductoEfectivo] = useState<Producto | null>(null)
  const [cantidad,        setCantidad]        = useState('')
  const [ubicacion,       setUbicacion]       = useState('')
  const [bodega,          setBodega]          = useState('')
  const [buscandoBodega,  setBuscandoBodega]  = useState(false)
  const [errorBodega,     setErrorBodega]     = useState('')
  const [guardando,       setGuardando]       = useState(false)
  const [exito,           setExito]           = useState(false)
  const [foto,            setFoto]            = useState<File | null>(null)
  const [fotoPreview,     setFotoPreview]     = useState<string | null>(null)
  const fotoRef = useRef<HTMLInputElement>(null)

  const [conteosHoy,    setConteosHoy]    = useState<ConteoRegistrado[]>([])
  const [cargandoHoy,   setCargandoHoy]   = useState(false)
  const [filtroPersona, setFiltroPersona] = useState('todas')
  const [busquedaConteos, setBusquedaConteos] = useState('')
  const [eliminando,    setEliminando]    = useState<string | null>(null)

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

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (!busqueda.trim()) { setResultados([]); return }
    debounceRef.current = setTimeout(async () => {
      setBuscando(true)
      try {
        const res  = await fetch(`/api/almacen/productos?q=${encodeURIComponent(busqueda.trim())}&limit=50`)
        const data = await res.json()
        if (Array.isArray(data)) {
          // Deduplicar por código: mostrar cada producto una sola vez
          const vistos = new Set<string>()
          const unicos = data.filter((p: Producto) => {
            if (vistos.has(p.codigo)) return false
            vistos.add(p.codigo); return true
          })
          setResultados(unicos.slice(0, 15))
        } else {
          setResultados([])
        }
      } catch { setResultados([]) }
      finally { setBuscando(false) }
    }, 300)
  }, [busqueda])

  function seleccionar(p: Producto) {
    setSeleccionado(p); setProductoEfectivo(null)   // se asigna cuando elige bodega
    setCantidad(''); setUbicacion(''); setBodega('') // bodega vacía: usuario la elige
    setErrorBodega(''); setExito(false)
    setBusqueda(''); setResultados([])
  }

  function cancelar() {
    setSeleccionado(null); setProductoEfectivo(null)
    setCantidad(''); setUbicacion(''); setBodega(''); setErrorBodega('')
    setFoto(null); setFotoPreview(null)
  }

  function onFotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    if (!f) return
    setFoto(f)
    const url = URL.createObjectURL(f)
    setFotoPreview(url)
  }

  async function cambiarBodega(nuevaBodega: string) {
    setBodega(nuevaBodega)
    setErrorBodega('')
    if (!nuevaBodega) { setProductoEfectivo(null); return }
    if (!seleccionado) return
    // Buscar el producto con el mismo código en la bodega seleccionada
    setBuscandoBodega(true)
    try {
      const res  = await fetch(`/api/almacen/productos?codigo=${encodeURIComponent(seleccionado.codigo)}&bodega=${nuevaBodega}&activos=false`)
      const data = await res.json()
      if (Array.isArray(data) && data.length > 0) {
        setProductoEfectivo(data[0])
        setErrorBodega('')
      } else {
        setProductoEfectivo(null)
        setErrorBodega(`Este producto no existe en la bodega ${nuevaBodega}`)
      }
    } catch {
      setProductoEfectivo(null)
    } finally {
      setBuscandoBodega(false)
    }
  }

  async function guardarConteo() {
    if (!productoEfectivo || cantidad === '' || !bodega) return
    setGuardando(true)
    try {
      let foto_url: string | null = null
      if (foto) {
        const fd = new FormData()
        fd.append('foto', foto)
        const r = await fetch('/api/almacen/fotos', { method: 'POST', body: fd })
        if (r.ok) { const j = await r.json(); foto_url = j.url }
      }
      const observacion = ubicacion.trim() || null
      const res = await fetch('/api/almacen/conteos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fecha: hoy,
          conteos: [{ producto_id: productoEfectivo.id, conteo_fisico: Number(cantidad), observacion, foto_url }],
          usuario_cedula: usuario?.cedula,
          usuario_nombre: usuario?.nombre,
          tipo_conteo: 'inventario',
        }),
      })
      if (res.ok) {
        setExito(true); setSeleccionado(null); setProductoEfectivo(null)
        setCantidad(''); setUbicacion(''); setBodega(''); setErrorBodega('')
        setFoto(null); setFotoPreview(null)
        cargarConteosHoy()
        setTimeout(() => setExito(false), 3000)
      }
    } catch { /* noop */ }
    finally { setGuardando(false) }
  }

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

  async function eliminarConteo(id: string) {
    setEliminando(id)
    try {
      await fetch(`/api/almacen/conteos?id=${id}`, { method: 'DELETE' })
      cargarConteosHoy()
    } catch { /* noop */ }
    finally { setEliminando(null) }
  }

  const personasHoy = ['todas', ...Array.from(new Set(conteosHoy.map(c => c.contado_por_nombre ?? 'Sin nombre').filter(Boolean)))]
  const conteosFiltrados = conteosHoy.filter(c => {
    const porPersona = filtroPersona === 'todas' || c.contado_por_nombre === filtroPersona
    const q = busquedaConteos.trim().toLowerCase()
    const porBusqueda = !q
      || (c.almacen_productos?.nombre ?? '').toLowerCase().includes(q)
      || (c.almacen_productos?.codigo ?? '').toLowerCase().includes(q)
    return porPersona && porBusqueda
  })

  return (
    <main className="min-h-screen bg-gray-50">

      {/* Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-gray-200 px-5 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => router.push('/almacen')}
            className="p-2 rounded-lg hover:bg-gray-100 transition-all text-gray-500">
            <ArrowLeft size={20} />
          </button>
          <div className="w-px h-6 bg-gray-200" />
          <div className="p-2 rounded-xl bg-blue-50">
            <ScanLine size={20} className="text-blue-600" />
          </div>
          <div>
            <p className="font-black text-gray-900 text-base">Conteo de Inventario</p>
            <p className="text-xs text-gray-500">{usuario.nombre} · {hoy}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {exito && (
            <div className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold bg-green-100 text-green-700 border border-green-200">
              <CheckCircle2 size={14} /> Guardado
            </div>
          )}
          <div className="text-sm px-4 py-2 rounded-xl font-bold bg-blue-50 text-blue-700 border border-blue-200">
            {conteosHoy.length} contados hoy
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 py-6">

        {/* Modal de conteo */}
        {seleccionado && (
          <div className="fixed inset-0 z-40 flex items-center justify-center px-4"
            style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}>
            <div className="w-full max-w-sm bg-white rounded-2xl p-6 shadow-2xl border border-gray-200">

              <div className="flex items-start gap-4 mb-6 pb-5 border-b border-gray-100">
                <div className="p-3 rounded-2xl flex-shrink-0"
                  style={{ background: CAT_STYLE[seleccionado.categoria]?.bg ?? '#f3f4f6' }}>
                  <Package size={28} style={{ color: CAT_STYLE[seleccionado.categoria]?.color ?? '#6b7280' }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-gray-900 font-black text-xl leading-tight">{seleccionado.nombre}</p>
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    <span className="text-sm font-mono text-gray-500">{seleccionado.codigo}</span>
                    {productoEfectivo
                      ? <span className="text-sm font-black px-3 py-0.5 rounded-lg bg-blue-100 text-blue-800">BODEGA {productoEfectivo.bodega}</span>
                      : <span className="text-sm font-bold px-3 py-0.5 rounded-lg bg-amber-100 text-amber-700">Selecciona la bodega ↓</span>
                    }
                  </div>
                </div>
                <button onClick={cancelar} className="text-gray-400 hover:text-gray-700 transition-colors">
                  <X size={20} />
                </button>
              </div>

              <div className="mb-5">
                <label className="text-sm font-black text-gray-700 uppercase tracking-wide block mb-2">
                  Cantidad contada <span className="text-red-500">*</span>
                </label>
                <input
                  type="number" step="0.001" min="0" autoFocus required
                  placeholder="0"
                  value={cantidad}
                  onChange={e => setCantidad(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && cantidad !== '') guardarConteo() }}
                  className="w-full rounded-xl px-4 py-4 text-5xl font-black font-mono text-right focus:outline-none transition-all border-2 text-gray-900 bg-gray-50"
                  style={{ borderColor: cantidad ? '#2563eb' : '#e5e7eb' }}
                />
                <p className="text-sm mt-1 text-right text-gray-500">
                  Unidad: <strong>{seleccionado.unidad_medida}</strong>
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 mb-2">
                <div>
                  <label className="text-sm font-black text-gray-700 uppercase tracking-wide block mb-2">
                    Bodega <span className="text-red-500">*</span>
                    {buscandoBodega && <Loader2 size={12} className="inline ml-1 animate-spin text-blue-500" />}
                  </label>
                  <select
                    value={bodega}
                    onChange={e => cambiarBodega(e.target.value)}
                    className="w-full rounded-xl px-4 py-3 text-xl font-black font-mono focus:outline-none transition-all border-2 cursor-pointer"
                    style={{
                      borderColor: errorBodega ? '#dc2626' : bodega ? '#1d4ed8' : '#e5e7eb',
                      color: errorBodega ? '#dc2626' : '#1e40af',
                      background: errorBodega ? '#fef2f2' : '#eff6ff',
                    }}>
                    <option value="">-- Seleccionar --</option>
                    {['001','002','003','006','008'].map(b => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-sm font-black text-gray-700 uppercase tracking-wide block mb-2">
                    <MapPin size={12} className="inline mr-1" />Ubicación
                    <span className="ml-1 text-gray-400 normal-case font-normal text-xs">(opcional)</span>
                  </label>
                  <input
                    type="text" placeholder="Estante, rack..."
                    value={ubicacion}
                    onChange={e => setUbicacion(e.target.value)}
                    className="w-full rounded-xl px-4 py-3 text-base focus:outline-none transition-all border-2 border-gray-200 text-gray-900 bg-gray-50"
                    onFocus={e => { e.target.style.borderColor = '#d97706' }}
                    onBlur={e => { e.target.style.borderColor = '#e5e7eb' }}
                  />
                </div>
              </div>

              {errorBodega && (
                <div className="mb-4 px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-sm font-bold text-red-700">
                  ⚠ {errorBodega}
                </div>
              )}

              {productoEfectivo && productoEfectivo.id !== seleccionado?.id && !errorBodega && (
                <div className="mb-4 px-3 py-2 rounded-xl bg-green-50 border border-green-200 text-sm font-semibold text-green-700">
                  ✓ Se guardará en Bodega {productoEfectivo.bodega} · {productoEfectivo.nombre}
                </div>
              )}

              {/* Evidencia fotográfica */}
              <div className="mb-5">
                <p className="text-xs font-black uppercase tracking-widest text-gray-500 mb-2">
                  Evidencia fotográfica <span className="normal-case font-normal text-gray-400">(opcional)</span>
                </p>
                <input ref={fotoRef} type="file" accept="image/*" capture="environment"
                  className="hidden" onChange={onFotoChange} />
                {fotoPreview ? (
                  <div className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={fotoPreview} alt="evidencia" className="w-full max-h-48 object-cover rounded-xl border-2 border-green-300" />
                    <button onClick={() => { setFoto(null); setFotoPreview(null); if (fotoRef.current) fotoRef.current.value = '' }}
                      className="absolute top-2 right-2 bg-white rounded-full p-1 shadow border border-gray-200 hover:bg-red-50">
                      <X size={14} className="text-gray-600" />
                    </button>
                  </div>
                ) : (
                  <button onClick={() => fotoRef.current?.click()}
                    className="w-full py-4 rounded-xl border-2 border-dashed border-gray-300 hover:border-blue-400 hover:bg-blue-50 transition-all flex items-center justify-center gap-2 text-gray-500 hover:text-blue-600 font-semibold text-sm">
                    <Camera size={18} />
                    Tomar foto o subir imagen
                  </button>
                )}
              </div>

              <div className="flex gap-3">
                <button onClick={cancelar}
                  className="flex-1 py-3.5 rounded-xl text-sm font-bold border-2 border-gray-200 text-gray-600 hover:bg-gray-50 transition-all">
                  Cancelar
                </button>
                <button onClick={guardarConteo}
                  disabled={guardando || cantidad === '' || !bodega || !!errorBodega || buscandoBodega}
                  className="flex-1 py-3.5 rounded-xl text-sm font-black flex items-center justify-center gap-2 transition-all hover:brightness-110 disabled:opacity-40 text-white"
                  style={{ background: 'linear-gradient(135deg,#1d4ed8,#2563eb)' }}>
                  {guardando ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                  {guardando ? 'Guardando...' : 'Registrar conteo'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Búsqueda */}
        <div className="mb-6">
          <p className="text-xs font-black uppercase tracking-widest mb-3 text-blue-700">
            Buscar producto para contar
          </p>
          <div className="relative">
            <Search size={22} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
            {buscando && <Loader2 size={18} className="absolute right-4 top-1/2 -translate-y-1/2 animate-spin text-blue-500" />}
            <input
              type="text"
              placeholder="Código o nombre del producto..."
              value={busqueda}
              onChange={e => setBusqueda(e.target.value)}
              className="w-full rounded-2xl pl-13 pr-12 py-5 text-xl font-semibold focus:outline-none transition-all border-2 text-gray-900 bg-white shadow-sm"
              style={{ paddingLeft: '3rem', borderColor: busqueda ? '#2563eb' : '#e5e7eb' }}
            />
            {busqueda && (
              <button onClick={() => { setBusqueda(''); setResultados([]) }}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 transition-colors">
                <X size={18} />
              </button>
            )}
          </div>

          {resultados.length > 0 && (
            <div className="mt-2 bg-white rounded-2xl overflow-hidden shadow-lg border border-gray-200">
              {resultados.map((p, i) => {
                const cat = CAT_STYLE[p.categoria] ?? { bg: '#f3f4f6', color: '#6b7280', label: '??' }
                const yaContado = conteosHoy.some(c => c.producto_id === p.id)
                return (
                  <button
                    key={p.id}
                    onClick={() => seleccionar(p)}
                    className="w-full px-5 py-4 flex items-center gap-4 hover:bg-blue-50 transition-all text-left"
                    style={{ borderBottom: i < resultados.length - 1 ? '1px solid #f3f4f6' : 'none' }}>
                    <div className="flex-shrink-0 w-14 h-14 rounded-xl flex items-center justify-center"
                      style={{ background: cat.bg }}>
                      <span className="text-base font-black" style={{ color: cat.color }}>{cat.label}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-lg font-black text-gray-900">{p.nombre}</p>
                        {yaContado && (
                          <span className="text-xs font-bold px-2 py-0.5 rounded-lg bg-green-100 text-green-700">✓ Contado</span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 mt-1">
                        <span className="text-sm font-mono text-gray-500">{p.codigo}</span>
                        <span className="text-sm text-gray-500">{p.unidad_medida}</span>
                      </div>
                    </div>
                    <div className="flex-shrink-0 w-9 h-9 rounded-full bg-blue-100 flex items-center justify-center">
                      <ArrowLeft size={16} className="text-blue-600 rotate-180" />
                    </div>
                  </button>
                )
              })}
            </div>
          )}

          {busqueda && !buscando && resultados.length === 0 && (
            <div className="mt-2 bg-white rounded-2xl px-5 py-6 text-center border border-gray-200">
              <p className="text-base text-gray-500">Sin resultados para <strong>"{busqueda}"</strong></p>
            </div>
          )}
        </div>

        {!busqueda && resultados.length === 0 && conteosHoy.length === 0 && !cargandoHoy && (
          <div className="text-center py-16 rounded-2xl mb-6 bg-white border-2 border-dashed border-gray-200">
            <ScanLine size={56} className="mx-auto mb-4 text-gray-300" />
            <p className="text-xl font-bold text-gray-500">Busca un producto para comenzar</p>
            <p className="text-sm mt-2 text-gray-400">El conteo es a ciegas — no se muestra el stock del sistema</p>
          </div>
        )}

        {/* Conteos del día */}
        {(conteosHoy.length > 0 || cargandoHoy) && (
          <div>
            <div className="flex items-center gap-2 mb-3 flex-wrap">
              <ClipboardList size={20} className="text-green-600" />
              <p className="text-sm font-black uppercase tracking-widest text-green-700">
                Contados hoy — {conteosFiltrados.length} ítem{conteosFiltrados.length !== 1 ? 's' : ''}
                {filtroPersona !== 'todas' && <span className="normal-case font-semibold text-gray-500 ml-1">({conteosHoy.length} total)</span>}
              </p>
            </div>

            {/* Búsqueda en conteos */}
            <div className="relative mb-3">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Buscar en contados hoy..."
                value={busquedaConteos}
                onChange={e => setBusquedaConteos(e.target.value)}
                className="w-full rounded-xl pl-9 pr-3 py-2.5 text-sm focus:outline-none border-2 border-gray-200 text-gray-900 bg-white"
                onFocus={e => { e.target.style.borderColor = '#16a34a' }}
                onBlur={e => { e.target.style.borderColor = '#e5e7eb' }}
              />
              {busquedaConteos && (
                <button onClick={() => setBusquedaConteos('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700">
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Filtro por persona */}
            <div className="flex gap-2 flex-wrap mb-3">
              {personasHoy.map(nombre => (
                <button key={nombre} onClick={() => setFiltroPersona(nombre)}
                  className="text-xs px-3 py-1.5 rounded-xl font-bold transition-all border-2"
                  style={{
                    background:  filtroPersona === nombre ? '#15803d' : 'white',
                    borderColor: filtroPersona === nombre ? '#15803d' : '#e5e7eb',
                    color:       filtroPersona === nombre ? 'white'   : '#6b7280',
                  }}>
                  {nombre === 'todas' ? 'Todos' : nombre}
                </button>
              ))}
            </div>

            {cargandoHoy ? (
              <div className="flex justify-center py-8">
                <Loader2 size={24} className="animate-spin text-blue-500" />
              </div>
            ) : (
              <div className="bg-white rounded-2xl overflow-hidden border border-gray-200 shadow-sm">
                {conteosFiltrados.map((c, i) => {
                  const prod = c.almacen_productos
                  const bodEfectiva = prod?.bodega ?? '—'
                  const obsLimpia   = c.observacion?.replace(/^BOD:\w+\s*\|\s*/, '').replace(/^BOD:\w+$/, '') || null
                  return (
                    <div key={`${c.producto_id}-${c.created_at}-${i}`}
                      className="px-5 py-4 flex items-center gap-4"
                      style={{ borderBottom: i < conteosFiltrados.length - 1 ? '1px solid #f9fafb' : 'none', background: i % 2 === 0 ? 'white' : '#fafafa' }}>
                      <div className="flex-shrink-0 w-14 h-14 rounded-xl flex items-center justify-center bg-blue-100">
                        <span className="text-base font-black text-blue-800">{bodEfectiva}</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-lg font-black text-gray-900 truncate">{prod?.nombre ?? c.producto_id}</p>
                        {obsLimpia && (
                          <div className="flex items-center gap-1 mt-1 text-sm text-gray-500 font-semibold">
                            <MapPin size={12} />{obsLimpia}
                          </div>
                        )}
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          {c.contado_por_nombre && (
                            <span className="text-sm font-bold text-gray-700">👤 {c.contado_por_nombre}</span>
                          )}
                          {c.created_at && (
                            <span className="text-sm text-gray-500">
                              🕐 {new Date(c.created_at).toLocaleString('es-CO', { timeZone: 'America/Bogota', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0 flex flex-col items-end gap-2">
                        <div>
                          <span className="text-4xl font-black text-green-600">{c.conteo_fisico}</span>
                          <span className="text-sm ml-1 text-gray-500">{prod?.unidad_medida ?? ''}</span>
                        </div>
                        <div className="flex gap-2 items-center">
                          {c.foto_url && (
                            <a href={c.foto_url} target="_blank" rel="noreferrer"
                              className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold text-blue-600 hover:bg-blue-50 border border-blue-200 transition-all">
                              <Camera size={12} />
                              Ver foto
                            </a>
                          )}
                          {usuario?.is_privileged && (
                            <button
                              onClick={() => eliminarConteo(c.id)}
                              disabled={eliminando === c.id}
                              className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold text-red-500 hover:bg-red-50 border border-red-200 transition-all disabled:opacity-40">
                              {eliminando === c.id
                                ? <Loader2 size={12} className="animate-spin" />
                                : <Trash2 size={12} />}
                              Eliminar
                            </button>
                          )}
                        </div>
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
