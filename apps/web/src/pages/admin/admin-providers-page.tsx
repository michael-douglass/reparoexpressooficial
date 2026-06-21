import { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import type { Provider } from '@reparo/shared';
import { supabase } from '@reparo/supabase';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';

export function AdminProvidersPage() {
  const [providers, setProviders] = useState<Provider[]>([]);

  const load = async () => {
    const { data } = await supabase.from('providers').select('*').order('created_at', { ascending: false });
    setProviders((data ?? []) as Provider[]);
  };

  useEffect(() => { load(); }, []);

  const approve = async (id: string) => {
    await supabase.from('providers').update({ is_approved: true, rejection_reason: null }).eq('id', id);
    load();
  };

  const reject = async (id: string) => {
    const reason = prompt('Motivo da rejeição:') ?? 'Documentação incompleta';
    await supabase.from('providers').update({ is_approved: false, rejection_reason: reason }).eq('id', id);
    load();
  };

  const toggleBlock = async (p: Provider) => {
    await supabase.from('providers').update({ is_blocked: !p.is_blocked }).eq('id', p.id);
    load();
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl uppercase tracking-widest">Prestadores</h1>
      <div className="space-y-3">
        {providers.map((p) => (
          <Card key={p.id} className="card-subtle">
            <CardHeader className="flex flex-row items-center gap-4 pb-2">
              <Avatar className="h-12 w-12">
                <AvatarImage src={p.photo_url ?? undefined} />
                <AvatarFallback>{p.name.slice(0, 2).toUpperCase()}</AvatarFallback>
              </Avatar>
              <div className="flex-1">
                <CardTitle className="text-base normal-case tracking-normal">{p.name}</CardTitle>
                <p className="text-sm text-muted-foreground">{p.city} — {p.phone}</p>
              </div>
              <div className="flex flex-wrap gap-1">
                {p.is_approved ? <Badge>Aprovado</Badge> : <Badge variant="outline">Pendente</Badge>}
                {p.is_blocked && <Badge variant="destructive">Bloqueado</Badge>}
                {p.is_online && <Badge variant="secondary">Online</Badge>}
              </div>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {!p.is_approved && (
                <>
                  <Button size="sm" onClick={() => approve(p.id)}><Check className="h-4 w-4" strokeWidth={2.25} /> Aprovar</Button>
                  <Button size="sm" variant="destructive" onClick={() => reject(p.id)}><X className="h-4 w-4" strokeWidth={2.25} /> Rejeitar</Button>
                </>
              )}
              <Button size="sm" variant="outline" onClick={() => toggleBlock(p)}>
                {p.is_blocked ? 'Desbloquear' : 'Bloquear'}
              </Button>
            </CardContent>
          </Card>
        ))}
        {providers.length === 0 && <p className="text-muted-foreground">Nenhum prestador cadastrado.</p>}
      </div>
    </div>
  );
}
