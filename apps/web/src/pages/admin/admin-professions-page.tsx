import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Plus, Search, Trash2, X } from 'lucide-react';
import type { Profession, ServiceGroup, SubService } from '@reparo/shared';
import { supabase } from '@reparo/supabase';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn, slugify } from '@/lib/utils';

interface SubServiceDraft {
  id: string;
  name: string;
  slug: string;
  sort_order: string;
  is_active: boolean;
}

interface ProfessionDraft {
  group_id: string;
  name: string;
  slug: string;
  description: string;
  icon_key: string;
  sort_order: string;
  is_active: boolean;
  sub_services: SubServiceDraft[];
}

const compactSelectClass =
  'mt-1 flex h-8 w-full rounded-lg border border-input bg-secondary/40 px-2 text-xs';
const compactInputClass = 'mt-1 h-8 px-2 text-xs';
const compactLabelClass = 'text-[11px] text-muted-foreground';

function createProfessionDraft(prof: Profession & { sub_services: SubService[] }): ProfessionDraft {
  return {
    group_id: prof.group_id,
    name: prof.name,
    slug: prof.slug,
    description: prof.description ?? '',
    icon_key: prof.icon_key ?? '',
    sort_order: String(prof.sort_order),
    is_active: prof.is_active,
    sub_services: prof.sub_services.map((sub) => ({
      id: sub.id,
      name: sub.name,
      slug: sub.slug,
      sort_order: String(sub.sort_order),
      is_active: sub.is_active,
    })),
  };
}

function shouldAutoUpdateSlug(currentName: string, currentSlug: string) {
  return !currentSlug || currentSlug === slugify(currentName);
}

