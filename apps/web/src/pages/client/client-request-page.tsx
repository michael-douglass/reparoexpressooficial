import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { serviceRequestSchema } from '@reparo/shared';
import { supabase } from '@reparo/supabase';
import { useAuth } from '@/features/auth/auth-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export function ClientRequestPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [description, setDescription] = useState('');
  const [address, setAddress] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const providerId = params.get('provider') ?? '';
  const professionId = params.get('profession') ?? '';
  const subServiceId = params.get('sub') || undefined;
  const providerName = params.get('name') ?? 'Prestador';
  const lat = params.get('lat') ? parseFloat(params.get('lat')!) : undefined;
  const lng = params.get('lng') ? parseFloat(params.get('lng')!) : undefined;
  const neighborhood = params.get('neighborhood') ?? '';
  const city = params.get('city') ?? '';
  const state = params.get('state') ?? 'SP';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const parsed = serviceRequestSchema.safeParse({
      professionId,
      subServiceId,
      providerId,
      description,
      address: address || neighborhood,
      neighborhood,
      city,
      state,
      latitude: lat,
      longitude: lng,
    });

    if (!parsed.success) {
      setError(parsed.error.errors[0]?.message ?? 'Dados inválidos');
      return;
    }

    setLoading(true);
    const { data: client } = await supabase.from('clients').select('id').eq('user_id', user.id).single();
    if (!client) {
      setError('Perfil de cliente não encontrado.');
      setLoading(false);
      return;
    }

    const { data, error: insertError } = await supabase
      .from('service_requests')
      .insert({
        client_id: client.id,
        provider_id: providerId,
        profession_id: professionId,
        sub_service_id: subServiceId || null,
        description,
        address: address || neighborhood,
        neighborhood,
        city,
        state,
        latitude: lat ?? null,
        longitude: lng ?? null,
        status: 'aguardando',
      })
      .select('id')
      .single();

    setLoading(false);
    if (insertError) {
      setError(insertError.message);
      return;
    }
    navigate(`/cliente/pedidos/${data.id}`);
  };

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <h1 className="font-display text-2xl uppercase tracking-widest">Solicitar serviço</h1>
      <Card className="card-glass">
        <CardHeader>
          <CardTitle className="text-base normal-case tracking-normal">Prestador: {providerName}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label>Descreva o problema</Label>
              <Textarea className="mt-1" value={description} onChange={(e) => setDescription(e.target.value)} rows={4} />
            </div>
            <div>
              <Label>Endereço (rua e número)</Label>
              <Input className="mt-1" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Opcional se bairro já informado" />
            </div>
            <p className="text-xs text-muted-foreground">Local: {neighborhood}, {city} - {state}</p>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Enviando...' : 'Enviar solicitação'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
