import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'

// GET — estadísticas para mostrar en la confirmación
export async function GET() {
  const supabase = createAdminClient()

  const [
    { count: totalConteos },
    { count: totalProductos },
    { data: fechas },
    { data: primera },
  ] = await Promise.all([
    supabase.from('almacen_conteos').select('*', { count: 'exact', head: true }),
    supabase.from('almacen_productos').select('*', { count: 'exact', head: true }),
    supabase.from('almacen_conteos').select('fecha').order('fecha', { ascending: false }).limit(1),
    supabase.from('almacen_conteos').select('fecha').order('fecha', { ascending: true }).limit(1),
  ])

  return NextResponse.json({
    total_conteos:   totalConteos   ?? 0,
    total_productos: totalProductos ?? 0,
    ultima_fecha:    fechas?.[0]?.fecha ?? null,
    primera_fecha:   primera?.[0]?.fecha ?? null,
  })
}

// DELETE — elimina conteos Y productos (cierre total, inicio desde cero)
export async function DELETE(request: NextRequest) {
  const supabase = createAdminClient()

  // 1. Borrar conteos primero (tienen FK a productos)
  const { error: errConteos } = await supabase
    .from('almacen_conteos')
    .delete()
    .neq('id', '00000000-0000-0000-0000-000000000000')

  if (errConteos) return NextResponse.json({ error: errConteos.message }, { status: 500 })

  // 2. Borrar productos
  const { error: errProductos } = await supabase
    .from('almacen_productos')
    .delete()
    .neq('id', '00000000-0000-0000-0000-000000000000')

  if (errProductos) return NextResponse.json({ error: errProductos.message }, { status: 500 })

  return NextResponse.json({ ok: true, mensaje: 'Inventario cerrado. Carga el nuevo archivo Excel para comenzar.' })
}
