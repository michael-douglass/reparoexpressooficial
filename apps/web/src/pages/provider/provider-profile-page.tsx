import { useEffect, useMemo, useState } from 'react';
import { Check, Loader2, Navigation, Pencil, Search } from 'lucide-react';
import type { Profession, Provider, SubService } from '@reparo/shared';
import { providerProfileSchema } from '@reparo/shared';
import { supabase } from '@reparo/supabase';
import { useAuth } from '@/features/auth/auth-context';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  fillAddressFromLocation,
  formatCep,
  geocodeAddress,
  geocodeAddressDetails,
  lookupCep,
  uploadAvatar,
  type ParsedAddress,
} from '@/lib/geolocation';
import {
  buildProviderPendingProfileData,
  parseProviderPendingProfileData,
} from '@/features/provider/provider-pending-profile';
import { cn } from '@/lib/utils';

interface ProviderFormState {
  name: string;
  phone: string;
  bio: string;
  address: string;
  neighborhood: string;
  city: string;
  state: string;
  professionIds: string[];
  subServiceIds: string[];
}

const emptyForm = (): ProviderFormState => ({
  name: '',
  phone: '',
  bio: '',
  address: '',
  neighborhood: '',
  city: '',
  state: 'SP',
  professionIds: [],
  subServiceIds: [],
});

function getInitials(name: string) {
  return name.trim().slice(0, 2).toUpperCase() || '?';
}

function ProfileDetailRow({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="space-y-0.5">
      <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="text-sm leading-relaxed text-foreground">{value?.trim() || '—'}</p>
    </div>
  );
}