export function AdminProfessionsPage() {
  const [groups, setGroups] = useState<ServiceGroup[]>([]);
  const [professions, setProfessions] = useState<(Profession & { sub_services: SubService[] })[]>([]);
  const [newProf, setNewProf] = useState({ groupId: '', name: '', description: '' });
  const [newSub, setNewSub] = useState({ professionId: '', name: '' });
  const [isNewProfDialogOpen, setIsNewProfDialogOpen] = useState(false);
  const [isNewSubDialogOpen, setIsNewSubDialogOpen] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [drafts, setDrafts] = useState<Record<string, ProfessionDraft>>({});
  const [savingIds, setSavingIds] = useState<Set<string>>(new Set());
  const [saveErrors, setSaveErrors] = useState<Record<string, string>>({});
  const [searchQuery, setSearchQuery] = useState('');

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

  const resetNewProf = () => setNewProf({ groupId: '', name: '', description: '' });
  const resetNewSub = () => setNewSub({ professionId: '', name: '' });

  const handleNewProfDialogChange = (open: boolean) => {
    setIsNewProfDialogOpen(open);
    if (!open) resetNewProf();
  };

  const handleNewSubDialogChange = (open: boolean) => {
    setIsNewSubDialogOpen(open);
    if (!open) resetNewSub();
  };

  const addProfession = async () => {
    if (!newProf.groupId || !newProf.name) return;
    await supabase.from('professions').insert({
      group_id: newProf.groupId,
      name: newProf.name,
      slug: slugify(newProf.name),
      description: newProf.description || null,
    });
    resetNewProf();
    setIsNewProfDialogOpen(false);
    load();
  };

  const addSubService = async () => {
    if (!newSub.professionId || !newSub.name) return;
    await supabase.from('sub_services').insert({
      profession_id: newSub.professionId,
      name: newSub.name,
      slug: slugify(newSub.name),
    });
    resetNewSub();
    setIsNewSubDialogOpen(false);
    load();
  };

  const deleteProfession = async (id: string) => {
    if (!confirm('Excluir profissão e sub-serviços?')) return;
    await supabase.from('professions').delete().eq('id', id);
    load();
  };

  const deleteSubService = async (id: string) => {
    if (!confirm('Excluir sub-serviço?')) return;
    await supabase.from('sub_services').delete().eq('id', id);
    setDrafts((current) => {
      const next: Record<string, ProfessionDraft> = {};
      for (const [professionId, draft] of Object.entries(current)) {
        next[professionId] = {
          ...draft,
          sub_services: draft.sub_services.filter((sub) => sub.id !== id),
        };
      }
      return next;
    });
    load();
  };

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
        setDrafts((current) => {
          const { [id]: _, ...rest } = current;
          return rest;
        });
        setSaveErrors((current) => {
          const { [id]: _, ...rest } = current;
          return rest;
        });
      } else {
        next.add(id);
        const profession = professions.find((item) => item.id === id);
        if (profession) {
          setDrafts((current) => ({
            ...current,
            [id]: createProfessionDraft(profession),
          }));
        }
      }
      return next;
    });
  };

  const updateDraft = (id: string, patch: Partial<ProfessionDraft>) => {
    setDrafts((current) => ({
      ...current,
      [id]: { ...current[id], ...patch },
    }));
  };

  const updateDraftName = (id: string, name: string) => {
    setDrafts((current) => {
      const draft = current[id];
      if (!draft) return current;

      return {
        ...current,
        [id]: {
          ...draft,
          name,
          slug: shouldAutoUpdateSlug(draft.name, draft.slug) ? slugify(name) : draft.slug,
        },
      };
    });
  };

  const updateSubDraft = (professionId: string, subId: string, patch: Partial<SubServiceDraft>) => {
    setDrafts((current) => {
      const draft = current[professionId];
      if (!draft) return current;

      return {
        ...current,
        [professionId]: {
          ...draft,
          sub_services: draft.sub_services.map((sub) => {
            if (sub.id !== subId) return sub;

            const next = { ...sub, ...patch };
            if (patch.name !== undefined && shouldAutoUpdateSlug(sub.name, sub.slug)) {
              next.slug = slugify(patch.name);
            }
            return next;
          }),
        },
      };
    });
  };

  const cancelEdit = (prof: Profession & { sub_services: SubService[] }) => {
    setDrafts((current) => ({
      ...current,
      [prof.id]: createProfessionDraft(prof),
    }));
    setSaveErrors((current) => {
      const { [prof.id]: _, ...rest } = current;
      return rest;
    });
  };

  const saveProfession = async (id: string) => {
    const draft = drafts[id];
    if (!draft) return;

    if (!draft.group_id || !draft.name.trim()) {
      setSaveErrors((current) => ({
        ...current,
        [id]: 'Preencha o grupo e o nome da profissão.',
      }));
      return;
    }

    setSavingIds((current) => new Set(current).add(id));
    setSaveErrors((current) => {
      const { [id]: _, ...rest } = current;
      return rest;
    });

    const professionPayload = {
      group_id: draft.group_id,
      name: draft.name.trim(),
      slug: draft.slug.trim() || slugify(draft.name),
      description: draft.description.trim() || null,
      icon_key: draft.icon_key.trim() || null,
      sort_order: Number.parseInt(draft.sort_order, 10) || 0,
      is_active: draft.is_active,
    };

    const { error: professionError } = await supabase
      .from('professions')
      .update(professionPayload)
      .eq('id', id);

    if (professionError) {
      setSaveErrors((current) => ({
        ...current,
        [id]: professionError.message,
      }));
      setSavingIds((current) => {
        const next = new Set(current);
        next.delete(id);
        return next;
      });
      return;
    }

    const subResults = await Promise.all(
      draft.sub_services.map((sub) =>
        supabase
          .from('sub_services')
          .update({
            name: sub.name.trim(),
            slug: sub.slug.trim() || slugify(sub.name),
            sort_order: Number.parseInt(sub.sort_order, 10) || 0,
            is_active: sub.is_active,
          })
          .eq('id', sub.id),
      ),
    );

    const subError = subResults.find((result) => result.error)?.error;
    if (subError) {
      setSaveErrors((current) => ({
        ...current,
        [id]: subError.message,
      }));
      setSavingIds((current) => {
        const next = new Set(current);
        next.delete(id);
        return next;
      });
      return;
    }

    await load();
    setSavingIds((current) => {
      const next = new Set(current);
      next.delete(id);
      return next;
    });
  };

  const getGroupLabel = (groupId: string) =>
    groups.find((group) => group.id === groupId)?.label ?? 'Sem grupo';

  const filteredProfessions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return professions;

    return professions.filter((prof) => {
      const groupLabel = getGroupLabel(prof.group_id).toLowerCase();
      const matchesProfession =
        prof.name.toLowerCase().includes(query) ||
        prof.slug.toLowerCase().includes(query) ||
        (prof.description?.toLowerCase().includes(query) ?? false) ||
        groupLabel.includes(query);
      const matchesSubService = prof.sub_services.some((sub) =>
        sub.name.toLowerCase().includes(query),
      );

      return matchesProfession || matchesSubService;
    });
  }, [professions, searchQuery, groups]);

  const trimmedSearch = searchQuery.trim();
  const professionCountLabel = trimmedSearch
    ? `${filteredProfessions.length} de ${professions.length}`
    : String(professions.length);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="font-display text-2xl uppercase tracking-widest">Profissões e Sub-serviços</h1>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" onClick={() => setIsNewProfDialogOpen(true)}>
            <Plus className="h-3.5 w-3.5" strokeWidth={2.25} />
            Adicionar profissão
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => setIsNewSubDialogOpen(true)}>
            <Plus className="h-3.5 w-3.5" strokeWidth={2.25} />
            Adicionar sub-serviço
          </Button>
        </div>
      </div>

      <Dialog open={isNewProfDialogOpen} onOpenChange={handleNewProfDialogChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Nova profissão</DialogTitle>
            <DialogDescription>
              Preencha os dados para cadastrar uma nova profissão no sistema.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-xs">Grupo</Label>
              <select
                className="mt-1 flex h-9 w-full rounded-lg border border-input bg-secondary/40 px-2.5 text-xs"
                value={newProf.groupId}
                onChange={(e) => setNewProf({ ...newProf, groupId: e.target.value })}
              >
                <option value="">Selecione...</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label className="text-xs">Nome</Label>
              <Input
                className="mt-1 h-9 px-2.5 text-xs"
                value={newProf.name}
                onChange={(e) => setNewProf({ ...newProf, name: e.target.value })}
              />
            </div>
            <div>
              <Label className="text-xs">Descrição</Label>
              <Input
                className="mt-1 h-9 px-2.5 text-xs"
                value={newProf.description}
                onChange={(e) => setNewProf({ ...newProf, description: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={() => handleNewProfDialogChange(false)}>
              Cancelar
            </Button>
            <Button type="button" onClick={addProfession} disabled={!newProf.groupId || !newProf.name.trim()}>
              <Plus className="h-3.5 w-3.5" strokeWidth={2.25} />
              Adicionar profissão
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isNewSubDialogOpen} onOpenChange={handleNewSubDialogChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Novo sub-serviço</DialogTitle>
            <DialogDescription>
              Vincule um sub-serviço a uma profissão já cadastrada.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-xs">Profissão</Label>
              <select
                className="mt-1 flex h-9 w-full rounded-lg border border-input bg-secondary/40 px-2.5 text-xs"
                value={newSub.professionId}
                onChange={(e) => setNewSub({ ...newSub, professionId: e.target.value })}
              >
                <option value="">Selecione...</option>
                {professions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label className="text-xs">Nome</Label>
              <Input
                className="mt-1 h-9 px-2.5 text-xs"
                value={newSub.name}
                onChange={(e) => setNewSub({ ...newSub, name: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={() => handleNewSubDialogChange(false)}>
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={addSubService}
              disabled={!newSub.professionId || !newSub.name.trim()}
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2.25} />
              Adicionar sub-serviço
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <section className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-lg uppercase tracking-widest">Profissões cadastradas</h2>
            <Badge variant="secondary">{professionCountLabel}</Badge>
          </div>
          <div className="relative w-full sm:max-w-sm">
            <Search
              className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              strokeWidth={2.25}
            />
            <Input
              className="h-9 pl-9 text-xs"
              placeholder="Buscar profissão, grupo ou sub-serviço..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Buscar profissões cadastradas"
            />
          </div>
        </div>

        {professions.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma profissão cadastrada.</p>
        ) : filteredProfessions.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nenhum resultado para &quot;{trimmedSearch}&quot;.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProfessions.map((prof) => {
              const isExpanded = expandedIds.has(prof.id);
              const draft = drafts[prof.id];
              const isSaving = savingIds.has(prof.id);
              const saveError = saveErrors[prof.id];
              const subCount = prof.sub_services.length;
              const previewSubs = prof.sub_services.slice(0, 2);

              return (
                <Card
                  key={prof.id}
                  className={cn(
                    'card-subtle overflow-hidden transition-colors',
                    isExpanded && 'border-primary/30',
                  )}
                >
                  <CardHeader className="space-y-2 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        className="min-w-0 flex-1 text-left"
                        onClick={() => toggleExpanded(prof.id)}
                        aria-expanded={isExpanded}
                      >
                        <CardTitle className="truncate text-sm normal-case tracking-normal">
                          {prof.name}
                        </CardTitle>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1">
                          <Badge variant="outline" className="px-2 py-0 text-[10px]">
                            {getGroupLabel(prof.group_id)}
                          </Badge>
                          <Badge
                            variant={prof.is_active ? 'default' : 'destructive'}
                            className="px-2 py-0 text-[10px]"
                          >
                            {prof.is_active ? 'Ativa' : 'Inativa'}
                          </Badge>
                        </div>
                      </button>

                      <div className="flex shrink-0 items-center">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => toggleExpanded(prof.id)}
                          aria-label={isExpanded ? 'Recolher card' : 'Expandir card'}
                        >
                          {isExpanded ? (
                            <ChevronUp className="h-4 w-4" strokeWidth={2.25} />
                          ) : (
                            <ChevronDown className="h-4 w-4" strokeWidth={2.25} />
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => deleteProfession(prof.id)}
                          aria-label={`Excluir ${prof.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-destructive" strokeWidth={2.25} />
                        </Button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      {prof.description ? (
                        <p
                          className={cn(
                            'text-xs text-muted-foreground',
                            !isExpanded && 'line-clamp-2',
                          )}
                        >
                          {prof.description}
                        </p>
                      ) : (
                        <p className="text-xs italic text-muted-foreground">Sem descrição</p>
                      )}

                      <p className="text-xs font-medium text-muted-foreground">
                        {subCount} sub-serviço{subCount !== 1 ? 's' : ''}
                      </p>

                      {!isExpanded && previewSubs.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {previewSubs.map((sub) => (
                            <span
                              key={sub.id}
                              className="max-w-full truncate rounded-full bg-primary/10 px-2 py-0.5 text-[10px] text-primary"
                            >
                              {sub.name}
                            </span>
                          ))}
                          {subCount > previewSubs.length && (
                            <span className="text-[10px] text-muted-foreground">
                              +{subCount - previewSubs.length}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </CardHeader>

                  {isExpanded && draft && (
                    <CardContent className="space-y-3 border-t border-border/60 p-3 pt-2">
                      <div className="grid gap-2">
                        <div>
                          <Label className={compactLabelClass}>Grupo</Label>
                          <select
                            className={compactSelectClass}
                            value={draft.group_id}
                            onChange={(e) => updateDraft(prof.id, { group_id: e.target.value })}
                          >
                            <option value="">Selecione...</option>
                            {groups.map((group) => (
                              <option key={group.id} value={group.id}>
                                {group.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <Label className={compactLabelClass}>Nome</Label>
                          <Input
                            className={compactInputClass}
                            value={draft.name}
                            onChange={(e) => updateDraftName(prof.id, e.target.value)}
                          />
                        </div>

                        <div>
                          <Label className={compactLabelClass}>Slug (URL)</Label>
                          <Input
                            className={compactInputClass}
                            value={draft.slug}
                            onChange={(e) => updateDraft(prof.id, { slug: e.target.value })}
                          />
                        </div>

                        <div>
                          <Label className={compactLabelClass}>Descrição</Label>
                          <Textarea
                            className="mt-1 min-h-[56px] px-2 py-1.5 text-xs"
                            value={draft.description}
                            onChange={(e) => updateDraft(prof.id, { description: e.target.value })}
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <Label className={compactLabelClass}>Ícone (chave)</Label>
                            <Input
                              className={compactInputClass}
                              value={draft.icon_key}
                              onChange={(e) => updateDraft(prof.id, { icon_key: e.target.value })}
                              placeholder="ex: wrench"
                            />
                          </div>
                          <div>
                            <Label className={compactLabelClass}>Ordem</Label>
                            <Input
                              className={compactInputClass}
                              type="number"
                              min={0}
                              value={draft.sort_order}
                              onChange={(e) => updateDraft(prof.id, { sort_order: e.target.value })}
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-between rounded-lg border border-border/60 px-2 py-1.5">
                          <Label className={compactLabelClass}>Profissão ativa</Label>
                          <Switch
                            checked={draft.is_active}
                            onCheckedChange={(checked) => updateDraft(prof.id, { is_active: checked })}
                            aria-label={`Profissão ${prof.name} ativa`}
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                          Sub-serviços
                        </p>

                        {draft.sub_services.length === 0 ? (
                          <p className="text-xs text-muted-foreground">Nenhum sub-serviço vinculado.</p>
                        ) : (
                          <div className="space-y-2">
                            {draft.sub_services.map((sub) => (
                              <div
                                key={sub.id}
                                className="space-y-1.5 rounded-lg border border-border/60 bg-background/40 p-2"
                              >
                                <div className="grid grid-cols-[1fr_auto] gap-2">
                                  <div>
                                    <Label className={compactLabelClass}>Nome</Label>
                                    <Input
                                      className={compactInputClass}
                                      value={sub.name}
                                      onChange={(e) =>
                                        updateSubDraft(prof.id, sub.id, { name: e.target.value })
                                      }
                                    />
                                  </div>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="mt-5 h-8 w-8 shrink-0"
                                    onClick={() => deleteSubService(sub.id)}
                                    aria-label={`Excluir sub-serviço ${sub.name}`}
                                  >
                                    <Trash2 className="h-3.5 w-3.5 text-destructive" strokeWidth={2.25} />
                                  </Button>
                                </div>

                                <div className="grid grid-cols-2 gap-2">
                                  <div>
                                    <Label className={compactLabelClass}>Slug</Label>
                                    <Input
                                      className={compactInputClass}
                                      value={sub.slug}
                                      onChange={(e) =>
                                        updateSubDraft(prof.id, sub.id, { slug: e.target.value })
                                      }
                                    />
                                  </div>
                                  <div>
                                    <Label className={compactLabelClass}>Ordem</Label>
                                    <Input
                                      className={compactInputClass}
                                      type="number"
                                      min={0}
                                      value={sub.sort_order}
                                      onChange={(e) =>
                                        updateSubDraft(prof.id, sub.id, { sort_order: e.target.value })
                                      }
                                    />
                                  </div>
                                </div>

                                <div className="flex items-center justify-between">
                                  <Label className={compactLabelClass}>Ativo</Label>
                                  <Switch
                                    checked={sub.is_active}
                                    onCheckedChange={(checked) =>
                                      updateSubDraft(prof.id, sub.id, { is_active: checked })
                                    }
                                    aria-label={`Sub-serviço ${sub.name} ativo`}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {saveError && <p className="text-xs text-destructive">{saveError}</p>}

                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          className="h-8 flex-1 text-xs"
                          disabled={isSaving}
                          onClick={() => saveProfession(prof.id)}
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={2.25} />
                          {isSaving ? 'Salvando...' : 'Salvar alterações'}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs"
                          disabled={isSaving}
                          onClick={() => cancelEdit(prof)}
                        >
                          <X className="h-3.5 w-3.5" strokeWidth={2.25} />
                          Desfazer
                        </Button>
                      </div>
                    </CardContent>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
