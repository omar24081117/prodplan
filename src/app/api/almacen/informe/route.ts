import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import * as XLSX from 'xlsx'

const CAT_LABEL: Record<string, string> = {
  materia_prima:      'Materias Primas',
  material_empaque:   'Material de Empaque',
  producto_terminado: 'Productos Manufacturados',
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const desde   = searchParams.get('desde')
  const hasta   = searchParams.get('hasta')
  const exportar = searchParams.get('exportar') === 'true'

  if (!desde || !hasta) return NextResponse.json({ error: 'desde y hasta requeridos' }, { status: 400 })

  const supabase = await createClient()
  const PAGE = 1000

  // Todos los productos activos (paginados — Supabase limita a 1000 por query)
  type ProdRaw = { id: string; codigo: string; nombre: string; categoria: string; bodega: string; unidad_medida: string; costo_unitario: number; stock_sistema: number }
  let productos: ProdRaw[] = []
  {
    let p = 0
    while (true) {
      const { data, error } = await supabase
        .from('almacen_productos')
        .select('id, codigo, nombre, categoria, bodega, unidad_medida, costo_unitario, stock_sistema')
        .eq('activo', true)
        .order('categoria')
        .order('nombre')
        .range(p * PAGE, (p + 1) * PAGE - 1)
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      if (!data || data.length === 0) break
      productos = productos.concat(data as ProdRaw[])
      if (data.length < PAGE) break
      p++
    }
  }

  // Todos los conteos en el rango (paginados), ordenados por fecha desc para quedarnos con el más reciente
  type ConteoRaw = { producto_id: string; fecha: string; conteo_fisico: number; contado_por_nombre: string | null; observacion: string | null }
  let conteos: ConteoRaw[] = []
  let page = 0
  while (true) {
    const { data, error } = await supabase
      .from('almacen_conteos')
      .select('producto_id, fecha, conteo_fisico, contado_por_nombre, observacion')
      .gte('fecha', desde)
      .lte('fecha', hasta)
      .order('fecha', { ascending: false })
      .range(page * PAGE, (page + 1) * PAGE - 1)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    if (!data || data.length === 0) break
    conteos = conteos.concat(data as ConteoRaw[])
    if (data.length < PAGE) break
    page++
  }

  // Mapa: suma de todos los conteos por producto (múltiples personas/ubicaciones)
  type ConteoAcum = { conteo_fisico: number; fecha: string; contado_por_nombre: string | null; observacion: string | null }
  const conteoMap: Record<string, ConteoAcum> = {}
  for (const c of conteos) {
    if (!conteoMap[c.producto_id]) {
      conteoMap[c.producto_id] = { conteo_fisico: c.conteo_fisico, fecha: c.fecha, contado_por_nombre: c.contado_por_nombre, observacion: c.observacion }
    } else {
      conteoMap[c.producto_id].conteo_fisico += c.conteo_fisico
      // Conservar la fecha/persona más reciente
      if (c.fecha >= conteoMap[c.producto_id].fecha) {
        conteoMap[c.producto_id].fecha = c.fecha
        conteoMap[c.producto_id].contado_por_nombre = c.contado_por_nombre
      }
    }
  }

  // Resultado: todos los productos con estado de conteo
  const resultado = productos.map(p => {
    const c = conteoMap[p.id]
    const conteo_fisico    = c?.conteo_fisico ?? null
    const diferencia       = conteo_fisico !== null ? Math.round((conteo_fisico - p.stock_sistema) * 10000) / 10000 : null
    const valor_diferencia = diferencia !== null ? Math.round(diferencia * p.costo_unitario * 100) / 100 : null
    return {
      id:              p.id,
      codigo:          p.codigo,
      nombre:          p.nombre,
      categoria:       p.categoria,
      bodega:          p.bodega,
      unidad_medida:   p.unidad_medida,
      costo_unitario:  p.costo_unitario,
      stock_sistema:   p.stock_sistema,
      conteo_fisico,
      diferencia,
      valor_diferencia,
      fecha_conteo:    c?.fecha ?? null,
      contado_por:     c?.contado_por_nombre ?? null,
      ubicacion:       c?.observacion ?? null,
    }
  })

  const contados    = resultado.filter(p => p.conteo_fisico !== null).length
  const noContados  = resultado.length - contados
  const totalAjuste = resultado.reduce((s, p) => s + (p.valor_diferencia ?? 0), 0)

  if (!exportar) {
    return NextResponse.json({ desde, hasta, total: resultado.length, contados, noContados, totalAjuste, productos: resultado })
  }

  // ── Exportar Excel ──
  const wb = XLSX.utils.book_new()

  const rows = resultado.map(p => ({
    'CATEGORÍA':       CAT_LABEL[p.categoria] ?? p.categoria,
    'CÓDIGO':          p.codigo,
    'PRODUCTO':        p.nombre,
    'BODEGA':          p.bodega,
    'UM':              p.unidad_medida,
    'STOCK SISTEMA':   p.stock_sistema,
    'CONTEO FÍSICO':   p.conteo_fisico !== null ? p.conteo_fisico : 'NO CONTADO',
    'DIFERENCIA':      p.diferencia !== null ? p.diferencia : '',
    'COSTO UNIT.':     p.costo_unitario,
    'VALOR AJUSTE ($)': p.valor_diferencia !== null ? Math.round(p.valor_diferencia) : '',
    'CONTADO POR':     p.contado_por ?? '',
    'FECHA CONTEO':    p.fecha_conteo ?? '',
    'ESTADO':          p.conteo_fisico === null ? 'NO CONTADO' : p.diferencia === 0 ? 'OK' : (p.diferencia ?? 0) > 0 ? 'SOBRANTE' : 'FALTANTE',
  }))

  const ws = XLSX.utils.json_to_sheet(rows)
  ws['!cols'] = [{ wch:22 },{ wch:14 },{ wch:36 },{ wch:10 },{ wch:6 },{ wch:14 },{ wch:14 },{ wch:12 },{ wch:14 },{ wch:16 },{ wch:24 },{ wch:14 },{ wch:12 }]
  XLSX.utils.book_append_sheet(wb, ws, 'Inventario Físico')

  // Hoja solo no contados
  const noContadosRows = rows.filter(r => r['ESTADO'] === 'NO CONTADO')
  if (noContadosRows.length > 0) {
    const wsNC = XLSX.utils.json_to_sheet(noContadosRows)
    wsNC['!cols'] = ws['!cols']
    XLSX.utils.book_append_sheet(wb, wsNC, 'No Contados')
  }

  const buffer = XLSX.write(wb, { bookType: 'xlsx', type: 'buffer' })
  return new NextResponse(buffer, {
    status: 200,
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="inventario-fisico_${desde}_${hasta}.xlsx"`,
    },
  })
}
