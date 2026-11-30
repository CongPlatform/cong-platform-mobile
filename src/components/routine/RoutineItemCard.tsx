import { Colors } from "@/constants/Colors";
import { Fonts } from "@/constants/Fonts";
import type {
  RoutineAssignmentStatus,
  RoutineItem,
} from "@/services/routineService";
import MaterialIcons from "@/components/ui/CongIcon";
import { useEffect, useState } from "react";
import {
  Alert,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

const KIND_META = {
  agenda: {
    label: "Agenda",
    icon: "event",
    accent: Colors.routineAgendaAccent,
    soft: Colors.routineAgendaSoft,
    border: Colors.routineAgendaBorder,
  },
  task: {
    label: "Tarefa",
    icon: "checklist",
    accent: Colors.routineTaskAccent,
    soft: Colors.routineTaskSoft,
    border: Colors.routineTaskBorder,
  },
  activity: {
    label: "Atividade",
    icon: "assignment-ind",
    accent: Colors.routineActivityAccent,
    soft: Colors.routineActivitySoft,
    border: Colors.routineActivityBorder,
  },
} as const;

const STATUS_LABEL: Record<RoutineAssignmentStatus, string> = {
  pending: "Pendente",
  confirmed: "Confirmada",
  declined: "Recusada",
  in_progress: "Em andamento",
  completed: "Concluída",
  cancelled: "Cancelada",
};

function formatDate(value?: string | null, dateOnly = false) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const options: Intl.DateTimeFormatOptions = dateOnly
    ? { day: "2-digit", month: "2-digit", year: "numeric" }
    : {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      };
  return date.toLocaleString("pt-BR", options);
}

function primaryDate(item: RoutineItem) {
  return item.kind === "task" ? item.dueAt : item.startsAt;
}

function dateLabel(item: RoutineItem) {
  if (item.kind === "task") return "Prazo";
  if (item.kind === "agenda") return "Compromisso";
  return "Início";
}

function historyLabel(action: string) {
  const labels: Record<string, string> = {
    organization_created: "Criado pela organização",
    organization_updated: "Detalhes atualizados",
    organization_cancelled: "Cancelado pela organização",
    assignment_status: "Situação alterada",
    activity_joined: "Participação confirmada",
    activity_declined: "Participação recusada",
    completion_requested: "Conclusão solicitada",
    completion_approved: "Conclusão aprovada",
    completion_changes_requested: "Ajustes solicitados",
    created: "Item criado",
    updated: "Detalhes editados",
    cancelled: "Item cancelado",
    removed: "Item excluído da rotina",
    assignment_changed: "Andamento atualizado",
    assignee_added: "Novo responsável atribuído",
    assignee_removed: "Responsável removido",
    assignee_reactivated: "Responsável reatribuído",
  };
  return labels[action] ?? action.replace(/_/g, " ");
}

