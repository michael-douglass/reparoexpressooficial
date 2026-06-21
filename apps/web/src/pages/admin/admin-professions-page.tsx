import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { Profession, ServiceGroup, SubService } from '@reparo/shared';
import { supabase } from '@reparo/supabase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { slugify } from '@/lib/utils';

export function AdminProfessionsPage() {
  const [groups, setGroups] = useState<ServiceGroup[]>([]);
  const [professions, setProfessions] = useState<(Profession & { sub_services: SubService[] })[]>([]);
  const [newProf, setNewProf] = useState({ groupId: '', name: '', description: '' });
  const [newSub, setNewSub] = useState({ professionId: '', name: '' });

  const load = async () => {
    const [{ data: g }, { data: p }, { data: s }] = await Promise.all([
      supabase.from('service_groups').select('*').order('sort_order'),
      supabase.from('professions').select('*').order('sort_order'),
      supabase.from('sub_services').select('*').order('sort_order'),
    ]);
    setGroups((g ?? []) as ServiceGroup[]);
    const subs = (s ?? []) as SubService[];
    setProfessions(
      ((p ?? []) as Profession[]).map((prof) => ({
        ...prof,
        sub_services: subs.filter((sub) => sub.profession_id === prof.id),
      })),
    );
  };

  useEffect(() => { load(); }, []);

  const addProfession = async () => {
    if (!newProf.groupId || !newProf.name) return;
    await supabase.from('professions').insert({
      group_id: newProf.groupId,
      name: newProf.name,
      slug: slugify(newProf.name),
      description: newProf.description || null,
    });
    setNewProf({ groupId: '', name: '', description: '' });
    load();
  };

  const addSubService = async () => {
    if (!newSub.professionId || !newSub.name) return;
    await supabase.from('sub_services').insert({
      profession_id: newSub.professionId,
      name: newSub.name,
      slug: slugify(newSub.name),
    });
    setNewSub({ professionId: '', name: '' });
    load();
  };

  const deleteProfession = async (id: string) => {
    if (!confirm('Excluir profissão e sub-serviços?')) return;
    await supabase.from('professions').delete().eq('id', id);
    load();
  };

  const deleteSubService = async (id: string) => {
    await supabase.from('sub_services').delete().eq('id', id);
    load();
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl uppercase tracking-widest">Profissões e Sub-serviços</h1>

      <Card className="card-subtle">
        <CardHeader><CardTitle>Nova profissão</CardTitle></CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label>Grupo</Label>
            <select
              className="mt-1 flex h-10 w-full rounded-lg border border-input bg-secondary/40 px-3 text-sm"
              value={newProf.groupId}
              onChange={(e) => setNewProf({ ...newProf, groupId: e.target.value })}
            >
              <option value="">Selecione...</option>
              {groups.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
            </select>
          </div>
          <div><Label>Nome</Label><Input className="mt-1" value={newProf.name} onChange={(e) => setNewProf({ ...newProf, name: e.target.value })} /></div>
          <div className="sm:col-span-2"><Label>Descrição</Label><Input className="mt-1" value={newProf.description} onChange={(e) => setNewProf({ ...newProf, description: e.target.value })} /></div>
          <Button onClick={addProfession} className="sm:col-span-2"><Plus className="h-4 w-4" strokeWidth={2.25} /> Adicionar profissão</Button>
        </CardContent>
      </Card>

      <Card className="card-subtle">
        <CardHeader><CardTitle>Novo sub-serviço</CardTitle></CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label>Profissão</Label>
            <select
              className="mt-1 flex h-10 w-full rounded-lg border border-input bg-secondary/40 px-3 text-sm"
              value={newSub.professionId}
              onChange={(e) => setNewSub({ ...newSub, professionId: e.target.value })}
            >
              <option value="">Selecione...</option>
              {professions.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div><Label>Nome</Label><Input className="mt-1" value={newSub.name} onChange={(e) => setNewSub({ ...newSub, name: e.target.value })} /></div>
          <Button onClick={addSubService} className="sm:col-span-2"><Plus className="h-4 w-4" strokeWidth={2.25} /> Adicionar sub-serviço</Button>
        </CardContent>
      </Card>

      <div className="space-y-4">
        {professions.map((prof) => (
          <Card key={prof.id} className="card-section">
            <CardHeader className="flex flex-row items-start justify-between">
              <div>
                <CardTitle>{prof.name}</CardTitle>
                <p className="text-sm text-muted-foreground">{prof.description}</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => deleteProfession(prof.id)}>
                <Trash2 className="h-4 w-4 text-destructive" strokeWidth={2.25} />
              </Button>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {prof.sub_services.map((sub) => (
                  <span key={sub.id} className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs text-primary">
                    {sub.name}
                    <button type="button" onClick={() => deleteSubService(sub.id)} className="ml-1 text-destructive">×</button>
                  </span>
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
