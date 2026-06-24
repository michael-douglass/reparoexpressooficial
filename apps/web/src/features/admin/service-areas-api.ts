import type { ServiceArea, ServiceAreaShapeType } from '@reparo/shared';
import { supabase } from '@reparo/supabase';
import type { DrawnServiceArea } from '@/components/maps/service-area-drawer';

export async function listServiceAreas(): Promise<ServiceArea[]> {
  const { data, error } = await supabase
    .from('service_areas')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as ServiceArea[];
}

export async function listActiveServiceAreas(): Promise<ServiceArea[]> {
  const { data, error } = await supabase
    .from('service_areas')
    .select('*')
    .eq('is_active', true)
    .order('name');

  if (error) throw error;
  return (data ?? []) as ServiceArea[];
}

export async function createServiceArea(
  name: string,
  shape: DrawnServiceArea,
): Promise<ServiceArea> {
  const { data, error } = await supabase
    .from('service_areas')
    .insert({
      name,
      shape_type: shape.shape_type as ServiceAreaShapeType,
      center_lat: shape.center_lat ?? null,
      center_lng: shape.center_lng ?? null,
      radius_m: shape.radius_m ?? null,
      coordinates: shape.coordinates ?? null,
      is_active: true,
    })
    .select()
    .single();

  if (error) throw error;
  return data as ServiceArea;
}

export async function toggleServiceAreaActive(id: string, isActive: boolean): Promise<void> {
  const { error } = await supabase
    .from('service_areas')
    .update({ is_active: isActive })
    .eq('id', id);

  if (error) throw error;
}

export async function deleteServiceArea(id: string): Promise<void> {
  const { error } = await supabase.from('service_areas').delete().eq('id', id);
  if (error) throw error;
}