// Detalhes e ações disponíveis em cada item da rotina.
export default function RoutineItemCard({
  item,
  viewerUserId,
  highlighted = false,
  onStatus,
  onRequestCompletion,
}: {
  item: RoutineItem;
  viewerUserId?: string | null;
  highlighted?: boolean;
  onStatus?: (status: RoutineAssignmentStatus) => void | Promise<void>;
  onRequestCompletion?: (report: string) => void | Promise<void>;
}) {
  const meta = KIND_META[item.kind];
  const assignment =
    item.assignments.find((candidate) => candidate.userId === viewerUserId)
    ?? (item.source === "personal" ? item.assignments[0] : undefined);
  const status =
    assignment?.status
    ?? (item.status === "completed" ? "completed" : "pending");

  const [showReport, setShowReport] = useState(false);
  const [report, setReport] = useState(assignment?.completionReport ?? "");
  const [sending, setSending] = useState(false);
  const [changingStatus, setChangingStatus] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    setReport(assignment?.completionReport ?? "");
  }, [assignment?.completionReport]);

  const isOrganizationTask =
    item.source === "organization"
    && item.kind === "task"
    && item.status === "active"
    && assignment?.relationType === "assignee";
  const isParticipation =
    item.source === "organization"
    && item.status === "active"
    && (item.kind === "agenda" || item.kind === "activity")
    && !!assignment;
  const requestStatus = assignment?.completionRequestStatus ?? "none";

  async function changeStatus(nextStatus: RoutineAssignmentStatus) {
    if (!onStatus || changingStatus) return;
    setChangingStatus(true);
    try {
      await onStatus(nextStatus);
    } finally {
      setChangingStatus(false);
    }
  }

  function confirmDecline() {
    Alert.alert(
      "Recusar tarefa?",
      "A ONG verá que você recusou esta atribuição. Para receber a tarefa novamente, será necessária uma nova atribuição.",
      [
        { text: "Voltar", style: "cancel" },
        { text: "Recusar tarefa", style: "destructive", onPress: () => void changeStatus("declined") },
      ],
    );
  }

  // Envia o relato para solicitar a conclusão.
  async function submitCompletionRequest() {
    const value = report.trim();
    if (value.length < 10) {
      Alert.alert(
        "Conte como foi a tarefa",
        "Escreva um relato ou experiência com pelo menos 10 caracteres antes de pedir a conclusão.",
      );
      return;
    }
    if (!onRequestCompletion) return;

    setSending(true);
    try {
      await onRequestCompletion(value);
      setShowReport(false);
    } finally {
      setSending(false);
    }
  }

  return (
    <View
      style={[
        styles.card,
        { borderLeftColor: meta.accent },
        highlighted && styles.highlightedCard,
      ]}
    >
      <View style={styles.topRow}>
        <View
          style={[
            styles.kindBadge,
            { backgroundColor: meta.soft, borderColor: meta.border },
          ]}
        >
          <MaterialIcons
            name={meta.icon}
            size={15}
            color={meta.accent}
          />
          <Text style={[styles.kindText, { color: meta.accent }]}>
            {meta.label}
          </Text>
        </View>
        <Text style={styles.when}>
          {dateLabel(item)} {formatDate(
            primaryDate(item),
            item.kind === "task" && item.dueTimeSpecified === false,
          ) || "sem data"}
        </Text>
      </View>

      <Text
        style={[
          styles.title,
          status === "completed" && styles.completed,
        ]}
      >
        {item.title}
      </Text>
      {item.description ? (
        <Text style={styles.description}>{item.description}</Text>
      ) : null}

      {item.kind !== "task" && item.endsAt ? (
        <View style={styles.detailRow}>
          <MaterialIcons
            name="schedule"
            size={14}
            color={Colors.slate600}
          />
          <Text style={styles.detailText}>
            Término {formatDate(item.endsAt)}
          </Text>
        </View>
      ) : null}

      <View style={styles.metaWrap}>
        {item.organizationName ? (
          <View style={styles.metaChip}>
            <MaterialIcons
              name="business"
              size={14}
              color={Colors.slate600}
            />
            <Text style={styles.metaText}>{item.organizationName}</Text>
          </View>
        ) : (
          <View style={styles.metaChip}>
            <MaterialIcons
              name="person-outline"
              size={14}
              color={Colors.slate600}
            />
            <Text style={styles.metaText}>Rotina pessoal</Text>
          </View>
        )}

        {assignment?.functionLabel ? (
          <View style={styles.metaChip}>
            <MaterialIcons
              name="badge"
              size={14}
              color={Colors.slate600}
            />
            <Text style={styles.metaText}>{assignment.functionLabel}</Text>
          </View>
        ) : null}

        {item.location ? (
          <View style={styles.metaChip}>
            <MaterialIcons
              name="place"
              size={14}
              color={Colors.slate600}
            />
            <Text style={styles.metaText}>{item.location}</Text>
          </View>
        ) : null}

        {item.kind === "activity" ? (
          <View style={styles.metaChip}>
            <MaterialIcons
              name="groups"
              size={14}
              color={Colors.slate600}
            />
            <Text style={styles.metaText}>
              {item.capacity === null
                ? `${item.participantCount} participante(s)`
                : `${item.participantCount}/${item.capacity} participantes`}
            </Text>
          </View>
        ) : null}
      </View>

      {item.meetingUrl ? (
        <Pressable
          onPress={() => void Linking.openURL(item.meetingUrl as string)}
          style={styles.linkButton}
        >
          <MaterialIcons
            name="videocam"
            size={15}
            color={Colors.primary700}
          />
          <Text style={styles.linkText}>Abrir encontro online</Text>
        </Pressable>
      ) : null}

      {item.source === "organization"
        && item.kind === "task"
        && item.assignments.length === 1
        && item.assignments[0]?.relationType === "owner" ? (
          <Text style={styles.assignees}>
            Sem responsável atribuído. A ONG precisa distribuir esta tarefa.
          </Text>
        ) : null}

      {item.assignments.length > 1 ? (
        <Text style={styles.assignees}>
          {item.assignments.map((candidate) => candidate.displayName).join(" · ")}
        </Text>
      ) : null}

      {isParticipation && item.requiresConfirmation && status === "pending" ? (
        <View style={styles.confirmationInfo}>
          <MaterialIcons
            name="help-outline"
            size={17}
            color={meta.accent}
          />
          <Text style={styles.confirmationText}>
            A organização precisa da sua confirmação de presença.
          </Text>
        </View>
      ) : null}

      {isOrganizationTask && status === "pending" ? (
        <View style={styles.confirmationInfo}>
          <MaterialIcons name="info-outline" size={17} color={Colors.primary700} />
          <Text style={styles.confirmationText}>
            A ONG enviou esta tarefa para você. Aceite ou recuse antes de começar.
          </Text>
        </View>
      ) : null}

      {isOrganizationTask && requestStatus === "pending" ? (
        <View style={styles.requestInfo}>
          <View style={styles.requestTitleRow}>
            <MaterialIcons
              name="hourglass-top"
              size={17}
              color={Colors.primary700}
            />
            <Text style={styles.requestTitle}>
              Conclusão aguardando análise
            </Text>
          </View>
          {assignment?.completionReport ? (
            <Text style={styles.requestText}>
              {assignment.completionReport}
            </Text>
          ) : null}
        </View>
      ) : null}

      {isOrganizationTask && requestStatus === "changes_requested" ? (
        <View style={styles.changesInfo}>
          <View style={styles.requestTitleRow}>
            <MaterialIcons
              name="rate-review"
              size={17}
              color={Colors.routineTaskAccent}
            />
            <Text style={styles.changesTitle}>A ONG pediu ajustes</Text>
          </View>
          {assignment?.completionReviewNote ? (
            <Text style={styles.requestText}>
              {assignment.completionReviewNote}
            </Text>
          ) : null}
        </View>
      ) : null}

      {isOrganizationTask && requestStatus === "approved" ? (
        <View style={styles.approvedInfo}>
          <MaterialIcons
            name="verified"
            size={17}
            color={Colors.secondary600}
          />
          <Text style={styles.approvedText}>
            Conclusão aprovada pela organização
          </Text>
        </View>
      ) : null}

      {showReport
        && isOrganizationTask
        && requestStatus !== "pending"
        && requestStatus !== "approved" ? (
        <View style={styles.reportBox}>
          <Text style={styles.reportLabel}>
            Experiência / relato da tarefa
          </Text>
          <Text style={styles.reportHelper}>
            Conte o que foi feito, como foi a experiência e qualquer informação
            que ajude a ONG a validar a entrega.
          </Text>
          <TextInput
            value={report}
            onChangeText={setReport}
            placeholder="Ex.: Finalizei a atividade, conversei com a equipe e entreguei..."
            placeholderTextColor={Colors.slate400}
            multiline
            maxLength={2000}
            style={styles.reportInput}
          />
          <View style={styles.reportActions}>
            <Pressable
              onPress={() => setShowReport(false)}
              style={styles.cancelButton}
            >
              <Text style={styles.cancelText}>Cancelar</Text>
            </Pressable>
            <Pressable
              disabled={sending}
              onPress={() => void submitCompletionRequest()}
              style={[
                styles.sendRequestButton,
                sending && styles.disabled,
              ]}
            >
              <MaterialIcons name="send" size={15} color={Colors.white} />
              <Text style={styles.sendRequestText}>
                {sending ? "Enviando..." : "Enviar para análise"}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {(item.history?.length ?? 0) > 0 ? (
        <View>
          <Pressable
            onPress={() => setShowHistory((value) => !value)}
            style={styles.historyToggle}
          >
            <MaterialIcons
              name="history"
              size={15}
              color={Colors.primary700}
            />
            <Text style={styles.historyToggleText}>
              {showHistory ? "Ocultar histórico" : "Ver histórico"}
            </Text>
          </Pressable>

          {showHistory ? (
            <View style={styles.historyBox}>
              {(item.history ?? []).slice(0, 12).map((entry) => (
                <View key={entry.id} style={styles.historyRow}>
                  <View style={styles.historyDot} />
                  <View style={styles.flex}>
                    <Text style={styles.historyTitle}>
                      {historyLabel(entry.action)}
                    </Text>
                    <Text style={styles.historyMeta}>
                      {entry.actorName ? `${entry.actorName} · ` : ""}
                      {formatDate(entry.createdAt)}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}

      <View style={styles.actions}>
        {isOrganizationTask && status === "pending" && onStatus ? (
          <View style={styles.assignmentResponse}>
            <Pressable
              accessibilityRole="button"
              disabled={changingStatus}
              onPress={() => void changeStatus("confirmed")}
              style={[styles.confirmButton, changingStatus && styles.disabled]}
            >
              <MaterialIcons name="check-circle" size={16} color={Colors.white} />
              <Text style={styles.confirmButtonText}>
                {changingStatus ? "Salvando..." : "Aceitar tarefa"}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={changingStatus}
              onPress={confirmDecline}
              style={[styles.declineButton, changingStatus && styles.disabled]}
            >
              <MaterialIcons name="close" size={16} color={Colors.danger} />
              <Text style={styles.declineText}>Recusar tarefa</Text>
            </Pressable>
          </View>
        ) : null}

        {item.kind === "task"
          && onStatus
          && (item.source === "personal" || (
            isOrganizationTask && status === "confirmed"
            && requestStatus !== "pending" && requestStatus !== "approved"))
          && item.status === "active"
          && status !== "in_progress"
          && status !== "completed"
          && status !== "cancelled"
          && status !== "declined" ? (
          <Pressable
            style={styles.secondaryButton}
            disabled={changingStatus}
            onPress={() => void changeStatus("in_progress")}
          >
            <MaterialIcons
              name="play-arrow"
              size={16}
              color={Colors.primary700}
            />
            <Text style={styles.secondaryText}>Iniciar</Text>
          </Pressable>
        ) : null}

        {item.kind === "task"
          && item.source === "personal"
          && onStatus
          && status !== "completed"
          && item.status !== "cancelled" ? (
          <Pressable
            style={styles.completeButton}
            onPress={() => void onStatus("completed")}
          >
            <MaterialIcons name="check" size={16} color={Colors.white} />
            <Text style={styles.completeText}>Concluir</Text>
          </Pressable>
        ) : null}

        {item.kind === "task"
          && item.source === "personal"
          && onStatus
          && status === "completed" ? (
          <Pressable
            style={styles.secondaryButton}
            onPress={() => void onStatus("in_progress")}
          >
            <MaterialIcons
              name="undo"
              size={16}
              color={Colors.primary700}
            />
            <Text style={styles.secondaryText}>Reabrir</Text>
          </Pressable>
        ) : null}

        {isParticipation
          && onStatus
          && status === "pending" ? (
          <>
            <Pressable
              style={styles.confirmButton}
              onPress={() => void onStatus("confirmed")}
            >
              <MaterialIcons
                name="check-circle"
                size={16}
                color={Colors.white}
              />
              <Text style={styles.confirmButtonText}>
                Confirmar presença
              </Text>
            </Pressable>
            <Pressable
              style={styles.declineButton}
              onPress={() => void onStatus("declined")}
            >
              <MaterialIcons
                name="close"
                size={16}
                color={Colors.danger}
              />
              <Text style={styles.declineText}>Não vou</Text>
            </Pressable>
          </>
        ) : null}

        {isParticipation
          && onStatus
          && status === "confirmed" ? (
          <Pressable
            style={styles.declineButton}
            onPress={() => void onStatus("declined")}
          >
            <MaterialIcons
              name="event-busy"
              size={16}
              color={Colors.danger}
            />
            <Text style={styles.declineText}>Cancelar presença</Text>
          </Pressable>
        ) : null}

        {isOrganizationTask
          && onRequestCompletion
          && requestStatus !== "pending"
          && requestStatus !== "approved"
          && status === "in_progress" ? (
          <Pressable
            style={styles.requestButton}
            onPress={() => setShowReport((value) => !value)}
          >
            <MaterialIcons
              name={
                requestStatus === "changes_requested"
                  ? "replay"
                  : "task-alt"
              }
              size={16}
              color={Colors.white}
            />
            <Text style={styles.requestButtonText}>
              {requestStatus === "changes_requested"
                ? "Reenviar conclusão"
                : "Pedir conclusão"}
            </Text>
          </Pressable>
        ) : null}

        <View style={styles.statusPill}>
          <Text style={styles.statusText}>
            {isOrganizationTask && status === "confirmed" ? "Aceita" : STATUS_LABEL[status]}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  card: {
    gap: 9,
    padding: 15,
    borderRadius: 17,
    borderWidth: 1,
    borderLeftWidth: 4,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  highlightedCard: {
    borderColor: Colors.primary300,
    backgroundColor: Colors.primary50,
  },
  topRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  kindBadge: {
    minHeight: 30,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    borderRadius: 999,
    borderWidth: 1,
  },
  kindText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 10,
  },
  when: {
    flexShrink: 1,
    fontFamily: Fonts.bodySemiBold,
    fontSize: 9.5,
    color: Colors.muted,
    textAlign: "right",
  },
  title: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 16,
    lineHeight: 21,
    color: Colors.ink,
    fontWeight: "800",
  },
  completed: {
    textDecorationLine: "line-through",
    color: Colors.muted,
  },
  description: {
    fontFamily: Fonts.body,
    fontSize: 12,
    lineHeight: 18,
    color: Colors.slate600,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  detailText: {
    fontFamily: Fonts.body,
    fontSize: 9.5,
    color: Colors.slate600,
  },
  metaWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  metaChip: {
    maxWidth: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: Colors.appSurfaceSubtle,
  },
  metaText: {
    flexShrink: 1,
    fontFamily: Fonts.bodySemiBold,
    fontSize: 9,
    color: Colors.slate600,
  },
  linkButton: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 9,
    backgroundColor: Colors.primary50,
  },
  linkText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 9,
    color: Colors.primary700,
  },
  assignees: {
    fontFamily: Fonts.body,
    fontSize: 10,
    lineHeight: 15,
    color: Colors.muted,
  },
  confirmationInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    padding: 9,
    borderRadius: 11,
    backgroundColor: Colors.appSurfaceSubtle,
  },
  confirmationText: {
    flex: 1,
    fontFamily: Fonts.body,
    fontSize: 9.5,
    lineHeight: 14,
    color: Colors.slate600,
  },
  requestInfo: {
    gap: 5,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.primary200,
    backgroundColor: Colors.primary50,
  },
  changesInfo: {
    gap: 5,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.routineTaskBorder,
    backgroundColor: Colors.routineTaskSoft,
  },
  approvedInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.secondary200,
    backgroundColor: Colors.secondary50,
  },
  requestTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  requestTitle: {
    fontFamily: Fonts.bodyBold,
    fontSize: 10,
    color: Colors.primary700,
  },
  changesTitle: {
    fontFamily: Fonts.bodyBold,
    fontSize: 10,
    color: Colors.routineTaskAccent,
  },
  requestText: {
    fontFamily: Fonts.body,
    fontSize: 10,
    lineHeight: 15,
    color: Colors.slate600,
  },
  approvedText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 10,
    color: Colors.secondary600,
  },
  reportBox: {
    gap: 7,
    padding: 11,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.appSurfaceSubtle,
  },
  reportLabel: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 11,
    color: Colors.ink,
    fontWeight: "800",
  },
  reportHelper: {
    fontFamily: Fonts.body,
    fontSize: 9,
    lineHeight: 14,
    color: Colors.muted,
  },
  reportInput: {
    minHeight: 92,
    paddingHorizontal: 10,
    paddingTop: 10,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    fontFamily: Fonts.body,
    fontSize: 11,
    lineHeight: 17,
    color: Colors.ink,
    textAlignVertical: "top",
  },
  reportActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 7,
  },
  cancelButton: {
    minHeight: 34,
    justifyContent: "center",
    paddingHorizontal: 10,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  cancelText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 9,
    color: Colors.slate600,
  },
  sendRequestButton: {
    minHeight: 34,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingHorizontal: 10,
    borderRadius: 9,
    backgroundColor: Colors.primary700,
  },
  sendRequestText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 9,
    color: Colors.white,
  },
  historyToggle: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 5,
  },
  historyToggleText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 9,
    color: Colors.primary700,
  },
  historyBox: {
    gap: 7,
    marginTop: 4,
    padding: 10,
    borderRadius: 11,
    backgroundColor: Colors.appSurfaceSubtle,
  },
  historyRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 7,
  },
  historyDot: {
    width: 7,
    height: 7,
    marginTop: 4,
    borderRadius: 4,
    backgroundColor: Colors.primary300,
  },
  historyTitle: {
    fontFamily: Fonts.bodyBold,
    fontSize: 9,
    color: Colors.ink,
  },
  historyMeta: {
    marginTop: 1,
    fontFamily: Fonts.body,
    fontSize: 8,
    color: Colors.muted,
  },
  assignmentResponse: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    width: "100%",
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 7,
    marginTop: 2,
  },
  secondaryButton: {
    minHeight: 34,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.primary200,
    backgroundColor: Colors.primary50,
  },
  secondaryText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 10,
    color: Colors.primary700,
  },
  completeButton: {
    minHeight: 34,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: Colors.secondary600,
  },
  completeText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 10,
    color: Colors.white,
  },
  requestButton: {
    minHeight: 34,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: Colors.primary700,
  },
  requestButtonText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 10,
    color: Colors.white,
  },
  confirmButton: {
    minHeight: 34,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: Colors.secondary600,
  },
  confirmButtonText: {
    flexShrink: 1,
    fontFamily: Fonts.bodyBold,
    fontSize: 10,
    color: Colors.white,
  },
  declineButton: {
    minHeight: 34,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.red200,
    backgroundColor: Colors.red50,
  },
  declineText: {
    flexShrink: 1,
    fontFamily: Fonts.bodyBold,
    fontSize: 10,
    color: Colors.danger,
  },
  statusPill: {
    minHeight: 30,
    justifyContent: "center",
    paddingHorizontal: 9,
    borderRadius: 999,
    backgroundColor: Colors.slate100,
  },
  statusText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 9,
    color: Colors.slate600,
  },
  disabled: {
    opacity: 0.55,
  },
});
