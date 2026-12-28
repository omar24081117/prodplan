import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const categoria   = searchParams.get('categoria')
  const soloActivos = searchParams.get('activos') !== 'false'
  const busqueda    = searchParams.get('q')
  const limit       = parseInt(searchParams.get('limit') ?? '0') || 0
  const codigoExacto = searchParams.get('codigo')
  const bodegaExacta = searchParams.get('bodega')

  const supabase = await createClient()
  let q = supabase
    .from('almacen_productos')
    .select('id, codigo, nombre, categoria, bodega, unidad_medida, costo_unitario, stock_sistema, activo')
    .order('categoria')
    .order('nombre')

  if (soloActivos)   q = q.eq('activo', true)
  if (categoria)     q = q.eq('categoria', categoria)
  if (busqueda)      q = q.or(`nombre.ilike.%${busqueda}%,codigo.ilike.%${busqueda}%`)
  if (codigoExacto)  q = q.eq('codigo', codigoExacto)
  if (bodegaExacta)  q = q.eq('bodega', bodegaExacta)
  if (limit > 0)     q = q.limit(limit)

  const { data, error } = await q
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

export async function PATCH(request: NextRequest) {
  const { id, ...campos } = await request.json()
  if (!id) return NextResponse.json({ error: 'ID requerido' }, { status: 400 })

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('almacen_productos')
    .update({ ...campos, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}
