import type {
  AdminRegistration,
  AdminRegistrationClientInfo,
  AdminRegistrationProviderInfo,
  AppRole,
  ClientAddress,
  Profile,
  ProviderPendingProfileData,
} from '@reparo/shared';
import { supabase, type Database } from '@reparo/supabase';
import {
  mapPendingProfileForAdmin,
  parseProviderPendingProfileData,
} from '@/features/provider/provider-pending-profile';

type ProviderUpdate = Database['public']['Tables']['providers']['Update'];

type ProviderBaseRow = {
  id: string;
  user_id: string;
  name: string;
  phone: string | null;
  bio: string | null;
  address: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
  is_approved: boolean;
  is_online: boolean;
  is_blocked: boolean;
  rating: number;
  total_reviews: number;
  rejection_reason: string | null;
  approval_request_type: 'initial' | 'update' | null;
  approval_requested_at: string | null;
  pending_profile_data: unknown;
};

type ClientRow = {
  user_id: string;
  phone: string | null;
  addresses: ClientAddress[] | null;
};

function mapClientInfo(row: ClientRow): AdminRegistrationClientInfo {
  return {
    phone: row.phone,
    addresses: Array.isArray(row.addresses) ? row.addresses : [],
  };
}

async function syncProviderQualifications(
  providerId: string,
  professionIds: string[],
  subServiceIds: string[],
) {
  const { error: deleteProfessionsError } = await supabase
    .from('provider_professions')
    .delete()
    .eq('provider_id', providerId);
  if (deleteProfessionsError) throw deleteProfessionsError;

  const { error: deleteSubServicesError } = await supabase
    .from('provider_sub_services')
    .delete()
    .eq('provider_id', providerId);
  if (deleteSubServicesError) throw deleteSubServicesError;

  if (professionIds.length > 0) {
    const { error } = await supabase
      .from('provider_professions')
      .insert(professionIds.map((professionId) => ({ provider_id: providerId, profession_id: professionId })));
    if (error) throw error;
  }

  if (subServiceIds.length > 0) {
    const { error } = await supabase
      .from('provider_sub_services')
      .insert(subServiceIds.map((subServiceId) => ({ provider_id: providerId, sub_service_id: subServiceId })));
    if (error) throw error;
  }
}

export async function fetchAllProfiles(): Promise<Profile[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as Profile[];
}

async function fetchProviderDetailsByUserId(): Promise<Map<string, AdminRegistrationProviderInfo>> {
  const [providersRes, professionsRes, subServicesRes, providerProfessionsRes, providerSubServicesRes] =
    await Promise.all([
      supabase.from('providers').select(`
        id,
        user_id,
        name,
        phone,
        bio,
        address,
        neighborhood,
        city,
        state,
        is_approved,
        is_online,
        is_blocked,
        rating,
        total_reviews,
        rejection_reason,
        approval_request_type,
        approval_requested_at,
        pending_profile_data
      `),
      supabase.from('professions').select('id, name'),
      supabase.from('sub_services').select('id, name'),
      supabase.from('provider_professions').select('provider_id, profession_id'),
      supabase.from('provider_sub_services').select('provider_id, sub_service_id'),
    ]);

  if (providersRes.error) throw providersRes.error;
  if (professionsRes.error) throw professionsRes.error;
  if (subServicesRes.error) throw subServicesRes.error;
  if (providerProfessionsRes.error) throw providerProfessionsRes.error;
  if (providerSubServicesRes.error) throw providerSubServicesRes.error;

  const professionNames = new Map(
    (professionsRes.data ?? []).map((item) => [item.id, item.name as string]),
  );
  const subServiceNames = new Map(
    (subServicesRes.data ?? []).map((item) => [item.id, item.name as string]),
  );

  const professionsByProviderId = new Map<string, string[]>();
  for (const row of providerProfessionsRes.data ?? []) {
    const name = professionNames.get(row.profession_id);
    if (!name) continue;
    const current = professionsByProviderId.get(row.provider_id) ?? [];
    current.push(name);
    professionsByProviderId.set(row.provider_id, current);
  }

  const subServicesByProviderId = new Map<string, string[]>();
  for (const row of providerSubServicesRes.data ?? []) {
    const name = subServiceNames.get(row.sub_service_id);
    if (!name) continue;
    const current = subServicesByProviderId.get(row.provider_id) ?? [];
    current.push(name);
    subServicesByProviderId.set(row.provider_id, current);
  }

  const providersByUserId = new Map<string, AdminRegistrationProviderInfo>();
  for (const row of (providersRes.data ?? []) as ProviderBaseRow[]) {
    const pendingData = parseProviderPendingProfileData(row.pending_profile_data);

    providersByUserId.set(row.user_id, {
      phone: row.phone,
      bio: row.bio,
      address: row.address,
      neighborhood: row.neighborhood,
      city: row.city,
      state: row.state,
      is_approved: row.is_approved,
      is_online: row.is_online,
      is_blocked: row.is_blocked,
      rating: row.rating,
      total_reviews: row.total_reviews,
      rejection_reason: row.rejection_reason,
      approval_request_type: row.approval_request_type,
      approval_requested_at: row.approval_requested_at,
      pendingProfile:
        row.approval_request_type === 'update' && pendingData
          ? mapPendingProfileForAdmin(pendingData, professionNames, subServiceNames)
          : null,
      professions: professionsByProviderId.get(row.id) ?? [],
      subServices: subServicesByProviderId.get(row.id) ?? [],
    });
  }

  return providersByUserId;
}

