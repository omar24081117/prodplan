import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'

// GET — estadísticas para mostrar en la confirmación
export async function GET() {
  const supabase = createAdminClient()

  const { count: totalConteos } = await supabase
    .from('almacen_conteos')
    .select('*', { count: 'exact', head: true })

  const { data: fechas } = await supabase
    .from('almacen_conteos')
    .select('fecha')
    .order('fecha', { ascending: false })
    .limit(1)

  const { data: primera } = await supabase
    .from('almacen_conteos')
    .select('fecha')
    .order('fecha', { ascending: true })
    .limit(1)

  return NextResponse.json({
    total_conteos:  totalConteos ?? 0,
    ultima_fecha:   fechas?.[0]?.fecha ?? null,
    primera_fecha:  primera?.[0]?.fecha ?? null,
  })
}

// DELETE — elimina todos los conteos (reinicio completo)
export async function DELETE(request: NextRequest) {
  const supabase = createAdminClient()

  const { error } = await supabase
    .from('almacen_conteos')
    .delete()
    .neq('id', '00000000-0000-0000-0000-000000000000') // condición siempre true para borrar todo

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ ok: true, mensaje: 'Conteos eliminados correctamente. Puedes cargar un nuevo inventario.' })
}
