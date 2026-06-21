import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import type { Profession } from '@reparo/shared';
import { supabase } from '@reparo/supabase';
import { Card, CardContent } from '@/components/ui/card';

export function ClientCatalogPage() {
  const { groupSlug } = useParams<{ groupSlug: string }>();
  const [professions, setProfessions] = useState<Profession[]>([]);
  const [groupLabel, setGroupLabel] = useState('');

  useEffect(() => {
    if (!groupSlug) return;
    supabase.from('service_groups').select('id, label').eq('slug', groupSlug).single().then(({ data }) => {
      if (!data) return;
      setGroupLabel(data.label);
      supabase.from('professions').select('*').eq('group_id', data.id).order('sort_order').then(({ data: profs }) => {
        setProfessions((profs ?? []) as Profession[]);
      });
    });
  }, [groupSlug]);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl uppercase tracking-widest">{groupLabel || 'Catálogo'}</h1>
      <div className="grid gap-3 sm:grid-cols-2">
        {professions.map((p) => (
          <Link key={p.id} to={`/cliente/busca?profession=${p.id}&name=${encodeURIComponent(p.name)}`}>
            <Card className="group border-white/10 bg-gradient-to-br from-zinc-950/90 to-zinc-900/80 transition-all hover:border-amber-400/35">
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="font-medium">{p.name}</p>
                  <p className="text-xs text-muted-foreground line-clamp-2">{p.description}</p>
                </div>
                <ChevronRight className="h-5 w-5 text-primary opacity-0 transition-opacity group-hover:opacity-100" strokeWidth={2.25} />
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