export async function fetchAllRegistrations(): Promise<AdminRegistration[]> {
  const [profiles, providersByUserId, clientsRes] = await Promise.all([
    fetchAllProfiles(),
    fetchProviderDetailsByUserId(),
    supabase.from('clients').select('user_id, phone, addresses'),
  ]);

  if (clientsRes.error) throw clientsRes.error;

  const clientsByUserId = new Map(
    ((clientsRes.data ?? []) as ClientRow[]).map((row) => [row.user_id, mapClientInfo(row)]),
  );

  return profiles.map((profile) => ({
    ...profile,
    providerInfo: providersByUserId.get(profile.id),
    clientInfo: clientsByUserId.get(profile.id),
  }));
}

export async function createRegistration(input: {
  email: string;
  password: string;
  fullName: string;
  role: AppRole;
}): Promise<string> {
  const { data, error } = await supabase.rpc('admin_create_registration', {
    p_email: input.email,
    p_password: input.password,
    p_full_name: input.fullName,
    p_role: input.role,
  });

  if (error) throw error;
  return data as string;
}

export async function updateRegistrationRole(userId: string, role: AppRole): Promise<void> {
  const { error } = await supabase.rpc('admin_update_registration_role', {
    p_user_id: userId,
    p_role: role,
  });

  if (error) throw error;
}

export async function deleteRegistration(userId: string): Promise<void> {
  const { error } = await supabase.rpc('admin_delete_registration', {
    p_user_id: userId,
  });

  if (error) throw error;
}

export async function resetRegistrationPassword(
  userId: string,
  password: string,
  profile: { email: string | null; fullName: string | null; role: AppRole },
): Promise<string> {
  const { data, error } = await supabase.rpc('admin_reset_registration_password', {
    p_user_id: userId,
    p_password: password,
    p_email: profile.email ?? undefined,
    p_full_name: profile.fullName ?? undefined,
    p_role: profile.role,
  });

  if (error) throw error;
  return (data as string) ?? userId;
}

export async function fetchPendingProviderApprovalsCount(): Promise<number> {
  const { count, error } = await supabase
    .from('providers')
    .select('id', { count: 'exact', head: true })
    .not('approval_request_type', 'is', null);

  if (error) {
    if (
      error.message.includes('approval_request_type') ||
      error.code === '42703'
    ) {
      const fallback = await supabase
        .from('providers')
        .select('id', { count: 'exact', head: true })
        .eq('is_approved', false);
      if (fallback.error) throw fallback.error;
      return fallback.count ?? 0;
    }
    throw error;
  }

  return count ?? 0;
}

export async function approveProviderRegistration(userId: string): Promise<void> {
  const { data: provider, error: fetchError } = await supabase
    .from('providers')
    .select('id, approval_request_type, pending_profile_data')
    .eq('user_id', userId)
    .single();

  if (fetchError) throw fetchError;

  const pendingData = parseProviderPendingProfileData(provider.pending_profile_data);

  if (provider.approval_request_type === 'update' && pendingData) {
    const providerUpdate: ProviderUpdate = {
      name: pendingData.name,
      phone: pendingData.phone,
      bio: pendingData.bio,
      address: pendingData.address,
      neighborhood: pendingData.neighborhood,
      city: pendingData.city,
      state: pendingData.state,
      latitude: pendingData.latitude,
      longitude: pendingData.longitude,
      is_approved: true,
      approval_request_type: null,
      approval_requested_at: null,
      pending_profile_data: null,
      rejection_reason: null,
      updated_at: new Date().toISOString(),
      ...(pendingData.photo_url ? { photo_url: pendingData.photo_url } : {}),
    };

    const { error: updateError } = await supabase
      .from('providers')
      .update(providerUpdate)
      .eq('user_id', userId);
    if (updateError) throw updateError;

    await syncProviderQualifications(
      provider.id,
      pendingData.profession_ids,
      pendingData.sub_service_ids,
    );

    if (pendingData.photo_url) {
      const { error: profileError } = await supabase
        .from('profiles')
        .update({ avatar_url: pendingData.photo_url, updated_at: new Date().toISOString() })
        .eq('id', userId);
      if (profileError) throw profileError;
    }

    return;
  }

  const { error } = await supabase
    .from('providers')
    .update({
      is_approved: true,
      is_online: false,
      approval_request_type: null,
      approval_requested_at: null,
      pending_profile_data: null,
      rejection_reason: null,
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', userId);

  if (error) throw error;
}

export async function rejectProviderRegistration(
  userId: string,
  requestType: 'initial' | 'update',
  reason?: string,
): Promise<void> {
  if (requestType === 'update') {
    const { error } = await supabase
      .from('providers')
      .update({
        approval_request_type: null,
        approval_requested_at: null,
        pending_profile_data: null,
        rejection_reason: reason?.trim() || 'Alteração de cadastro não aprovada.',
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId);

    if (error) throw error;
    return;
  }

  const { error } = await supabase
    .from('providers')
    .update({
      is_approved: false,
      is_online: false,
      approval_request_type: null,
      approval_requested_at: null,
      pending_profile_data: null,
      rejection_reason: reason?.trim() || 'Cadastro não aprovado.',
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', userId);

  if (error) throw error;
}

export type { ProviderPendingProfileData };
