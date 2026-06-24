import { BellRing, CheckCircle2, Clock3, XCircle } from 'lucide-react';
import {
  PROVIDER_APPROVAL_REQUEST_LABELS,
  type AdminRegistration,
  type ProviderApprovalRequestType,
} from '@reparo/shared';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface PendingApprovalsInboxProps {
  registrations: AdminRegistration[];
  isProcessingId: string | null;
  onApprove: (registration: AdminRegistration) => void;
  onReject: (registration: AdminRegistration) => void;
  renderDetails: (registration: AdminRegistration) => React.ReactNode;
  getInitials: (name: string | null, email: string | null) => string;
  formatDate: (value: string) => string;
}

function formatRequestedAt(value: string | null | undefined) {
  if (!value) return 'Data não informada';
  return new Date(value).toLocaleString('pt-BR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function requestTone(type: ProviderApprovalRequestType) {
  return type === 'initial'
    ? 'border-amber-400/40 bg-amber-400/10 text-amber-200'
    : 'border-sky-400/40 bg-sky-400/10 text-sky-200';
}

export function PendingApprovalsInbox({
  registrations,
  isProcessingId,
  onApprove,
  onReject,
  renderDetails,
  getInitials,
  formatDate,
}: PendingApprovalsInboxProps) {
  if (registrations.length === 0) return null;

  return (
    <section
      aria-label="Solicitações pendentes de aprovação"
      className="relative overflow-hidden rounded-2xl border border-amber-400/25 bg-gradient-to-br from-amber-500/[0.08] via-card to-card p-4 shadow-[0_0_40px_rgba(245,158,11,0.08)] sm:p-5"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-amber-400/10 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-10 left-8 h-24 w-24 rounded-full bg-primary/10 blur-3xl"
      />

      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-amber-400/30 bg-amber-400/10">
              <BellRing className="h-4 w-4 text-amber-300" strokeWidth={2.25} />
            </span>
            <h2 className="font-display text-base uppercase tracking-[0.2em] text-foreground">
              Fila de aprovações
            </h2>
            <Badge className="h-6 min-w-6 animate-pulse justify-center bg-amber-500 px-2 text-[11px] font-semibold text-amber-950">
              {registrations.length}
            </Badge>
          </div>
          <p className="max-w-xl text-xs leading-relaxed text-muted-foreground">
            Prestadores aguardando revisão do cadastro ou de alterações no perfil. Priorize estes cards
            antes da lista geral.
          </p>
        </div>
      </div>

      <div className="relative mt-4 grid gap-3 lg:grid-cols-2">
        {registrations.map((registration, index) => {
          const requestType = registration.providerInfo?.approval_request_type;
          if (!requestType) return null;

          const isProcessing = isProcessingId === registration.id;

          return (
            <Card
              key={registration.id}
              className={cn(
                'overflow-hidden border-amber-400/20 bg-background/70 backdrop-blur-sm transition-all duration-300 hover:border-amber-400/35 hover:shadow-[0_8px_30px_rgba(245,158,11,0.12)]',
                'animate-in fade-in slide-in-from-bottom-2',
              )}
              style={{ animationDelay: `${index * 60}ms`, animationFillMode: 'backwards' }}
            >
              <div className="h-1 bg-gradient-to-r from-amber-400 via-amber-500/80 to-transparent" />
              <CardContent className="space-y-3 p-4">
                <div className="flex items-start gap-3">
                  <Avatar className="h-10 w-10 shrink-0 ring-2 ring-amber-400/25">
                    <AvatarImage src={registration.avatar_url ?? undefined} />
                    <AvatarFallback className="text-xs">
                      {getInitials(registration.full_name, registration.email)}
                    </AvatarFallback>
                  </Avatar>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge className={cn('text-[10px] font-medium', requestTone(requestType))}>
                        {PROVIDER_APPROVAL_REQUEST_LABELS[requestType]}
                      </Badge>
                      <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                        <Clock3 className="h-3 w-3" strokeWidth={2.25} />
                        {formatRequestedAt(registration.providerInfo?.approval_requested_at)}
                      </span>
                    </div>
                    <p className="truncate text-sm font-semibold leading-tight">
                      {(registration.providerInfo?.pendingProfile?.name ??
                        registration.full_name) ||
                        'Sem nome'}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{registration.email}</p>
                    <p className="text-[10px] text-muted-foreground">
                      Cadastro em {formatDate(registration.created_at)}
                    </p>
                  </div>
                </div>

                {renderDetails(registration)}

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Button
                    size="sm"
                    className="h-9 bg-emerald-600 text-xs hover:bg-emerald-500"
                    disabled={isProcessing}
                    onClick={() => onApprove(registration)}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2.25} />
                    {isProcessing ? 'Processando...' : 'Aprovar'}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-9 border-destructive/40 text-xs text-destructive hover:bg-destructive/10"
                    disabled={isProcessing}
                    onClick={() => onReject(registration)}
                  >
                    <XCircle className="h-3.5 w-3.5" strokeWidth={2.25} />
                    Recusar
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
}

export function NotificationCountBadge({ count }: { count: number }) {
  if (count <= 0) return null;

  return (
    <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-amber-500 px-1.5 text-[11px] font-bold tabular-nums text-amber-950 shadow-[0_0_12px_rgba(245,158,11,0.45)]">
      {count > 99 ? '99+' : count}
    </span>
  );
}
