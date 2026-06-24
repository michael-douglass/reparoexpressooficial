import { useCallback, useEffect, useMemo, useState } from 'react';
import { KeyRound, Search, Trash2, UserPlus } from 'lucide-react';
import {
  APP_ROLE_LABELS,
  adminCreateRegistrationSchema,
  adminResetPasswordSchema,
  type AdminRegistration,
  type AdminRegistrationClientInfo,
  type AdminRegistrationProviderInfo,
  type AppRole,
} from '@reparo/shared';
import {
  approveProviderRegistration,
  createRegistration,
  deleteRegistration,
  fetchAllRegistrations,
  rejectProviderRegistration,
  resetRegistrationPassword,
  updateRegistrationRole,
} from '@/features/admin/admin-registrations-api';
import {
  notifyPendingApprovalsChanged,
  usePendingProviderApprovalsCount,
} from '@/features/admin/use-pending-provider-approvals';
import { useAuth } from '@/features/auth/auth-context';
import {
  NotificationCountBadge,
  PendingApprovalsInbox,
} from '@/components/admin/pending-approvals-inbox';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
const ROLE_SECTIONS: AppRole[] = ['admin', 'provider', 'client'];

const SEARCH_PLACEHOLDERS: Record<AppRole, string> = {
  admin: 'Buscar administrador por nome ou e-mail...',
  provider: 'Buscar prestador por nome, e-mail ou profissão...',
  client: 'Buscar cliente por nome, e-mail ou telefone...',
};

function matchesRegistrationSearch(registration: AdminRegistration, query: string) {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return true;

  const searchableValues = [
    registration.full_name ?? '',
    registration.email ?? '',
  ];

  if (registration.role === 'provider' && registration.providerInfo) {
    const info = registration.providerInfo;
    searchableValues.push(
      info.phone ?? '',
      info.bio ?? '',
      info.address ?? '',
      info.neighborhood ?? '',
      info.city ?? '',
      info.state ?? '',
      ...info.professions,
      ...info.subServices,
    );
  }

  if (registration.role === 'client' && registration.clientInfo) {
    const info = registration.clientInfo;
    searchableValues.push(info.phone ?? '');
    for (const address of info.addresses) {
      searchableValues.push(
        address.label ?? '',
        address.address ?? '',
        address.neighborhood ?? '',
        address.city ?? '',
        address.state ?? '',
      );
    }
  }

  return searchableValues.some((value) => value.toLowerCase().includes(normalizedQuery));
}

function formatAdminActionError(error: unknown, fallback: string): string {
  const raw = error instanceof Error ? error.message : fallback;
  const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '';

  if (
    code === 'PGRST202' ||
    raw.includes('PGRST202') ||
    raw.includes('404') ||
    raw.toLowerCase().includes('not found') ||
    raw.toLowerCase().includes('could not find the function')
  ) {
    return 'Funções admin ainda não foram instaladas no Supabase. Execute o arquivo supabase/migrations/apply-admin-functions-now.sql no SQL Editor do projeto.';
  }

  return raw || fallback;
}

function getInitials(name: string | null, email: string | null) {
  const source = name?.trim() || email?.trim() || '?';
  return source.slice(0, 2).toUpperCase();
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString('pt-BR');
}

function formatProviderAddress(info: {
  address: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
}) {
  const parts = [info.address, info.neighborhood, info.city, info.state].filter(Boolean);
  return parts.length > 0 ? parts.join(', ') : null;
}

function DetailRow({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value?.trim()) return null;

  return (
    <div className="space-y-0.5">
      <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="text-xs leading-relaxed text-foreground">{value}</p>
    </div>
  );
}

function TagList({ label, items }: { label: string; items: string[] }) {
  if (items.length === 0) return null;

  return (
    <div className="space-y-1">
      <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <div className="flex flex-wrap gap-1">
        {items.map((item) => (
          <Badge key={item} variant="secondary" className="text-[10px] font-normal">
            {item}
          </Badge>
        ))}
      </div>
    </div>
  );
}