export function ProviderProfilePage() {
  const { user, profile, refreshProfile } = useAuth();
  const [professions, setProfessions] = useState<Profession[]>([]);
  const [subServices, setSubServices] = useState<SubService[]>([]);
  const [provider, setProvider] = useState<Provider | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [professionSearch, setProfessionSearch] = useState('');
  const [activeProfessionId, setActiveProfessionId] = useState<string | null>(null);
  const [form, setForm] = useState<ProviderFormState>(emptyForm);
  const [savedForm, setSavedForm] = useState<ProviderFormState | null>(null);
  const [cep, setCep] = useState('');
  const [addressCoords, setAddressCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [isLookingUpAddress, setIsLookingUpAddress] = useState(false);
  const [addressLookupMessage, setAddressLookupMessage] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const filteredProfessions = useMemo(() => {
    const query = professionSearch.trim().toLowerCase();
    return professions
      .filter((profession) => profession.is_active)
      .filter(
        (profession) =>
          !query ||
          profession.name.toLowerCase().includes(query) ||
          (profession.description?.toLowerCase().includes(query) ?? false),
      );
  }, [professions, professionSearch]);

  const selectedProfessions = useMemo(
    () => professions.filter((profession) => form.professionIds.includes(profession.id)),
    [professions, form.professionIds],
  );

  const selectedProfessionsWithSubServices = useMemo(
    () =>
      selectedProfessions.map((profession) => ({
        profession,
        subServices: subServices.filter(
          (subService) => subService.profession_id === profession.id && subService.is_active,
        ),
      })),
    [selectedProfessions, subServices],
  );

  const photoUrl = provider?.photo_url ?? profile?.avatar_url ?? null;
  const hasPendingUpdate = provider?.approval_request_type === 'update';

  useEffect(() => {
    supabase.from('professions').select('*').order('sort_order').then(({ data }) => setProfessions((data ?? []) as Profession[]));
    supabase.from('sub_services').select('*').order('sort_order').then(({ data }) => setSubServices((data ?? []) as SubService[]));
  }, []);

  useEffect(() => {
    if (!user) return;

    supabase
      .from('providers')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle()
      .then(async ({ data }) => {
        if (data) {
          setProvider(data as Provider);

          const baseForm: ProviderFormState = {
            name: data.name,
            phone: data.phone ?? '',
            bio: data.bio ?? '',
            address: data.address ?? '',
            neighborhood: data.neighborhood ?? '',
            city: data.city ?? '',
            state: data.state ?? 'SP',
            professionIds: [],
            subServiceIds: [],
          };

          const { data: providerProfessions } = await supabase
            .from('provider_professions')
            .select('profession_id')
            .eq('provider_id', data.id);
          const { data: providerSubServices } = await supabase
            .from('provider_sub_services')
            .select('sub_service_id')
            .eq('provider_id', data.id);

          const loadedForm: ProviderFormState = {
            ...baseForm,
            professionIds: (providerProfessions ?? []).map((row) => row.profession_id),
            subServiceIds: (providerSubServices ?? []).map((row) => row.sub_service_id),
          };

          setForm(loadedForm);
          setSavedForm(loadedForm);
          setActiveProfessionId(loadedForm.professionIds[0] ?? null);
          setAddressCoords(
            data.latitude != null && data.longitude != null
              ? { lat: data.latitude, lng: data.longitude }
              : null,
          );
          setIsEditing(false);
          return;
        }

        const draftForm: ProviderFormState = {
          ...emptyForm(),
          name: profile?.full_name ?? '',
        };
        setForm(draftForm);
        setSavedForm(null);
        setIsEditing(true);
      });
  }, [user, profile]);

  const handleProfessionClick = (professionId: string) => {
    const isSelected = form.professionIds.includes(professionId);
    const isActive = activeProfessionId === professionId;

    if (isSelected && isActive) {
      const removedSubServiceIds = subServices
        .filter((subService) => subService.profession_id === professionId)
        .map((subService) => subService.id);
      const nextProfessionIds = form.professionIds.filter((id) => id !== professionId);

      setActiveProfessionId(nextProfessionIds[0] ?? null);
      setForm((current) => ({
        ...current,
        professionIds: nextProfessionIds,
        subServiceIds: current.subServiceIds.filter((id) => !removedSubServiceIds.includes(id)),
      }));
      return;
    }

    setActiveProfessionId(professionId);
    if (!isSelected) {
      setForm((current) => ({
        ...current,
        professionIds: [...current.professionIds, professionId],
      }));
    }
  };

  const toggleSubService = (subServiceId: string) => {
    setForm((current) => ({
      ...current,
      subServiceIds: current.subServiceIds.includes(subServiceId)
        ? current.subServiceIds.filter((id) => id !== subServiceId)
        : [...current.subServiceIds, subServiceId],
    }));
  };

  const applyParsedAddress = (parsed: ParsedAddress, options?: { keepStreetNumber?: boolean }) => {
    setForm((current) => ({
      ...current,
      address:
        options?.keepStreetNumber && current.address.trim()
          ? current.address
          : parsed.address || current.address,
      neighborhood: parsed.neighborhood || current.neighborhood,
      city: parsed.city || current.city,
      state: parsed.state || current.state,
    }));

    if (parsed.lat != null && parsed.lng != null) {
      setAddressCoords({ lat: parsed.lat, lng: parsed.lng });
    } else {
      setAddressCoords(null);
    }
  };

  const handleAddressFieldChange = (
    field: 'address' | 'neighborhood' | 'city' | 'state',
    value: string,
  ) => {
    setAddressCoords(null);
    setAddressLookupMessage('');
    setForm((current) => ({
      ...current,
      [field]: field === 'state' ? value.toUpperCase() : value,
    }));
  };

  const handleCepChange = async (value: string) => {
    const formattedCep = formatCep(value);
    setCep(formattedCep);
    setAddressLookupMessage('');

    const digits = formattedCep.replace(/\D/g, '');
    if (digits.length !== 8) return;

    setIsLookingUpAddress(true);
    try {
      const parsed = await lookupCep(digits);
      if (!parsed) {
        setAddressLookupMessage('CEP não encontrado. Verifique os números digitados.');
        return;
      }

      applyParsedAddress(parsed, { keepStreetNumber: true });
      setAddressLookupMessage(
        parsed.address
          ? 'Endereço preenchido pelo CEP. Informe o número da casa ou prédio, se ainda não estiver no campo.'
          : 'Bairro, cidade e UF preenchidos pelo CEP. Digite o endereço completo com número.',
      );
    } finally {
      setIsLookingUpAddress(false);
    }
  };

  const handleUseLocation = async () => {
    setIsLookingUpAddress(true);
    setAddressLookupMessage('');
    setError('');

    try {
      const parsed = await fillAddressFromLocation();
      applyParsedAddress(parsed);
      setAddressLookupMessage('Localização detectada. Confira se os campos estão corretos.');
    } catch (locationError) {
      setAddressLookupMessage(
        locationError instanceof Error
          ? locationError.message
          : 'Permita o acesso à localização do navegador.',
      );
    } finally {
      setIsLookingUpAddress(false);
    }
  };

  const handleAddressBlur = async () => {
    const trimmedAddress = form.address.trim();
    if (trimmedAddress.length < 5) return;

    setIsLookingUpAddress(true);
    setAddressLookupMessage('');

    try {
      const query = [trimmedAddress, form.neighborhood, form.city, form.state, 'Brasil']
        .filter(Boolean)
        .join(', ');
      const parsed = await geocodeAddressDetails(query);

      if (!parsed) {
        setAddressLookupMessage('Não encontramos esse endereço. Tente o CEP ou use sua localização.');
        return;
      }

      applyParsedAddress(parsed, { keepStreetNumber: true });
      setAddressLookupMessage('Campos de endereço atualizados com base no que você digitou.');
    } finally {
      setIsLookingUpAddress(false);
    }
  };

  const handlePhoto = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !user) return;

    const url = await uploadAvatar(user.id, file);

    if (provider?.is_approved) {
      const existingPending =
        parseProviderPendingProfileData(provider.pending_profile_data) ??
        buildProviderPendingProfileData({
          name: provider.name,
          phone: provider.phone ?? '',
          bio: provider.bio ?? '',
          address: provider.address ?? '',
          neighborhood: provider.neighborhood ?? '',
          city: provider.city ?? '',
          state: provider.state ?? 'SP',
          latitude: provider.latitude,
          longitude: provider.longitude,
          professionIds: form.professionIds,
          subServiceIds: form.subServiceIds,
          photoUrl: provider.photo_url,
        });

      const { error } = await supabase
        .from('providers')
        .update({
          approval_request_type: 'update',
          approval_requested_at: new Date().toISOString(),
          pending_profile_data: { ...existingPending, photo_url: url } as unknown as Record<string, unknown>,
          rejection_reason: null,
        })
        .eq('id', provider.id);

      if (error) {
        setError(error.message);
        return;
      }

      setProvider((current) =>
        current
          ? {
              ...current,
              approval_request_type: 'update',
              approval_requested_at: new Date().toISOString(),
            }
          : current,
      );
      setMessage('Nova foto enviada. Aguarde aprovação do admin para publicar.');
      return;
    }

    if (provider) {
      await supabase.from('providers').update({ photo_url: url }).eq('id', provider.id);
      setProvider((current) => (current ? { ...current, photo_url: url } : current));
    }
    await supabase.from('profiles').update({ avatar_url: url }).eq('id', user.id);
    refreshProfile();
  };

  const handleCancel = () => {
    if (savedForm) {
      setForm(savedForm);
      setActiveProfessionId(savedForm.professionIds[0] ?? null);
    }
    setProfessionSearch('');
    setCep('');
    setAddressCoords(
      provider?.latitude != null && provider?.longitude != null
        ? { lat: provider.latitude, lng: provider.longitude }
        : null,
    );
    setAddressLookupMessage('');
    setError('');
    setMessage('');
    setIsEditing(false);
  };

  const handleSave = async () => {
    if (!user) return;

    const parsed = providerProfileSchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.errors[0]?.message ?? 'Dados inválidos');
      return;
    }

    setIsSaving(true);
    setError('');
    setMessage('');

    try {
      const coords =
        addressCoords ??
        (await geocodeAddress(`${form.address}, ${form.neighborhood}, ${form.city}, ${form.state}, Brasil`));

      const payload = {
        user_id: user.id,
        name: form.name,
        phone: form.phone,
        email: user.email,
        bio: form.bio,
        address: form.address,
        neighborhood: form.neighborhood,
        city: form.city,
        state: form.state,
        latitude: coords?.lat ?? null,
        longitude: coords?.lng ?? null,
      };

      let providerId = provider?.id;

      if (provider?.is_approved) {
        const pendingProfileData = buildProviderPendingProfileData({
          name: form.name,
          phone: form.phone,
          bio: form.bio,
          address: form.address,
          neighborhood: form.neighborhood,
          city: form.city,
          state: form.state,
          latitude: coords?.lat ?? null,
          longitude: coords?.lng ?? null,
          professionIds: form.professionIds,
          subServiceIds: form.subServiceIds,
          photoUrl: provider.photo_url,
        });

        const { error: pendingError } = await supabase
          .from('providers')
          .update({
            approval_request_type: 'update',
            approval_requested_at: new Date().toISOString(),
            pending_profile_data: pendingProfileData as unknown as Record<string, unknown>,
            rejection_reason: null,
          })
          .eq('id', provider.id);

        if (pendingError) throw pendingError;

        setProvider((current) =>
          current
            ? {
                ...current,
                approval_request_type: 'update',
                approval_requested_at: new Date().toISOString(),
                pending_profile_data: pendingProfileData,
              }
            : current,
        );
      } else {
        const approvalPayload = {
          is_approved: false,
          is_online: false,
          approval_request_type: 'initial' as const,
          approval_requested_at: new Date().toISOString(),
          pending_profile_data: null,
        };

        if (provider) {
          const { error: updateError } = await supabase
            .from('providers')
            .update({ ...payload, ...approvalPayload })
            .eq('id', provider.id);
          if (updateError) throw updateError;
        } else {
          const { data, error: insertError } = await supabase
            .from('providers')
            .insert({ ...payload, ...approvalPayload })
            .select('*')
            .single();
          if (insertError) throw insertError;
          providerId = data.id;
          setProvider(data as Provider);
          await supabase.from('profiles').update({ role: 'provider' }).eq('id', user.id);
        }

        if (providerId) {
          await supabase.from('provider_professions').delete().eq('provider_id', providerId);
          await supabase.from('provider_sub_services').delete().eq('provider_id', providerId);

          if (form.professionIds.length) {
            await supabase
              .from('provider_professions')
              .insert(form.professionIds.map((professionId) => ({ provider_id: providerId!, profession_id: professionId })));
          }
          if (form.subServiceIds.length) {
            await supabase
              .from('provider_sub_services')
              .insert(form.subServiceIds.map((subServiceId) => ({ provider_id: providerId!, sub_service_id: subServiceId })));
          }
        }
      }

      setProfessionSearch('');
      setAddressCoords(coords);
      setAddressLookupMessage('');
      if (provider?.is_approved) {
        setMessage('Alterações enviadas! Aguarde aprovação do admin para publicar no seu perfil.');
      } else {
        setSavedForm({ ...form });
        setMessage('Perfil salvo! Aguarde aprovação do admin.');
      }
      setIsEditing(false);
      refreshProfile();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Erro ao salvar perfil');
    } finally {
      setIsSaving(false);
    }
  };

  const showSubServices = isEditing && form.professionIds.length > 0;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="font-display text-2xl uppercase tracking-widest">Meu perfil</h1>

      {hasPendingUpdate && (
        <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">
          Você tem alterações aguardando aprovação do admin. O perfil público continua exibindo os dados
          atuais até a revisão.
        </div>
      )}

      <Card className="card-glass">
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle>Dados do prestador</CardTitle>
          {!isEditing && provider && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0"
              onClick={() => {
                setError('');
                setMessage('');
                setIsEditing(true);
              }}
              aria-label="Editar perfil"
            >
              <Pencil className="h-4 w-4" strokeWidth={2.25} />
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {!isEditing ? (
            <>
              <div className="flex items-center gap-4">
                <Avatar className="h-16 w-16">
                  <AvatarImage src={photoUrl ?? undefined} alt={form.name} />
                  <AvatarFallback className="text-base">{getInitials(form.name)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="truncate text-lg font-medium">{form.name || 'Sem nome'}</p>
                  <p className="truncate text-sm text-muted-foreground">{user?.email ?? '—'}</p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <ProfileDetailRow label="Telefone" value={form.phone} />
                <ProfileDetailRow label="UF" value={form.state} />
              </div>

              <ProfileDetailRow label="Bio" value={form.bio} />
              <ProfileDetailRow label="Endereço" value={form.address} />

              <div className="grid gap-4 sm:grid-cols-2">
                <ProfileDetailRow label="Bairro" value={form.neighborhood} />
                <ProfileDetailRow label="Cidade" value={form.city} />
              </div>

              <div className="space-y-2">
                <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                  Qualificações
                </p>
                {selectedProfessions.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhuma profissão cadastrada.</p>
                ) : (
                  <div className="space-y-3">
                    {selectedProfessions.map((profession) => {
                      const professionSubServices = subServices.filter(
                        (subService) =>
                          subService.profession_id === profession.id &&
                          form.subServiceIds.includes(subService.id),
                      );

                      return (
                        <div
                          key={profession.id}
                          className="space-y-2 rounded-lg border border-border/60 bg-muted/20 p-3"
                        >
                          <Badge variant="default" className="text-xs font-normal">
                            {profession.name}
                          </Badge>
                          {professionSubServices.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {professionSubServices.map((subService) => (
                                <Badge key={subService.id} variant="secondary" className="text-[10px] font-normal">
                                  {subService.name}
                                </Badge>
                              ))}
                            </div>
                          ) : (
                            <p className="text-xs text-muted-foreground">Nenhum sub-serviço selecionado.</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {message && <p className="text-sm text-primary">{message}</p>}
            </>
          ) : (
            <>
              <div>
                <Label>Foto</Label>
                <Input type="file" accept="image/*" className="mt-1" onChange={handlePhoto} />
                {photoUrl && (
                  <Avatar className="mt-2 h-16 w-16">
                    <AvatarImage src={photoUrl} alt={form.name} />
                    <AvatarFallback>{getInitials(form.name)}</AvatarFallback>
                  </Avatar>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label>Nome</Label>
                  <Input
                    className="mt-1"
                    value={form.name}
                    onChange={(event) => setForm({ ...form, name: event.target.value })}
                  />
                </div>
                <div>
                  <Label>Telefone</Label>
                  <Input
                    className="mt-1"
                    value={form.phone}
                    onChange={(event) => setForm({ ...form, phone: event.target.value })}
                  />
                </div>
              </div>

              <div>
                <Label>Bio</Label>
                <Textarea
                  className="mt-1"
                  value={form.bio}
                  onChange={(event) => setForm({ ...form, bio: event.target.value })}
                />
              </div>

              <div className="space-y-3 rounded-lg border border-border/60 bg-muted/10 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label>Endereço</Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs"
                    onClick={handleUseLocation}
                    disabled={isLookingUpAddress}
                  >
                    {isLookingUpAddress ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={2.25} />
                    ) : (
                      <Navigation className="h-3.5 w-3.5" strokeWidth={2.25} />
                    )}
                    Usar minha localização
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Digite o CEP, use o GPS ou informe o endereço. Bairro, cidade e UF são preenchidos automaticamente.
                </p>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <Label>CEP</Label>
                    <Input
                      className="mt-1"
                      inputMode="numeric"
                      placeholder="00000-000"
                      value={cep}
                      onChange={(event) => void handleCepChange(event.target.value)}
                      disabled={isLookingUpAddress}
                    />
                  </div>
                  <div>
                    <Label>Rua e número</Label>
                    <Input
                      className="mt-1"
                      value={form.address}
                      onChange={(event) => handleAddressFieldChange('address', event.target.value)}
                      onBlur={() => void handleAddressBlur()}
                      disabled={isLookingUpAddress}
                      placeholder="Ex.: Rua das Flores, 123"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <Label>Bairro</Label>
                    <Input
                      className="mt-1"
                      value={form.neighborhood}
                      onChange={(event) => handleAddressFieldChange('neighborhood', event.target.value)}
                      disabled={isLookingUpAddress}
                    />
                  </div>
                  <div>
                    <Label>Cidade</Label>
                    <Input
                      className="mt-1"
                      value={form.city}
                      onChange={(event) => handleAddressFieldChange('city', event.target.value)}
                      disabled={isLookingUpAddress}
                    />
                  </div>
                  <div>
                    <Label>UF</Label>
                    <Input
                      className="mt-1"
                      maxLength={2}
                      value={form.state}
                      onChange={(event) => handleAddressFieldChange('state', event.target.value)}
                      disabled={isLookingUpAddress}
                    />
                  </div>
                </div>

                {isLookingUpAddress && (
                  <p className="text-xs text-muted-foreground">Buscando endereço...</p>
                )}
                {addressLookupMessage && !isLookingUpAddress && (
                  <p className="text-xs text-primary">{addressLookupMessage}</p>
                )}
              </div>

              <div>
                <Label>Profissões</Label>
                <p className="mt-1 text-xs text-muted-foreground">
                  Busque e selecione na lista. Os sub-serviços de todas as profissões escolhidas aparecem abaixo.
                </p>
                <div className="relative mt-2">
                  <Search
                    className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                    strokeWidth={2.25}
                  />
                  <Input
                    className="pl-9"
                    placeholder="Digite o nome da profissão..."
                    value={professionSearch}
                    onChange={(event) => setProfessionSearch(event.target.value)}
                  />
                </div>
                <ul className="mt-2 max-h-52 overflow-y-auto rounded-lg border border-border">
                  {filteredProfessions.map((profession) => {
                    const isSelected = form.professionIds.includes(profession.id);
                    const isActive = activeProfessionId === profession.id;

                    return (
                      <li key={profession.id} className="border-b border-border last:border-b-0">
                        <button
                          type="button"
                          onClick={() => handleProfessionClick(profession.id)}
                          className={cn(
                            'flex w-full items-start gap-3 px-3 py-2.5 text-left text-sm transition-colors hover:bg-muted/40',
                            isSelected && 'bg-primary/5',
                            isActive && 'bg-primary/10',
                          )}
                        >
                          <span
                            className={cn(
                              'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border',
                              isSelected
                                ? 'border-primary bg-primary text-primary-foreground'
                                : 'border-border bg-background',
                            )}
                            aria-hidden
                          >
                            {isSelected && <Check className="h-3 w-3" strokeWidth={3} />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block font-medium">{profession.name}</span>
                            {profession.description && (
                              <span className="mt-0.5 block text-xs text-muted-foreground line-clamp-2">
                                {profession.description}
                              </span>
                            )}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                {filteredProfessions.length === 0 && (
                  <p className="mt-2 text-sm text-muted-foreground">Nenhuma profissão encontrada para essa busca.</p>
                )}
              </div>

              {showSubServices && (
                <div>
                  <Label>Sub-serviços</Label>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Marque os serviços específicos que você realiza em cada profissão selecionada.
                  </p>
                  <div className="mt-3 space-y-4">
                    {selectedProfessionsWithSubServices.map(({ profession, subServices: professionSubServices }) => (
                      <div key={profession.id} className="space-y-2">
                        <p className="text-xs font-medium text-foreground">{profession.name}</p>
                        {professionSubServices.length > 0 ? (
                          <ul className="max-h-52 overflow-y-auto rounded-lg border border-border">
                            {professionSubServices.map((subService) => {
                              const isSelected = form.subServiceIds.includes(subService.id);

                              return (
                                <li key={subService.id} className="border-b border-border last:border-b-0">
                                  <button
                                    type="button"
                                    onClick={() => toggleSubService(subService.id)}
                                    className={cn(
                                      'flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm transition-colors hover:bg-muted/40',
                                      isSelected && 'bg-primary/5',
                                    )}
                                  >
                                    <span
                                      className={cn(
                                        'flex h-4 w-4 shrink-0 items-center justify-center rounded border',
                                        isSelected
                                          ? 'border-primary bg-primary text-primary-foreground'
                                          : 'border-border bg-background',
                                      )}
                                      aria-hidden
                                    >
                                      {isSelected && <Check className="h-3 w-3" strokeWidth={3} />}
                                    </span>
                                    <span>{subService.name}</span>
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                        ) : (
                          <p className="text-sm text-muted-foreground">
                            Esta profissão ainda não possui sub-serviços cadastrados.
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {error && <p className="text-sm text-destructive">{error}</p>}
              {message && <p className="text-sm text-primary">{message}</p>}

              <div className="flex flex-col gap-2 sm:flex-row">
                {provider && (
                  <Button type="button" variant="outline" className="flex-1" onClick={handleCancel} disabled={isSaving}>
                    Cancelar
                  </Button>
                )}
                <Button type="button" className="flex-1" onClick={handleSave} disabled={isSaving}>
                  {isSaving ? 'Salvando...' : 'Salvar perfil'}
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
