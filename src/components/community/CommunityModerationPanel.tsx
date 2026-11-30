import { Colors } from "@/constants/Colors";
import { Fonts } from "@/constants/Fonts";
import type {
  CommunityModerationAction,
  CommunityModerationReport,
  CommunityModerationStatus,
  CommunityModerationUser,
  CommunityUserModerationAction,
} from "@/services/communityApiService";
import {
  getMobileAdminDashboard,
  getMobileModerationReports,
  getMobileModerationUsers,
  moderateMobileReport,
  moderateMobileUser,
  type MobileAdminDashboard,
} from "@/services/communityAdminService";
import MaterialIcons from "@/components/ui/CongIcon";
import { router } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

const FILTERS: Array<{ id: CommunityModerationStatus; label: string }> = [
  { id: "pending", label: "Pendentes" },
  { id: "reviewed", label: "Revisadas" },
  { id: "actioned", label: "Com ação" },
  { id: "dismissed", label: "Dispensadas" },
  { id: "all", label: "Todas" },
];

const REASON_LABELS: Record<CommunityModerationReport["reason"], string> = {
  spam: "Spam",
  harassment: "Assédio",
  hate: "Ódio / discriminação",
  misinformation: "Informação enganosa",
  privacy: "Privacidade / dados",
  scam: "Golpe / fraude",
  other: "Outro",
};

const TARGET_LABELS: Record<CommunityModerationReport["targetType"], string> = {
  post: "Publicação",
  comment: "Comentário",
  user: "Perfil",
};

const STATUS_LABELS: Record<CommunityModerationReport["status"], string> = {
  pending: "Pendente",
  reviewed: "Revisada",
  actioned: "Com ação",
  dismissed: "Dispensada",
};

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

