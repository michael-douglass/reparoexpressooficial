import { useEffect, useState } from 'react';
import type { Profession, Provider, SubService } from '@reparo/shared';
import { providerProfileSchema } from '@reparo/shared';
import { supabase } from '@reparo/supabase';
import { useAuth } from '@/features/auth/auth-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { geocodeAddress, uploadAvatar } from '@/lib/geolocation';
import { cn } from '@/lib/utils';

export function ProviderProfilePage() {
  const { user, profile, refreshProfile } = useAuth();
  const [professions, setProfessions] = useState<Profession[]>([]);
  const [subServices, setSubServices] = useState<SubService[]>([]);
  const [provider, setProvider] = useState<Provider | null>(null);
  const [form, setForm] = useState({
    name: '', phone: '', bio: '', address: '', neighborhood: '', city: '', state: 'SP',
    professionIds: [] as string[], subServiceIds: [] as string[],
  });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    supabase.from('professions').select('*').order('sort_order').then(({ data }) => setProfessions((data ?? []) as Profession[]));
    supabase.from('sub_services').select('*').order('sort_order').then(({ data }) => setSubServices((data ?? []) as SubService[]));
  }, []);

  useEffect(() => {
    if (!user) return;
    supabase.from('providers').select('*').eq('user_id', user.id).maybeSingle().then(async ({ data }) => {
      if (data) {
        setProvider(data as Provider);
        setForm({
          name: data.name,
          phone: data.phone ?? '',
          bio: data.bio ?? '',
          address: data.address ?? '',
          neighborhood: data.neighborhood ?? '',
          city: data.city ?? '',
          state: data.state ?? 'SP',
          professionIds: [],
          subServiceIds: [],
        });
        const { data: pp } = await supabase.from('provider_professions').select('profession_id').eq('provider_id', data.id);
        const { data: ps } = await supabase.from('provider_sub_services').select('sub_service_id').eq('provider_id', data.id);
        setForm((f) => ({
          ...f,
          professionIds: (pp ?? []).map((x) => x.profession_id),
          subServiceIds: (ps ?? []).map((x) => x.sub_service_id),
        }));
      } else {
        setForm((f) => ({ ...f, name: profile?.full_name ?? '' }));
      }
    });
  }, [user, profile]);

  const toggleId = (list: 'professionIds' | 'subServiceIds', id: string) => {
    setForm((f) => ({
      ...f,
      [list]: f[list].includes(id) ? f[list].filter((x) => x !== id) : [...f[list], id],
    }));
  };

  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    const url = await uploadAvatar(user.id, file);
    if (provider) {
      await supabase.from('providers').update({ photo_url: url }).eq('id', provider.id);
    }
    await supabase.from('profiles').update({ avatar_url: url }).eq('id', user.id);
    refreshProfile();
  };

  const handleSave = async () => {
    if (!user) return;
    const parsed = providerProfileSchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.errors[0]?.message ?? 'Dados inválidos');
      return;
    }

    const coords = await geocodeAddress(`${form.address}, ${form.neighborhood}, ${form.city}, ${form.state}, Brasil`);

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
    if (provider) {
      await supabase.from('providers').update(payload).eq('id', provider.id);
    } else {
      const { data, error: insertErr } = await supabase.from('providers').insert(payload).select('id').single();
      if (insertErr) { setError(insertErr.message); return; }
      providerId = data.id;
      await supabase.from('profiles').update({ role: 'provider' }).eq('id', user.id);
    }

    if (providerId) {
      await supabase.from('provider_professions').delete().eq('provider_id', providerId);
      await supabase.from('provider_sub_services').delete().eq('provider_id', providerId);
      if (form.professionIds.length) {
        await supabase.from('provider_professions').insert(form.professionIds.map((pid) => ({ provider_id: providerId!, profession_id: pid })));
      }
      if (form.subServiceIds.length) {
        await supabase.from('provider_sub_services').insert(form.subServiceIds.map((sid) => ({ provider_id: providerId!, sub_service_id: sid })));
      }
    }

    setMessage('Perfil salvo! Aguarde aprovação do admin.');
    setError('');
    refreshProfile();
  };

  const filteredSubs = subServices.filter((s) => form.professionIds.includes(s.profession_id));

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="font-display text-2xl uppercase tracking-widest">Meu perfil</h1>
      <Card className="card-glass">
        <CardHeader><CardTitle>Dados do prestador</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div><Label>Foto</Label><Input type="file" accept="image/*" className="mt-1" onChange={handlePhoto} /></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><Label>Nome</Label><Input className="mt-1" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div><Label>Telefone</Label><Input className="mt-1" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
          </div>
          <div><Label>Bio</Label><Textarea className="mt-1" value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} /></div>
          <div><Label>Endereço</Label><Input className="mt-1" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div><Label>Bairro</Label><Input className="mt-1" value={form.neighborhood} onChange={(e) => setForm({ ...form, neighborhood: e.target.value })} /></div>
            <div><Label>Cidade</Label><Input className="mt-1" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></div>
            <div><Label>UF</Label><Input className="mt-1" maxLength={2} value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value.toUpperCase() })} /></div>
          </div>

          <div>
            <Label>Profissões</Label>
            <div className="mt-2 flex flex-wrap gap-2">
              {professions.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => toggleId('professionIds', p.id)}
                  className={cn(
                    'rounded-full border px-3 py-1 text-xs',
                    form.professionIds.includes(p.id) ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground',
                  )}
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>

          {filteredSubs.length > 0 && (
            <div>
              <Label>Sub-serviços</Label>
              <div className="mt-2 flex flex-wrap gap-2">
                {filteredSubs.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggleId('subServiceIds', s.id)}
                    className={cn(
                      'rounded-full border px-3 py-1 text-xs',
                      form.subServiceIds.includes(s.id) ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground',
                    )}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {error && <p className="text-sm text-destructive">{error}</p>}
          {message && <p className="text-sm text-primary">{message}</p>}
          <Button onClick={handleSave} className="w-full">Salvar perfil</Button>
        </CardContent>
      </Card>
    </div>
  );
}
