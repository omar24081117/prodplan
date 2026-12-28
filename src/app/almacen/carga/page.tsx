'use client'

import { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft, Upload, CheckCircle2, AlertTriangle, Loader2,
  FileSpreadsheet, ChevronRight, RotateCcw, Trash2, X, Shield
} from 'lucide-react'

type Usuario = { cedula: string; nombre: string; rol: string; is_privileged: boolean }
const SESSION_KEY = 'almacen_usuario'

export default function CargaPage() {
  const router   = useRouter()
  const fileRef  = useRef<HTMLInputElement>(null)

  const [usuario,   setUsuario]   = useState<Usuario | null>(null)
  const [checking,  setChecking]  = useState(true)
  const [archivo,   setArchivo]   = useState<File | null>(null)
  const [cargando,  setCargando]  = useState(false)
  const [resultado, setResultado] = useState<{ cargados: number; total_filas: number; total_items: number; bodegas: string[]; mensaje: string } | null>(null)
  const [error,     setError]     = useState('')
  const [drag,      setDrag]      = useState(false)

  // Reiniciar
  const [stats,          setStats]          = useState<{ total_conteos: number; total_productos: number; ultima_fecha: string | null; primera_fecha: string | null } | null>(null)
  const [loadingStats,   setLoadingStats]   = useState(false)
  const [modalReinicio,  setModalReinicio]  = useState(false)
  const [reiniciando,    setReiniciando]    = useState(false)
  const [reinicioOk,     setReinicioOk]     = useState(false)

  useEffect(() => {
    try { const s = localStorage.getItem(SESSION_KEY); if (s) setUsuario(JSON.parse(s)) } catch { /* noop */ }
    setChecking(false)
  }, [])

  async function cargarStats() {
    setLoadingStats(true)
    try {
      const res  = await fetch('/api/almacen/reiniciar')
      const data = await res.json()
      setStats(data)
    } catch { /* noop */ }
    finally { setLoadingStats(false) }
  }

  async function abrirModal() {
    await cargarStats()
    setModalReinicio(true)
  }

  async function confirmarReinicio() {
    setReiniciando(true)
    try {
      const res = await fetch('/api/almacen/reiniciar', { method: 'DELETE' })
      if (res.ok) {
        setReinicioOk(true)
        setStats(prev => prev ? { ...prev, total_conteos: 0 } : null)
        setTimeout(() => { setModalReinicio(false); setReinicioOk(false) }, 2000)
      }
    } catch { /* noop */ }
    finally { setReiniciando(false) }
  }

  async function cargar(e: React.FormEvent) {
    e.preventDefault()
    if (!archivo) return
    setCargando(true); setError(''); setResultado(null)
    const fd = new FormData(); fd.append('file', archivo)
    try {
      const res  = await fetch('/api/almacen/cargar', { method: 'POST', body: fd })
      const data = await res.json()
      if (!res.ok) { setError(data.error || 'Error al cargar'); return }
      setResultado(data)
    } catch { setError('Error de conexión') }
    finally { setCargando(false) }
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault(); setDrag(false)
    const f = e.dataTransfer.files?.[0]
    if (f && (f.name.endsWith('.xlsx') || f.name.endsWith('.xls'))) {
      setArchivo(f); setResultado(null); setError('')
    }
  }

  if (checking) return (
    <div className="min-h-screen flex items-center justify-center bg-white">
      <Loader2 size={28} className="animate-spin text-amber-500" />
    </div>
  )
  if (!usuario) return (
    <div className="min-h-screen flex items-center justify-center bg-white">
      <button onClick={() => router.push('/almacen')} className="text-sm font-semibold text-amber-600 underline">
        Ir al inicio
      </button>
    </div>
  )

  const cols   = ['Referencia','Desc. item','Bodega','U.M.','Cant. existencia','Costo prom. uni.']
  const sample = ['11101','ACEITE ESENCIAL BERGAMOTA','001','GR','2.972,00','$235,56']

  return (
    <main className="min-h-screen bg-gray-50">

      {/* Modal confirmación reinicio */}
      {modalReinicio && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4"
          style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}>
          <div className="w-full max-w-md bg-white rounded-2xl p-7 shadow-2xl border-2 border-red-200">

            {reinicioOk ? (
              <div className="text-center py-4">
                <CheckCircle2 size={48} className="mx-auto mb-3 text-green-500" />
                <p className="text-xl font-black text-gray-900">¡Reinicio completado!</p>
                <p className="text-sm mt-2 text-gray-500">Los conteos fueron eliminados. Listo para nuevo inventario.</p>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between mb-5">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-red-100">
                      <Trash2 size={22} className="text-red-600" />
                    </div>
                    <p className="text-lg font-black text-gray-900">Reiniciar Inventario</p>
                  </div>
                  <button onClick={() => setModalReinicio(false)} className="text-gray-400 hover:text-gray-700">
                    <X size={20} />
                  </button>
                </div>

                {loadingStats ? (
                  <div className="flex justify-center py-6">
                    <Loader2 size={24} className="animate-spin text-gray-400" />
                  </div>
                ) : stats && (
                  <div className="rounded-xl p-4 mb-5 bg-red-50 border border-red-200">
                    <p className="text-sm font-bold text-red-800 mb-3">Se eliminará permanentemente:</p>
                    <div className="flex gap-6 flex-wrap">
                      <div>
                        <p className="text-3xl font-black text-red-600">{stats.total_productos.toLocaleString('es-CO')}</p>
                        <p className="text-xs text-red-700 font-semibold">productos del sistema</p>
                      </div>
                      <div>
                        <p className="text-3xl font-black text-red-600">{stats.total_conteos.toLocaleString('es-CO')}</p>
                        <p className="text-xs text-red-700 font-semibold">conteos registrados</p>
                      </div>
                      {stats.primera_fecha && stats.ultima_fecha && (
                        <div className="flex-1">
                          <p className="text-sm font-bold text-red-800">Período de conteos:</p>
                          <p className="text-sm text-red-700">{stats.primera_fecha} → {stats.ultima_fecha}</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div className="rounded-xl p-4 mb-5 bg-amber-50 border border-amber-200">
                  <p className="text-sm font-bold text-amber-800 flex items-center gap-2">
                    <Shield size={14} /> Los conteos históricos siguen disponibles en el Informe por rango de fechas
                  </p>
                  <p className="text-xs text-amber-700 mt-1">
                    Los registros en la base de datos no se pierden. Después del cierre, carga el nuevo Excel para comenzar el inventario.
                  </p>
                </div>

                <div className="flex gap-3">
                  <button onClick={() => setModalReinicio(false)}
                    className="flex-1 py-3.5 rounded-xl text-sm font-bold border-2 border-gray-200 text-gray-600 hover:bg-gray-50 transition-all">
                    Cancelar
                  </button>
                  <button onClick={confirmarReinicio} disabled={reiniciando}
                    className="flex-1 py-3.5 rounded-xl text-sm font-black flex items-center justify-center gap-2 transition-all bg-red-600 hover:bg-red-700 text-white disabled:opacity-50">
                    {reiniciando ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                    {reiniciando ? 'Cerrando inventario...' : 'Sí, cerrar y limpiar todo'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-30 bg-white border-b-2 border-amber-100 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => router.push('/almacen')}
            className="p-2 rounded-lg hover:bg-gray-100 transition-all text-gray-500">
            <ArrowLeft size={20} />
          </button>
          <div className="w-px h-6 bg-gray-200" />
          <div className="p-2 rounded-xl bg-amber-50">
            <Upload size={20} className="text-amber-600" />
          </div>
          <div>
            <p className="font-black text-gray-900 text-base">Carga de Inventario</p>
            <p className="text-xs text-gray-500">Importar productos desde Excel ERP · {usuario.nombre}</p>
          </div>
        </div>
        {/* Botón reiniciar */}
        <button onClick={abrirModal}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold border-2 border-red-200 text-red-600 hover:bg-red-50 transition-all">
          <RotateCcw size={15} />
          Reiniciar inventario
        </button>
      </header>

      <div className="max-w-2xl mx-auto px-6 py-8 pb-16">

        {/* Banner reiniciar */}
        <div className="rounded-2xl p-5 mb-6 bg-white border-2 border-red-100 flex items-start gap-4">
          <div className="p-3 rounded-xl bg-red-50 flex-shrink-0">
            <RotateCcw size={24} className="text-red-500" />
          </div>
          <div className="flex-1">
            <p className="text-base font-black text-gray-900">¿Vas a iniciar un nuevo inventario?</p>
            <p className="text-sm text-gray-600 mt-1">
              Primero reinicia los conteos anteriores, luego sube el nuevo archivo Excel.
              Los datos históricos quedan guardados y consultables en el Informe.
            </p>
          </div>
          <button onClick={abrirModal}
            className="flex-shrink-0 px-4 py-2 rounded-xl text-sm font-black bg-red-600 text-white hover:bg-red-700 transition-all">
            Reiniciar
          </button>
        </div>

        {/* Formato esperado */}
        <div className="rounded-2xl p-5 mb-6 bg-white border border-gray-200 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-1 h-6 rounded-full bg-amber-500" />
            <p className="text-base font-black text-gray-900 uppercase tracking-wide">Formato esperado del archivo</p>
          </div>

          <div className="rounded-xl overflow-hidden mb-4 border border-gray-200">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-amber-50">
                    {cols.map(h => (
                      <th key={h} className="px-4 py-3 text-left font-black whitespace-nowrap text-amber-800 border-b border-amber-100">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr className="bg-white">
                    {sample.map((v, i) => (
                      <td key={i} className="px-4 py-3 whitespace-nowrap font-mono text-gray-700">{v}</td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {[
              'Mismo ítem en varias bodegas → existencias sumadas automáticamente',
              'Números colombianos ($2.500,00) convertidos correctamente',
              'MATERIAS PRIMAS · MATERIAL DE EMPAQUE · PRODUCTOS MANUFACTURADOS',
              'Mano de Obra y Ajustes en Costo se omiten automáticamente',
            ].map((text, i) => (
              <div key={i} className="flex items-start gap-2 text-sm text-gray-600">
                <span className="text-amber-500 font-black flex-shrink-0">✦</span>
                <span>{text}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Zona de carga */}
        <form onSubmit={cargar} className="flex flex-col gap-4">
          <div
            onClick={() => fileRef.current?.click()}
            onDragOver={e => { e.preventDefault(); setDrag(true) }}
            onDragLeave={() => setDrag(false)}
            onDrop={onDrop}
            className="rounded-2xl flex flex-col items-center justify-center gap-4 cursor-pointer transition-all bg-white"
            style={{
              border: `2px dashed ${archivo ? '#d97706' : drag ? '#d97706' : '#e5e7eb'}`,
              minHeight: '220px',
              background: drag ? '#fffbeb' : archivo ? '#fffbeb' : 'white',
            }}>
            <div className="p-5 rounded-2xl"
              style={{ background: archivo ? 'rgba(217,119,6,0.1)' : '#f8fafc', border: `1px solid ${archivo ? 'rgba(217,119,6,0.3)' : '#e5e7eb'}` }}>
              <FileSpreadsheet size={44} style={{ color: archivo ? '#d97706' : '#94a3b8' }} />
            </div>
            {archivo ? (
              <div className="text-center">
                <p className="text-lg font-black text-amber-700">{archivo.name}</p>
                <p className="text-sm mt-1 text-gray-500">{(archivo.size / 1024).toFixed(1)} KB · listo para cargar</p>
              </div>
            ) : (
              <div className="text-center">
                <p className="text-xl font-bold text-gray-700">Arrastra tu archivo aquí</p>
                <p className="text-base mt-1 text-gray-400">o haz clic para seleccionar · .xlsx · .xls</p>
              </div>
            )}
            <input ref={fileRef} type="file" accept=".xlsx,.xls" className="hidden"
              onChange={e => { setArchivo(e.target.files?.[0] ?? null); setResultado(null); setError('') }} />
          </div>

          {error && (
            <div className="flex items-center gap-2 text-sm px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-semibold">
              <AlertTriangle size={16} className="flex-shrink-0" /> {error}
            </div>
          )}

          {resultado && (
            <div className="rounded-2xl p-6 bg-green-50 border-2 border-green-200">
              <div className="flex items-center gap-2 mb-3">
                <CheckCircle2 size={22} className="text-green-600" />
                <p className="text-lg font-black text-green-700">Carga completada</p>
              </div>
              <p className="text-sm text-gray-700 mb-4">{resultado.mensaje}</p>
              <div className="flex gap-6">
                <div className="text-center">
                  <p className="text-3xl font-black text-green-600">{resultado.total_items}</p>
                  <p className="text-sm text-gray-500 font-semibold">productos únicos</p>
                </div>
                <div className="w-px bg-green-200" />
                <div className="text-center">
                  <p className="text-3xl font-black text-gray-600">{resultado.total_filas}</p>
                  <p className="text-sm text-gray-500 font-semibold">filas procesadas</p>
                </div>
                <div className="w-px bg-green-200" />
                <div className="text-center">
                  <p className="text-3xl font-black text-amber-600">{resultado.bodegas?.length ?? 0}</p>
                  <p className="text-sm text-gray-500 font-semibold">bodegas</p>
                </div>
              </div>
            </div>
          )}

          <button type="submit" disabled={!archivo || cargando}
            className="flex items-center justify-center gap-3 font-black rounded-2xl py-5 text-lg transition-all hover:brightness-110 disabled:opacity-30 uppercase tracking-wider text-white"
            style={{ background: 'linear-gradient(135deg,#92400e,#b45309,#d97706)', boxShadow: '0 4px 20px rgba(217,119,6,0.3)' }}>
            {cargando ? <Loader2 size={22} className="animate-spin" /> : <Upload size={22} />}
            {cargando ? 'Procesando archivo...' : 'Cargar al sistema'}
            {!cargando && <ChevronRight size={20} />}
          </button>
        </form>
      </div>
    </main>
  )
}