// Denúncias, usuários e ações de moderação.
export default function CommunityModerationPanel({
  canManageUsers = false,
}: {
  canManageUsers?: boolean;
}) {
  const [mode, setMode] = useState<"dashboard" | "reports" | "users">(
    canManageUsers ? "dashboard" : "reports",
  );
  const [status, setStatus] = useState<CommunityModerationStatus>("pending");
  const [reports, setReports] = useState<CommunityModerationReport[]>([]);
  const [users, setUsers] = useState<CommunityModerationUser[]>([]);
  const [dashboard, setDashboard] = useState<MobileAdminDashboard | null>(null);
  const [userSearch, setUserSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  // Consulta os indicadores administrativos.
  const loadDashboard = useCallback(async () => {
    if (!canManageUsers) return;
    setLoading(true);
    setError(null);
    try {
      setDashboard(await getMobileAdminDashboard());
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível carregar o painel administrativo.",
      );
    } finally {
      setLoading(false);
    }
  }, [canManageUsers]);

  // Carrega as denúncias para análise.
  const loadReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setReports(await getMobileModerationReports(status));
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível carregar as denúncias.",
      );
    } finally {
      setLoading(false);
    }
  }, [status]);

  // Busca usuários para as ações administrativas.
  const loadUsers = useCallback(async () => {
    if (!canManageUsers) return;
    setLoading(true);
    setError(null);
    try {
      setUsers(await getMobileModerationUsers(userSearch));
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível carregar as contas.",
      );
    } finally {
      setLoading(false);
    }
  }, [canManageUsers, userSearch]);

  useEffect(() => {
    if (mode === "dashboard") void loadDashboard();
    else if (mode === "reports") void loadReports();
    else void loadUsers();
  }, [loadDashboard, loadReports, loadUsers, mode]);

  const pendingCount = useMemo(
    () =>
      dashboard?.community.reportsPending ??
      reports.filter((report) => report.status === "pending").length,
    [dashboard?.community.reportsPending, reports],
  );

  // Envia a decisão tomada sobre uma denúncia.
  async function act(
    report: CommunityModerationReport,
    action: CommunityModerationAction,
  ) {
    if (busyId) return;
    setBusyId(report.id);
    setError(null);
    try {
      const note =
        notes[report.id]?.trim() ||
        (action === "hide_content" ? REASON_LABELS[report.reason] : "");
      await moderateMobileReport(report.id, action, note);
      await loadReports();
      if (canManageUsers) void loadDashboard();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível concluir a moderação.",
      );
    } finally {
      setBusyId(null);
    }
  }

  // Executa uma ação administrativa sobre a conta.
  async function manageUser(
    user: CommunityModerationUser,
    action: CommunityUserModerationAction,
    reason = "",
  ) {
    if (busyId) return;
    const destructive = action === "ban" || action === "revoke_moderator";
    const title =
      action === "ban"
        ? "Banir esta conta?"
        : action === "unban"
          ? "Reativar esta conta?"
          : action === "grant_moderator"
            ? "Tornar moderador?"
            : "Remover moderação?";

    const execute = async () => {
      setBusyId(user.id);
      setError(null);
      try {
        await moderateMobileUser(user.id, action, reason);
        await Promise.all([
          loadUsers(),
          canManageUsers ? loadDashboard() : Promise.resolve(),
        ]);
      } catch (cause) {
        setError(
          cause instanceof Error
            ? cause.message
            : "Não foi possível alterar a conta.",
        );
      } finally {
        setBusyId(null);
      }
    };

    if (destructive) {
      Alert.alert(
        title,
        "Esta ação fica registrada no histórico administrativo da CONG.",
        [
          { text: "Cancelar", style: "cancel" },
          {
            text: "Confirmar",
            style: "destructive",
            onPress: () => void execute(),
          },
        ],
      );
    } else {
      await execute();
    }
  }

  function openTarget(report: CommunityModerationReport) {
    if (report.targetType === "post") {
      router.push(`/community/post/${report.targetId}` as never);
    } else if (report.targetType === "user") {
      router.push(`/community/profile/user/${report.targetId}` as never);
    } else if (report.target.authorUserId) {
      router.push(
        `/community/profile/user/${report.target.authorUserId}` as never,
      );
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.summaryCard}>
        <View style={styles.summaryIcon}>
          <MaterialIcons name="shield" size={22} color={Colors.primary700} />
        </View>
        <View style={styles.flex}>
          <Text style={styles.summaryTitle}>
            {canManageUsers ? "Administração e moderação" : "Moderação da comunidade"}
          </Text>
          <Text style={styles.summaryText}>
            {canManageUsers
              ? "Painel administrativo, denúncias, contas, banimentos e moderadores."
              : "Revise denúncias, remova/restaure conteúdo e registre as decisões."}
          </Text>
        </View>
        {pendingCount > 0 ? (
          <View style={styles.counterBadge}>
            <Text style={styles.counterText}>{pendingCount > 99 ? "99+" : pendingCount}</Text>
          </View>
        ) : null}
      </View>

      {canManageUsers ? (
        <View style={styles.modeRow}>
          <ModeButton
            label="Painel"
            icon="dashboard"
            active={mode === "dashboard"}
            onPress={() => setMode("dashboard")}
          />
          <ModeButton
            label="Denúncias"
            icon="report"
            active={mode === "reports"}
            onPress={() => setMode("reports")}
          />
          <ModeButton
            label="Contas"
            icon="manage-accounts"
            active={mode === "users"}
            onPress={() => setMode("users")}
          />
        </View>
      ) : null}

      {error ? (
        <View style={styles.errorBox}>
          <MaterialIcons name="error-outline" size={18} color={Colors.danger} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {mode === "dashboard" && canManageUsers ? (
        <AdminDashboard
          data={dashboard}
          loading={loading}
          onRefresh={() => void loadDashboard()}
          onReports={() => setMode("reports")}
          onUsers={() => setMode("users")}
        />
      ) : mode === "reports" ? (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterRow}
          >
            {FILTERS.map((filter) => {
              const active = filter.id === status;
              return (
                <Pressable
                  key={filter.id}
                  onPress={() => setStatus(filter.id)}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                >
                  <Text style={[styles.filterText, active && styles.filterTextActive]}>
                    {filter.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.toolbar}>
            <Text style={styles.toolbarText}>
              {loading
                ? "Carregando..."
                : `${reports.length} denúncia${reports.length === 1 ? "" : "s"}`}
            </Text>
            <Pressable onPress={() => void loadReports()} style={styles.refreshButton}>
              <MaterialIcons name="refresh" size={19} color={Colors.primary700} />
            </Pressable>
          </View>

          {!loading && reports.length === 0 ? (
            <View style={styles.empty}>
              <MaterialIcons name="verified-user" size={31} color={Colors.secondary600} />
              <Text style={styles.emptyTitle}>Nenhuma denúncia neste filtro</Text>
            </View>
          ) : null}

          {reports.map((report) => {
            const busy = busyId === report.id;
            const canHide = report.targetType !== "user";

            return (
              <View key={report.id} style={styles.reportCard}>
                <View style={styles.reportTop}>
                  <View style={styles.targetBadge}>
                    <Text style={styles.targetBadgeText}>
                      {TARGET_LABELS[report.targetType]}
                    </Text>
                  </View>
                  <View style={styles.statusBadge}>
                    <Text style={styles.statusBadgeText}>
                      {STATUS_LABELS[report.status]}
                    </Text>
                  </View>
                </View>

                <Text style={styles.reportTitle}>{report.target.label}</Text>
                {report.target.excerpt ? (
                  <Text style={styles.excerpt} numberOfLines={4}>
                    {report.target.excerpt}
                  </Text>
                ) : null}
                <Text style={styles.detailValue}>{REASON_LABELS[report.reason]}</Text>
                {report.details ? <Text style={styles.detailsText}>{report.details}</Text> : null}
                <Text style={styles.reporterText}>
                  Por {report.reporter.displayName}
                  {report.reporter.username ? ` (@${report.reporter.username})` : ""}
                  {" · "}
                  {formatDate(report.createdAt)}
                </Text>

                <Pressable onPress={() => openTarget(report)} style={styles.openButton}>
                  <MaterialIcons name="open-in-new" size={16} color={Colors.primary700} />
                  <Text style={styles.openButtonText}>
                    Abrir {report.targetType === "user" ? "perfil" : "conteúdo"}
                  </Text>
                </Pressable>

                <TextInput
                  value={notes[report.id] ?? ""}
                  onChangeText={(value) =>
                    setNotes((current) => ({
                      ...current,
                      [report.id]: value.slice(0, 1200),
                    }))
                  }
                  placeholder="Motivo / observação da moderação..."
                  placeholderTextColor={Colors.slate400}
                  multiline
                  style={styles.noteInput}
                />

                <View style={styles.actionRow}>
                  <Action
                    label="Revisar"
                    icon="done"
                    onPress={() => void act(report, "review")}
                    disabled={busy}
                  />
                  <Action
                    label="Dispensar"
                    icon="close"
                    onPress={() => void act(report, "dismiss")}
                    disabled={busy}
                  />
                  {canHide ? (
                    <Action
                      label="Remover da comunidade"
                      icon="visibility-off"
                      danger
                      onPress={() => void act(report, "hide_content")}
                      disabled={busy}
                    />
                  ) : null}
                  {canHide ? (
                    <Action
                      label="Restaurar conteúdo"
                      icon="visibility"
                      success
                      onPress={() => void act(report, "restore_content")}
                      disabled={busy}
                    />
                  ) : null}
                </View>

                {canManageUsers && report.targetType === "user" ? (
                  <View style={styles.adminActions}>
                    <Text style={styles.adminLabel}>ADMINISTRAÇÃO DA CONTA</Text>
                    <Text style={styles.adminHint}>
                      Apenas Administrador da Plataforma pode banir contas. Moderadores comuns
                      continuam restritos às ações de conteúdo.
                    </Text>
                    <View style={styles.actionRow}>
                      <Action
                        label="Banir conta"
                        icon="block"
                        danger
                        onPress={() =>
                          void manageUser(
                            {
                              id: report.targetId,
                              displayName: report.target.label,
                              username: null,
                              active: true,
                              platformRole: null,
                              platformRoleName: null,
                              reportCount: 0,
                              createdAt: report.createdAt,
                            },
                            "ban",
                            notes[report.id] ?? REASON_LABELS[report.reason],
                          )
                        }
                        disabled={busy}
                      />
                    </View>
                  </View>
                ) : null}
              </View>
            );
          })}
        </>
      ) : (
        <>
          <View style={styles.searchRow}>
            <MaterialIcons name="search" size={19} color={Colors.muted} />
            <TextInput
              multiline={false}
              textAlignVertical="center"
              value={userSearch}
              onChangeText={setUserSearch}
              onSubmitEditing={() => void loadUsers()}
              placeholder="Buscar pessoa ou @usuário"
              placeholderTextColor={Colors.slate400}
              style={styles.searchInput}
            />
            <Pressable onPress={() => void loadUsers()}>
              <MaterialIcons name="arrow-forward" size={19} color={Colors.primary700} />
            </Pressable>
          </View>

          {loading ? <ActivityIndicator color={Colors.primary700} /> : null}

          {users.map((user) => {
            const isAdmin = user.platformRole === "platform_admin";
            const isModerator = user.platformRole === "community_moderator";

            return (
              <View key={user.id} style={styles.userCard}>
                <View style={styles.userTop}>
                  <View style={[styles.userAvatar, !user.active && styles.userAvatarInactive]}>
                    <Text style={styles.userAvatarText}>
                      {user.displayName.slice(0, 2).toUpperCase()}
                    </Text>
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.userName}>{user.displayName}</Text>
                    <Text style={styles.userMeta}>
                      {user.username ? `@${user.username}` : "Sem @"}
                      {" · "}
                      {user.reportCount} denúncia(s)
                    </Text>
                  </View>
                  <View style={[styles.accountStatus, !user.active && styles.accountStatusBanned]}>
                    <Text
                      style={[
                        styles.accountStatusText,
                        !user.active && styles.accountStatusTextBanned,
                      ]}
                    >
                      {user.active
                        ? isAdmin
                          ? "Admin"
                          : isModerator
                            ? "Moderador"
                            : "Ativa"
                        : "Banida"}
                    </Text>
                  </View>
                </View>

                {!isAdmin ? (
                  user.active ? (
                    <View style={styles.actionRow}>
                      <Action
                        label="Banir"
                        icon="block"
                        danger
                        onPress={() => void manageUser(user, "ban", "Ação administrativa")}
                        disabled={busyId === user.id}
                      />
                      {isModerator ? (
                        <Action
                          label="Remover moderador"
                          icon="person-remove"
                          onPress={() => void manageUser(user, "revoke_moderator")}
                          disabled={busyId === user.id}
                        />
                      ) : (
                        <Action
                          label="Dar moderação"
                          icon="shield"
                          onPress={() => void manageUser(user, "grant_moderator")}
                          disabled={busyId === user.id}
                        />
                      )}
                    </View>
                  ) : (
                    <View style={styles.actionRow}>
                      <Action
                        label="Reativar"
                        icon="person-add"
                        success
                        onPress={() => void manageUser(user, "unban")}
                        disabled={busyId === user.id}
                      />
                    </View>
                  )
                ) : (
                  <Text style={styles.protectedAdmin}>
                    Administrador da plataforma protegido nesta tela.
                  </Text>
                )}
              </View>
            );
          })}
        </>
      )}
    </View>
  );
}

function ModeButton({
  label,
  icon,
  active,
  onPress,
}: {
  label: string;
  icon: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.modeButton, active && styles.modeButtonActive]}
    >
      <MaterialIcons
        name={icon}
        size={17}
        color={active ? Colors.white : Colors.primary700}
      />
      <Text style={[styles.modeText, active && styles.modeTextActive]}>{label}</Text>
    </Pressable>
  );
}

// Resumo dos indicadores da moderação.
function AdminDashboard({
  data,
  loading,
  onRefresh,
  onReports,
  onUsers,
}: {
  data: MobileAdminDashboard | null;
  loading: boolean;
  onRefresh: () => void;
  onReports: () => void;
  onUsers: () => void;
}) {
  if (loading && !data) {
    return (
      <View style={styles.dashboardLoading}>
        <ActivityIndicator color={Colors.primary700} />
        <Text style={styles.toolbarText}>Atualizando painel...</Text>
      </View>
    );
  }

  if (!data) return null;

  const metrics = [
    { label: "Usuários ativos", value: data.users.active, icon: "group", tone: "blue" as const },
    { label: "Contas banidas", value: data.users.banned, icon: "block", tone: "red" as const },
    { label: "Denúncias pendentes", value: data.community.reportsPending, icon: "report", tone: "red" as const },
    { label: "Publicações", value: data.community.postsPublished, icon: "dynamic-feed", tone: "blue" as const },
    { label: "ONGs", value: data.organizations.ngos, icon: "business", tone: "green" as const },
    { label: "Empresas", value: data.organizations.companies, icon: "business-center", tone: "neutral" as const },
    { label: "Vínculos pendentes", value: data.organizations.pendingMemberships, icon: "person-add-alt", tone: "blue" as const },
    { label: "Tarefas ativas", value: data.routine.activeItems, icon: "checklist", tone: "neutral" as const },
  ];

  return (
    <View style={styles.dashboardWrap}>
      <View style={styles.dashboardHeader}>
        <View style={styles.flex}>
          <Text style={styles.dashboardTitle}>Dashboard administrativo</Text>
          <Text style={styles.dashboardText}>
            Visão geral da plataforma. As ações continuam separadas por permissão.
          </Text>
        </View>
        <Pressable onPress={onRefresh} style={styles.refreshButton}>
          <MaterialIcons name="refresh" size={19} color={Colors.primary700} />
        </Pressable>
      </View>

      <View style={styles.metricsGrid}>
        {metrics.map((metric) => (
          <MetricCard key={metric.label} {...metric} />
        ))}
      </View>

      <View style={styles.dashboardSection}>
        <Text style={styles.dashboardSectionTitle}>Moderação</Text>
        <View style={styles.dashboardRow}>
          <View style={styles.flex}>
            <Text style={styles.dashboardRowTitle}>Denúncias pendentes</Text>
            <Text style={styles.dashboardRowText}>
              {data.community.reportsPending} aguardando análise · {data.community.reportsActioned} com ação aplicada.
            </Text>
          </View>
          <Pressable onPress={onReports} style={styles.dashboardLink}>
            <Text style={styles.dashboardLinkText}>Abrir</Text>
            <MaterialIcons name="chevron-right" size={18} color={Colors.primary700} />
          </Pressable>
        </View>
      </View>

      <View style={styles.dashboardSection}>
        <Text style={styles.dashboardSectionTitle}>Contas e papéis</Text>
        <View style={styles.dashboardRow}>
          <View style={styles.flex}>
            <Text style={styles.dashboardRowTitle}>
              {data.users.moderators} moderador(es) · {data.users.platformAdmins} admin(s)
            </Text>
            <Text style={styles.dashboardRowText}>
              Banir/reativar contas e conceder/remover moderação exige Administrador da Plataforma.
            </Text>
          </View>
          <Pressable onPress={onUsers} style={styles.dashboardLink}>
            <Text style={styles.dashboardLinkText}>Gerenciar</Text>
            <MaterialIcons name="chevron-right" size={18} color={Colors.primary700} />
          </Pressable>
        </View>
      </View>

      <View style={styles.dashboardSection}>
        <Text style={styles.dashboardSectionTitle}>Operação</Text>
        <Text style={styles.dashboardRowText}>
          {data.routine.completedItems} itens de rotina concluídos · {data.routine.assignedRelationships} atribuições registradas · {data.support.activeLinks} apoios ativos.
        </Text>
      </View>
    </View>
  );
}

function MetricCard({
  label,
  value,
  icon,
  tone,
}: {
  label: string;
  value: number;
  icon: string;
  tone: "blue" | "green" | "red" | "neutral";
}) {
  const palette =
    tone === "green"
      ? { soft: Colors.secondary50, color: Colors.secondary600 }
      : tone === "red"
        ? { soft: Colors.red50, color: Colors.danger }
        : tone === "neutral"
          ? { soft: Colors.slate100, color: Colors.slate600 }
          : { soft: Colors.primary50, color: Colors.primary700 };

  return (
    <View style={styles.metricCard}>
      <View style={[styles.metricIcon, { backgroundColor: palette.soft }]}>
        <MaterialIcons name={icon} size={18} color={palette.color} />
      </View>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

function Action({
  label,
  icon,
  onPress,
  disabled,
  danger,
  success,
}: {
  label: string;
  icon: string;
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
  success?: boolean;
}) {
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.actionButton,
        danger
          ? styles.dangerAction
          : success
            ? styles.successAction
            : styles.neutralAction,
        disabled && styles.disabled,
      ]}
    >
      <MaterialIcons
        name={icon}
        size={15}
        color={danger ? Colors.white : success ? Colors.secondary600 : Colors.primary700}
      />
      <Text
        style={[
          styles.actionText,
          danger && styles.dangerText,
          success && styles.successText,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 11,
  },
  flex: {
    flex: 1,
  },
  summaryCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: Colors.primary200,
    backgroundColor: Colors.white,
  },
  summaryIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.primary50,
  },
  summaryTitle: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 14,
    color: Colors.ink,
    fontWeight: "800",
  },
  summaryText: {
    marginTop: 2,
    fontFamily: Fonts.body,
    fontSize: 10,
    lineHeight: 15,
    color: Colors.muted,
  },
  counterBadge: {
    minWidth: 29,
    height: 29,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 15,
    backgroundColor: Colors.danger,
  },
  counterText: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 9,
    color: Colors.white,
    fontWeight: "900",
  },
  modeRow: {
    flexDirection: "row",
    gap: 7,
  },
  modeButton: {
    flex: 1,
    minHeight: 39,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.primary200,
    backgroundColor: Colors.white,
  },
  modeButtonActive: {
    backgroundColor: Colors.primary700,
    borderColor: Colors.primary700,
  },
  modeText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 9,
    color: Colors.primary700,
  },
  modeTextActive: {
    color: Colors.white,
  },
  filterRow: {
    gap: 7,
    paddingRight: 5,
  },
  filterChip: {
    minHeight: 34,
    justifyContent: "center",
    paddingHorizontal: 11,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  filterChipActive: {
    borderColor: Colors.primary200,
    backgroundColor: Colors.primary50,
  },
  filterText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 9,
    color: Colors.slate600,
  },
  filterTextActive: {
    color: Colors.primary700,
  },
  toolbar: {
    minHeight: 35,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  toolbarText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 9,
    color: Colors.muted,
  },
  refreshButton: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: Colors.white,
  },
  errorBox: {
    flexDirection: "row",
    gap: 7,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.red200,
    backgroundColor: Colors.red50,
  },
  errorText: {
    flex: 1,
    fontFamily: Fonts.body,
    fontSize: 10,
    lineHeight: 15,
    color: Colors.danger,
  },
  empty: {
    alignItems: "center",
    gap: 5,
    padding: 28,
    borderRadius: 15,
    backgroundColor: Colors.white,
  },
  emptyTitle: {
    fontFamily: Fonts.bodyBold,
    fontSize: 12,
    color: Colors.ink,
  },
  reportCard: {
    gap: 9,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  reportTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 7,
  },
  targetBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: Colors.primary50,
  },
  targetBadgeText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 8,
    color: Colors.primary700,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: Colors.slate100,
  },
  statusBadgeText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 8,
    color: Colors.slate600,
  },
  reportTitle: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 14,
    lineHeight: 19,
    color: Colors.ink,
    fontWeight: "800",
  },
  excerpt: {
    padding: 9,
    borderRadius: 11,
    backgroundColor: Colors.appSurfaceSubtle,
    fontFamily: Fonts.body,
    fontSize: 10,
    lineHeight: 15,
    color: Colors.slate600,
  },
  detailValue: {
    fontFamily: Fonts.bodyBold,
    fontSize: 10,
    color: Colors.ink,
  },
  detailsText: {
    fontFamily: Fonts.body,
    fontSize: 10,
    lineHeight: 15,
    color: Colors.slate600,
  },
  reporterText: {
    fontFamily: Fonts.body,
    fontSize: 9,
    color: Colors.muted,
  },
  openButton: {
    alignSelf: "flex-start",
    minHeight: 32,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    borderRadius: 10,
    backgroundColor: Colors.primary50,
  },
  openButtonText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 9,
    color: Colors.primary700,
  },
  noteInput: {
    minHeight: 66,
    padding: 9,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.appSurfaceSubtle,
    fontFamily: Fonts.body,
    fontSize: 10,
    color: Colors.ink,
    textAlignVertical: "top",
  },
  actionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  actionButton: {
    minHeight: 34,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingHorizontal: 9,
    borderRadius: 10,
  },
  neutralAction: {
    borderWidth: 1,
    borderColor: Colors.primary200,
    backgroundColor: Colors.primary50,
  },
  dangerAction: {
    backgroundColor: Colors.danger,
  },
  successAction: {
    borderWidth: 1,
    borderColor: Colors.secondary200,
    backgroundColor: Colors.secondary50,
  },
  actionText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 9,
    color: Colors.primary700,
  },
  dangerText: {
    color: Colors.white,
  },
  successText: {
    color: Colors.secondary600,
  },
  disabled: {
    opacity: 0.5,
  },
  adminActions: {
    gap: 7,
    paddingTop: 7,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  adminLabel: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 8,
    letterSpacing: 0.8,
    color: Colors.slate500,
    fontWeight: "800",
  },
  adminHint: {
    fontFamily: Fonts.body,
    fontSize: 9,
    lineHeight: 14,
    color: Colors.muted,
  },
  searchRow: {
    minHeight: 43,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  searchInput: {
    minWidth: 0,
    paddingVertical: 0,
    flex: 1,
    fontFamily: Fonts.body,
    fontSize: 11,
    color: Colors.ink,
  },
  userCard: {
    gap: 9,
    padding: 13,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  userTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  userAvatar: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.primary50,
  },
  userAvatarInactive: {
    backgroundColor: Colors.red50,
  },
  userAvatarText: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 10,
    color: Colors.primary700,
    fontWeight: "800",
  },
  userName: {
    fontFamily: Fonts.bodyBold,
    fontSize: 11,
    color: Colors.ink,
  },
  userMeta: {
    marginTop: 2,
    fontFamily: Fonts.body,
    fontSize: 9,
    color: Colors.muted,
  },
  accountStatus: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: Colors.secondary50,
  },
  accountStatusBanned: {
    backgroundColor: Colors.red50,
  },
  accountStatusText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 8,
    color: Colors.secondary600,
  },
  accountStatusTextBanned: {
    color: Colors.danger,
  },
  protectedAdmin: {
    fontFamily: Fonts.body,
    fontSize: 9,
    color: Colors.muted,
  },
  dashboardWrap: {
    gap: 10,
  },
  dashboardLoading: {
    minHeight: 150,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  dashboardHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  dashboardTitle: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 15,
    color: Colors.ink,
    fontWeight: "800",
  },
  dashboardText: {
    marginTop: 2,
    fontFamily: Fonts.body,
    fontSize: 10,
    lineHeight: 15,
    color: Colors.muted,
  },
  metricsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },
  metricCard: {
    width: "48%",
    minHeight: 98,
    gap: 5,
    padding: 11,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  metricIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  metricValue: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 18,
    color: Colors.ink,
    fontWeight: "900",
  },
  metricLabel: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 8,
    color: Colors.muted,
  },
  dashboardSection: {
    gap: 7,
    padding: 13,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  dashboardSectionTitle: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 11,
    color: Colors.ink,
    fontWeight: "800",
  },
  dashboardRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  dashboardRowTitle: {
    fontFamily: Fonts.bodyBold,
    fontSize: 10,
    color: Colors.ink,
  },
  dashboardRowText: {
    marginTop: 2,
    fontFamily: Fonts.body,
    fontSize: 9,
    lineHeight: 14,
    color: Colors.muted,
  },
  dashboardLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    minHeight: 34,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: Colors.primary50,
  },
  dashboardLinkText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 8,
    color: Colors.primary700,
  },
});
