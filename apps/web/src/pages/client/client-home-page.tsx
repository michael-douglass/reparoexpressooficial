import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { MapPin, Search, Home, Car, Wrench } from 'lucide-react';
import type { ServiceGroup } from '@reparo/shared';
import { supabase } from '@reparo/supabase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { ClientNearestProviderMap } from '@/components/maps/client-nearest-map';

const groupIcons: Record<string, typeof Home> = {
  home: Home,
  car: Car,
  wrench: Wrench,
};

export function ClientHomePage() {
  const [groups, setGroups] = useState<ServiceGroup[]>([]);
  const [search, setSearch] = useState('');

  useEffect(() => {
    supabase.from('service_groups').select('*').order('sort_order').then(({ data }) => {
      setGroups((data ?? []) as ServiceGroup[]);
    });
  }, []);

  return (
    <div className="space-y-8 circuit-bg rounded-2xl p-4 md:p-6">
      <div>
        <h1 className="font-display text-2xl uppercase tracking-widest text-foreground">Encontre um profissional</h1>
        <p className="mt-1 text-sm text-muted-foreground">Prestadores perto de você, prontos para ajudar</p>
      </div>

      <ClientNearestProviderMap />

      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-primary/60" strokeWidth={2.25} />
        <Input
          className="pl-10 input-elevated"
          placeholder="Buscar profissão ou serviço..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {groups.map((g, i) => {
          const Icon = groupIcons[g.icon_key ?? 'wrench'] ?? Wrench;
          return (
            <motion.div key={g.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
              <Link to={`/cliente/catalogo/${g.slug}`}>
                <Card className="group cursor-pointer border-white/10 bg-gradient-to-br from-zinc-950/90 via-zinc-900/80 to-zinc-950/95 transition-all hover:border-amber-400/35 hover:shadow-[0_0_28px_rgba(245,158,11,0.15)]">
                  <CardContent className="flex items-center gap-3 p-4">
                    <Icon className="h-8 w-8 text-primary" strokeWidth={2.25} />
                    <div>
                      <p className="font-display text-sm uppercase tracking-widest">{g.label}</p>
                      <p className="text-xs text-muted-foreground">Ver profissões</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            </motion.div>
          );
        })}
      </div>

      <Button asChild variant="secondary" className="w-full sm:w-auto">
        <Link to="/cliente/busca" className="flex items-center gap-2">
          <MapPin className="h-4 w-4" strokeWidth={2.25} />
          Buscar por localização
        </Link>
      </Button>
    </div>
  );
}