function ProviderDetails({ info }: { info: AdminRegistrationProviderInfo }) {
  const address = formatProviderAddress(info);
  const pendingAddress = info.pendingProfile
    ? formatProviderAddress(info.pendingProfile)
    : null;

  return (
    <div className="space-y-2 rounded-lg border border-border/60 bg-muted/20 p-2.5">
      {info.pendingProfile ? (
        <div className="space-y-2 rounded-lg border border-amber-400/25 bg-amber-400/5 p-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-amber-300">
            Alterações solicitadas
          </p>
          <DetailRow label="Nome" value={info.pendingProfile.name} />
          <DetailRow label="Telefone" value={info.pendingProfile.phone} />
          <DetailRow label="Endereço" value={pendingAddress} />
          <DetailRow label="Biografia" value={info.pendingProfile.bio} />
          <TagList label="Profissões" items={info.pendingProfile.professions} />
          <TagList label="Sub-serviços" items={info.pendingProfile.subServices} />
        </div>
      ) : null}

      {info.approval_request_type === 'update' && info.pendingProfile ? (
        <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
          Perfil publicado atualmente
        </p>
      ) : null}

      <DetailRow label="Telefone" value={info.phone} />
      <DetailRow label="Endereço" value={address} />
      <DetailRow label="Biografia" value={info.bio} />
      <TagList label="Profissões" items={info.professions} />
      <TagList label="Sub-serviços" items={info.subServices} />
      <div className="flex flex-wrap gap-1 pt-0.5">
        <Badge variant={info.is_approved ? 'default' : 'secondary'} className="text-[10px]">
          {info.is_approved ? 'Aprovado' : 'Aguardando aprovação'}
        </Badge>
        <Badge variant={info.is_online ? 'default' : 'outline'} className="text-[10px]">
          {info.is_online ? 'Online' : 'Offline'}
        </Badge>
        {info.is_blocked && (
          <Badge variant="destructive" className="text-[10px]">
            Bloqueado
          </Badge>
        )}
        {info.total_reviews > 0 && (
          <Badge variant="outline" className="text-[10px]">
            {info.rating.toFixed(1)} · {info.total_reviews} avaliações
          </Badge>
        )}
      </div>
      {info.rejection_reason && (
        <DetailRow label="Motivo da rejeição" value={info.rejection_reason} />
      )}
    </div>
  );
}

function ClientDetails({ info }: { info: AdminRegistrationClientInfo }) {
  return (
    <div className="space-y-2 rounded-lg border border-border/60 bg-muted/20 p-2.5">
      <DetailRow label="Telefone" value={info.phone} />
      {info.addresses.length > 0 ? (
        <div className="space-y-1.5">
          <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
            Endereços
          </p>
          {info.addresses.map((address, index) => {
            const label = address.label?.trim();
            const fullAddress = [address.address, address.neighborhood, address.city, address.state]
              .filter(Boolean)
              .join(', ');

            return (
              <p key={`${fullAddress}-${index}`} className="text-xs leading-relaxed text-foreground">
                {label ? `${label}: ` : ''}
                {fullAddress || 'Endereço incompleto'}
              </p>
            );
          })}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">Nenhum endereço cadastrado.</p>
      )}
    </div>
  );
}

function RegistrationDetails({ registration }: { registration: AdminRegistration }) {
  if (registration.role === 'provider') {
    if (!registration.providerInfo) {
      return (
        <p className="rounded-lg border border-dashed border-border/60 bg-muted/10 p-2.5 text-xs text-muted-foreground">
          Perfil de prestador ainda não preenchido.
        </p>
      );
    }

    return <ProviderDetails info={registration.providerInfo} />;
  }

  if (registration.role === 'client') {
    if (!registration.clientInfo) {
      return (
        <p className="rounded-lg border border-dashed border-border/60 bg-muted/10 p-2.5 text-xs text-muted-foreground">
          Perfil de cliente ainda não preenchido.
        </p>
      );
    }

    return <ClientDetails info={registration.clientInfo} />;
  }

  return null;
}

export function AdminRegistrationsPage() {
  const { user } = useAuth();
  const { count: pendingApprovalsCount } = usePendingProviderApprovalsCount();
  const [profiles, setProfiles] = useState<AdminRegistration[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<AppRole>('client');
  const [activeTab, setActiveTab] = useState<AppRole>('admin');
  const [searchQueries, setSearchQueries] = useState<Record<AppRole, string>>({
    admin: '',
    provider: '',
    client: '',
  });
  const [passwordDrafts, setPasswordDrafts] = useState<Record<string, string>>({});
  const [resettingUserId, setResettingUserId] = useState<string | null>(null);
  const [processingApprovalId, setProcessingApprovalId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      setProfiles(await fetchAllRegistrations());
      notifyPendingApprovalsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar cadastros');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const groupedProfiles = useMemo(
    () =>
      ROLE_SECTIONS.reduce(
        (acc, sectionRole) => {
          acc[sectionRole] = profiles.filter((profile) => profile.role === sectionRole);
          return acc;
        },
        {} as Record<AppRole, AdminRegistration[]>,
      ),
    [profiles],
  );

  const pendingProviderApprovals = useMemo(
    () =>
      profiles
        .filter(
          (profile) =>
            profile.role === 'provider' && profile.providerInfo?.approval_request_type != null,
        )
        .sort((a, b) => {
          const dateA = a.providerInfo?.approval_requested_at ?? a.created_at;
          const dateB = b.providerInfo?.approval_requested_at ?? b.created_at;
          return new Date(dateB).getTime() - new Date(dateA).getTime();
        }),
    [profiles],
  );

  const pendingProviderIds = useMemo(
    () => new Set(pendingProviderApprovals.map((profile) => profile.id)),
    [pendingProviderApprovals],
  );

  const groupedProfilesForTabs = useMemo(
    () =>
      ROLE_SECTIONS.reduce(
        (acc, sectionRole) => {
          acc[sectionRole] = groupedProfiles[sectionRole].filter(
            (profile) => sectionRole !== 'provider' || !pendingProviderIds.has(profile.id),
          );
          return acc;
        },
        {} as Record<AppRole, AdminRegistration[]>,
      ),
    [groupedProfiles, pendingProviderIds],
  );

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setMessage('');

    const parsed = adminCreateRegistrationSchema.safeParse({ email, password, fullName, role });
    if (!parsed.success) {
      setError(parsed.error.errors[0]?.message ?? 'Dados inválidos');
      return;
    }

    setIsSubmitting(true);
    try {
      await createRegistration({
        email: parsed.data.email,
        password: parsed.data.password,
        fullName: parsed.data.fullName,
        role: parsed.data.role,
      });
      setEmail('');
      setPassword('');
      setFullName('');
      setRole('client');
      setActiveTab(parsed.data.role);
      setMessage('Cadastro criado com sucesso.');
      setIsCreateDialogOpen(false);
      await load();
    } catch (err) {
      setError(formatAdminActionError(err, 'Erro ao criar cadastro'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRoleChange = async (registration: AdminRegistration, newRole: AppRole) => {
    if (registration.role === newRole) return;

    setError('');
    setMessage('');
    try {
      await updateRegistrationRole(registration.id, newRole);
      setMessage(`Função de ${registration.full_name ?? registration.email} atualizada.`);
      setActiveTab(newRole);
      await load();
    } catch (err) {
      setError(formatAdminActionError(err, 'Erro ao alterar função'));
    }
  };

  const filteredGroupedProfiles = useMemo(
    () =>
      ROLE_SECTIONS.reduce(
        (acc, sectionRole) => {
          acc[sectionRole] = groupedProfilesForTabs[sectionRole].filter((profile) =>
            matchesRegistrationSearch(profile, searchQueries[sectionRole]),
          );
          return acc;
        },
        {} as Record<AppRole, AdminRegistration[]>,
      ),
    [groupedProfilesForTabs, searchQueries],
  );

  const handleTabChange = (tab: AppRole) => {
    setActiveTab(tab);
    setRole(tab);
  };

  const visibleProfiles = filteredGroupedProfiles[activeTab];
  const activeSearchQuery = searchQueries[activeTab].trim();
  const totalInActiveTab = groupedProfilesForTabs[activeTab].length;
  const filteredCount = visibleProfiles.length;

  const handleSearchChange = (sectionRole: AppRole, value: string) => {
    setSearchQueries((current) => ({ ...current, [sectionRole]: value }));
  };

  const handleApproveProvider = async (registration: AdminRegistration) => {
    const label = registration.full_name ?? registration.email ?? 'prestador';
    if (!window.confirm(`Aprovar o cadastro de ${label}?`)) return;

    setError('');
    setMessage('');
    setProcessingApprovalId(registration.id);
    try {
      await approveProviderRegistration(registration.id);
      setMessage(`Cadastro de ${label} aprovado.`);
      await load();
    } catch (err) {
      setError(formatAdminActionError(err, 'Erro ao aprovar cadastro'));
    } finally {
      setProcessingApprovalId(null);
    }
  };

  const handleRejectProvider = async (registration: AdminRegistration) => {
    const requestType = registration.providerInfo?.approval_request_type;
    if (!requestType) return;

    const label = registration.full_name ?? registration.email ?? 'prestador';
    const reason = window.prompt(`Motivo da recusa para ${label} (opcional):`) ?? undefined;
    if (reason === null) return;

    setError('');
    setMessage('');
    setProcessingApprovalId(registration.id);
    try {
      await rejectProviderRegistration(registration.id, requestType, reason);
      setMessage(`Solicitação de ${label} recusada.`);
      await load();
    } catch (err) {
      setError(formatAdminActionError(err, 'Erro ao recusar solicitação'));
    } finally {
      setProcessingApprovalId(null);
    }
  };

  const handleResetPassword = async (registration: AdminRegistration) => {
    const draft = passwordDrafts[registration.id] ?? '';
    const parsed = adminResetPasswordSchema.safeParse({ password: draft });
    if (!parsed.success) {
      setError(parsed.error.errors[0]?.message ?? 'Senha inválida');
      return;
    }

    const label = registration.full_name ?? registration.email ?? 'usuário';
    if (!window.confirm(`Redefinir a senha de ${label}?`)) {
      return;
    }

    setError('');
    setMessage('');
    setResettingUserId(registration.id);
    try {
      const userId = await resetRegistrationPassword(registration.id, parsed.data.password, {
        email: registration.email,
        fullName: registration.full_name,
        role: registration.role,
      });
      setPasswordDrafts((current) => ({ ...current, [registration.id]: '' }));
      setMessage(`Senha de ${label} redefinida com sucesso.`);
      if (userId !== registration.id) {
        await load();
      }
    } catch (err) {
      setError(formatAdminActionError(err, 'Erro ao redefinir senha'));
    } finally {
      setResettingUserId(null);
    }
  };

  const handleDelete = async (registration: AdminRegistration) => {
    const label = registration.full_name ?? registration.email ?? 'este usuário';
    if (!window.confirm(`Excluir o cadastro de ${label}? Esta ação não pode ser desfeita.`)) {
      return;
    }

    setError('');
    setMessage('');
    try {
      await deleteRegistration(registration.id);
      setMessage(`Cadastro de ${label} excluído.`);
      await load();
    } catch (err) {
      setError(formatAdminActionError(err, 'Erro ao excluir cadastro'));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-2xl uppercase tracking-widest">Controle de cadastros</h1>
          <NotificationCountBadge count={pendingApprovalsCount} />
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          Gerencie administradores, prestadores e clientes em um só lugar.
          {pendingApprovalsCount > 0 && (
            <>
              {' '}
              <span className="font-medium text-amber-300">
                {pendingApprovalsCount} solicitaç
                {pendingApprovalsCount === 1 ? 'ão' : 'ões'} aguardando sua revisão.
              </span>
            </>
          )}
        </p>
      </div>

      <div className="flex justify-end">
        <Button type="button" onClick={() => setIsCreateDialogOpen(true)}>
          <UserPlus className="h-4 w-4" strokeWidth={2.25} />
          Criar cadastro
        </Button>
      </div>

      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-primary" strokeWidth={2.25} />
              Criar cadastro
            </DialogTitle>
            <DialogDescription>
              Adicione um novo usuário com e-mail, senha e função.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="grid gap-4">
            <div className="space-y-2">
              <Label htmlFor="fullName">Nome completo</Label>
              <Input
                id="fullName"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                placeholder="Nome do usuário"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">E-mail</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="usuario@email.com"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Senha</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Mínimo 6 caracteres"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="role">Função</Label>
              <select
                id="role"
                value={role}
                onChange={(event) => setRole(event.target.value as AppRole)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {ROLE_SECTIONS.map((option) => (
                  <option key={option} value={option}>
                    {APP_ROLE_LABELS[option]}
                  </option>
                ))}
              </select>
            </div>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsCreateDialogOpen(false)}
                disabled={isSubmitting}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Criando...' : 'Criar cadastro'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {error && <p className="text-sm text-destructive">{error}</p>}
      {message && <p className="text-sm text-green-400">{message}</p>}

      {isLoading ? (
        <p className="text-muted-foreground">Carregando cadastros...</p>
      ) : (
        <section className="space-y-4">
          <PendingApprovalsInbox
            registrations={pendingProviderApprovals}
            isProcessingId={processingApprovalId}
            onApprove={handleApproveProvider}
            onReject={handleRejectProvider}
            renderDetails={(registration) => <RegistrationDetails registration={registration} />}
            getInitials={getInitials}
            formatDate={formatDate}
          />

          <div
            role="tablist"
            aria-label="Seções de cadastro"
            className="flex flex-wrap gap-2 border-b border-border pb-3"
          >
            {ROLE_SECTIONS.map((sectionRole) => (
              <button
                key={sectionRole}
                type="button"
                role="tab"
                aria-selected={activeTab === sectionRole}
                onClick={() => handleTabChange(sectionRole)}
                className={cn(
                  'inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium uppercase tracking-wide transition-colors',
                  activeTab === sectionRole
                    ? 'bg-primary/15 text-primary'
                    : 'text-muted-foreground hover:bg-primary/8 hover:text-primary',
                )}
              >
                {APP_ROLE_LABELS[sectionRole]}
                <Badge
                  variant={activeTab === sectionRole ? 'default' : 'secondary'}
                  className="h-5 min-w-5 justify-center px-1.5 text-[10px]"
                >
                  {groupedProfilesForTabs[sectionRole].length}
                </Badge>
                {sectionRole === 'provider' && pendingApprovalsCount > 0 && (
                  <Badge className="h-5 min-w-5 justify-center bg-amber-500 px-1.5 text-[10px] text-amber-950">
                    +{pendingApprovalsCount}
                  </Badge>
                )}
              </button>
            ))}
          </div>

          <div role="tabpanel" aria-label={APP_ROLE_LABELS[activeTab]}>
            <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <p className="text-sm text-muted-foreground">
                Exibindo cadastros de{' '}
                <span className="font-medium text-foreground">
                  {APP_ROLE_LABELS[activeTab].toLowerCase()}s
                </span>
                {activeSearchQuery ? (
                  <>
                    {' '}
                    ·{' '}
                    <span className="font-medium text-foreground">
                      {filteredCount} de {totalInActiveTab}
                    </span>
                  </>
                ) : (
                  <>
                    {' '}
                    ·{' '}
                    <span className="font-medium text-foreground">{totalInActiveTab}</span>
                  </>
                )}
                . Use o seletor em cada card para mudar a função ou redefinir a senha.
                {activeTab !== 'admin' && ' Os detalhes do perfil aparecem abaixo de cada cadastro.'}
              </p>
              <div className="relative w-full shrink-0 sm:max-w-sm">
                <Search
                  className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  strokeWidth={2.25}
                />
                <Input
                  className="h-9 pl-9 text-xs"
                  placeholder={SEARCH_PLACEHOLDERS[activeTab]}
                  value={searchQueries[activeTab]}
                  onChange={(event) => handleSearchChange(activeTab, event.target.value)}
                  aria-label={`Buscar ${APP_ROLE_LABELS[activeTab].toLowerCase()}s`}
                />
              </div>
            </div>

            {totalInActiveTab === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nenhum {APP_ROLE_LABELS[activeTab].toLowerCase()} cadastrado.
              </p>
            ) : filteredCount === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nenhum resultado para &quot;{activeSearchQuery}&quot;.
              </p>
            ) : (
              <div
                className={cn(
                  'grid gap-3',
                  activeTab === 'provider' ? 'md:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3',
                )}
              >
                {visibleProfiles.map((registration) => {
                  const isCurrentUser = registration.id === user?.id;

                  return (
                    <Card key={registration.id} className="card-subtle">
                      <CardContent className="space-y-3 p-3">
                        <div className="flex items-start gap-2.5">
                          <Avatar className="h-8 w-8 shrink-0">
                            <AvatarImage src={registration.avatar_url ?? undefined} />
                            <AvatarFallback className="text-xs">
                              {getInitials(registration.full_name, registration.email)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium leading-tight">
                              {registration.full_name || 'Sem nome'}
                              {isCurrentUser && (
                                <span className="ml-1 text-[10px] text-muted-foreground">(você)</span>
                              )}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">{registration.email}</p>
                            <p className="text-[10px] text-muted-foreground">
                              {formatDate(registration.created_at)}
                            </p>
                          </div>
                        </div>

                        <RegistrationDetails registration={registration} />

                        <div className="flex flex-col gap-2">
                          <select
                            value={registration.role}
                            onChange={(event) =>
                              handleRoleChange(registration, event.target.value as AppRole)
                            }
                            disabled={isCurrentUser && registration.role === 'admin'}
                            className="flex h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
                            aria-label={`Alterar função de ${registration.full_name ?? registration.email}`}
                          >
                            {ROLE_SECTIONS.map((option) => (
                              <option key={option} value={option}>
                                {APP_ROLE_LABELS[option]}
                              </option>
                            ))}
                          </select>

                          <Input
                            type="password"
                            value={passwordDrafts[registration.id] ?? ''}
                            onChange={(event) =>
                              setPasswordDrafts((current) => ({
                                ...current,
                                [registration.id]: event.target.value,
                              }))
                            }
                            placeholder="Nova senha"
                            className="h-8 text-xs"
                            aria-label={`Nova senha para ${registration.full_name ?? registration.email}`}
                          />

                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 w-full text-xs"
                            onClick={() => handleResetPassword(registration)}
                            disabled={resettingUserId === registration.id}
                          >
                            <KeyRound className="h-3.5 w-3.5" strokeWidth={2.25} />
                            {resettingUserId === registration.id ? 'Salvando...' : 'Redefinir senha'}
                          </Button>

                          <Button
                            size="sm"
                            variant="destructive"
                            className="h-8 w-full text-xs"
                            onClick={() => handleDelete(registration)}
                            disabled={isCurrentUser}
                          >
                            <Trash2 className="h-3.5 w-3.5" strokeWidth={2.25} />
                            Excluir
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
