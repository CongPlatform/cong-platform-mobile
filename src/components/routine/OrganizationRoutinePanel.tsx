import type { ScrollViewInstance, TextInputInstance, ViewInstance } from "react-native";
import RoutineItemCard from "@/components/routine/RoutineItemCard";
import { Colors } from "@/constants/Colors";
import { Fonts } from "@/constants/Fonts";
import {
  cancelOrganizationRoutineItem,
  archiveOrganizationRoutineItem,
  cleanOrganizationRoutineItems,
  changeOrganizationMembership,
  createOrganizationRoutineItem,
  createOrganizationSupport,
  listSupportableNgos,
  reviewRoutineTaskCompletion,
  setOrganizationMemberFunction,
  updateOrganizationRoutineItem,
  updateOrganizationRoutineAssignments,
  updateMyRoutineAssignment,
  requestRoutineTaskCompletion,
  type OrganizationRoutineOverview,
  type RoutineAssignmentStatus,
  type RoutineKind,
  type RoutinePriority,
} from "@/services/routineService";
import MaterialIcons from "@/components/ui/CongIcon";
import { brazilianDateToTaskDueIso, brazilianDateTimeToIso, brazilianDateToIsoDate, isoDateToBrazilian, isoToBrazilianDateTime, maskBrazilianDate, todayBrazilian } from "@/utils/brazilianDate";
import { useMemo, useRef, useState, type RefObject } from "react";
import {
  Alert,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

const SUPPORT_LABELS: Record<string, string> = {
  financial: "Financeiro",
  material: "Materiais",
  services: "Serviços",
  technology: "Tecnologia",
  volunteering: "Voluntariado",
  other: "Outro",
};


function csvEscape(value: unknown) {
  const text = String(value ?? "").replace(/"/g, '""');
  return `"${text}"`;
}

// Tarefas, membros e compromissos da organização.
export default function OrganizationRoutinePanel({
  overview,
  onChanged,
  editFormRef,
  onEditFormOpen,
  onInputFocus,
}: {
  overview: OrganizationRoutineOverview;
  onChanged: () => Promise<void> | void;
  editFormRef?: RefObject<ViewInstance | null>;
  onEditFormOpen?: () => void;
  onInputFocus?: () => void;
}) {
  const { organization, permissions, summary, members, items, supportAnalytics } = overview;
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [assigningItemId, setAssigningItemId] = useState<string | null>(null);
  const [monitorItemId, setMonitorItemId] = useState<string | null>(null);
  const [assignmentDraft, setAssignmentDraft] = useState<string[]>([]);
  const [assignmentBusy, setAssignmentBusy] = useState(false);
  const [title, setTitle] = useState("");
  const titleInputRef = useRef<TextInputInstance>(null);
  const dateInputRef = useRef<TextInputInstance>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [kind, setKind] = useState<RoutineKind>("task");
  const [date, setDate] = useState(todayBrazilian());
  const [time, setTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [meetingUrl, setMeetingUrl] = useState("");
  const [mode, setMode] = useState<"in_person" | "online" | "hybrid" | "unspecified">("unspecified");
  const [requiresConfirmation, setRequiresConfirmation] = useState(true);
  const [capacity, setCapacity] = useState("");
  const [priority, setPriority] = useState<RoutinePriority>("normal");
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [assignmentFunction, setAssignmentFunction] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [functionDrafts, setFunctionDrafts] = useState<Record<string, string>>({});
  const [showSupportForm, setShowSupportForm] = useState(false);
  const [ngos, setNgos] = useState<Array<{ id: string; name: string }>>([]);
  const [supportNgo, setSupportNgo] = useState("");
  const [supportType, setSupportType] = useState<"financial" | "material" | "services" | "technology" | "volunteering" | "other">("technology");
  const [supportNotes, setSupportNotes] = useState("");
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [reviewBusyKey, setReviewBusyKey] = useState<string | null>(null);
  const [membershipBusyId, setMembershipBusyId] = useState<string | null>(null);
  const [cleaning, setCleaning] = useState(false);

  const activeMembers = useMemo(
    () => members.filter((member) => member.membershipStatus === "active"),
    [members],
  );
  const pendingMembers = useMemo(
    () => members.filter((member) => member.membershipStatus === "pending"),
    [members],
  );
  const suspendedMembers = useMemo(
    () => members.filter((member) => member.membershipStatus === "suspended"),
    [members],
  );

  const taskItems = useMemo(() => items.filter((item) => item.kind === "task" && item.status !== "cancelled"), [items]);
  const agendaItems = useMemo(() => items.filter((item) => item.kind === "agenda" && item.status !== "cancelled"), [items]);
  const activityItems = useMemo(() => items.filter((item) => item.kind === "activity" && item.status !== "cancelled"), [items]);

  const completionRequests = useMemo(
    () => items.flatMap((item) =>
      item.kind === "task"
        ? item.assignments
          .filter((assignment) => assignment.completionRequestStatus === "pending")
          .map((assignment) => ({ item, assignment }))
        : [],
    ),
    [items],
  );

  function resetRoutineForm() {
    setEditingItemId(null);
    setTitle("");
    setDescription("");
    setNotes("");
    setDate(todayBrazilian());
    setTime("");
    setEndTime("");
    setLocation("");
    setMeetingUrl("");
    setMode("unspecified");
    setRequiresConfirmation(true);
    setCapacity("");
    setPriority("normal");
    setSelectedUsers([]);
    setAssignmentFunction("");
  }

  // Preenche o formulário com um item existente.
  function startEdit(item: import("@/services/routineService").RoutineItem) {
    const primary = item.kind === "task" ? item.dueAt : item.startsAt;
    const startParts = isoToBrazilianDateTime(primary);
    const endParts = isoToBrazilianDateTime(item.endsAt);
    setEditingItemId(item.id);
    setKind(item.kind);
    setTitle(item.title);
    setDescription(item.description || "");
    setNotes(item.notes || "");
    setDate(startParts.date);
    setTime(
      item.kind === "task" && item.dueTimeSpecified === false
        ? ""
        : startParts.time,
    );
    setEndTime(item.endsAt ? endParts.time : "");
    setLocation(item.location || "");
    setMeetingUrl(item.meetingUrl || "");
    setMode(item.mode || "unspecified");
    setRequiresConfirmation(item.requiresConfirmation);
    setCapacity(item.capacity == null ? "" : String(item.capacity));
    setPriority(item.priority);
    setSelectedUsers([]);
    setAssignmentFunction("");
    setShowTaskForm(true);
    requestAnimationFrame(() => onEditFormOpen?.());
  }

  function startAssignmentEdit(item: import("@/services/routineService").RoutineItem) {
    if (!permissions.canManage || !permissions.canAssign || item.status !== "active") return;
    if (assigningItemId === item.id) {
      setAssigningItemId(null);
      return;
    }
    setAssigningItemId(item.id);
    setAssignmentDraft(item.assignments.filter((assignment) =>
      assignment.relationType === "assignee" && assignment.status !== "cancelled"
    ).map((assignment) => assignment.userId));
  }

  function confirmAssignments(item: import("@/services/routineService").RoutineItem) {
    if (assignmentBusy || !permissions.canAssign || !permissions.canManage) return;
    const current = item.assignments.filter((assignment) =>
      assignment.relationType === "assignee" && assignment.status !== "cancelled"
    ).map((assignment) => assignment.userId);
    const changed = current.length !== assignmentDraft.length
      || current.some((id) => !assignmentDraft.includes(id));
    if (!changed) {
      setAssigningItemId(null);
      return;
    }
    const removed = current.filter((id) => !assignmentDraft.includes(id)).length;
    const added = assignmentDraft.filter((id) => !current.includes(id)).length;
    Alert.alert(
      "Confirmar responsáveis?",
      `${added} nova(s) atribuição(ões) e ${removed} remoção(ões). As pessoas serão notificadas. Pedidos de conclusão em análise não podem ser removidos.`,
      [
        { text: "Voltar", style: "cancel" },
        {
          text: "Confirmar",
          onPress: () => {
            void (async () => {
              setAssignmentBusy(true);
              try {
                await updateOrganizationRoutineAssignments(
                  organization.id, item.id,
                  assignmentDraft.map((userId) => ({
                    userId,
                    functionLabel: item.assignments.find((person) => person.userId === userId)?.functionLabel
                      || undefined,
                  })),
                );
                setAssigningItemId(null);
                await onChanged();
              } catch (error) {
                Alert.alert("Não foi possível atribuir",
                  error instanceof Error ? error.message : "Tente novamente.");
              } finally {
                setAssignmentBusy(false);
              }
            })();
          },
        },
      ],
    );
  }

  function assignmentEditor(item: import("@/services/routineService").RoutineItem) {
    if (assigningItemId !== item.id) return null;
    return (
      <View style={styles.memberSelectWrap}>
        <Text style={styles.editAssignmentNote}>
          Selecione quem vai acompanhar este item. As alterações serão registradas no histórico.
        </Text>
        {activeMembers.filter((member) => member.userId !== item.createdByUserId).map((member) => {
          const selected = assignmentDraft.includes(member.userId);
          return (
            <Pressable
              key={member.userId}
              disabled={assignmentBusy}
              onPress={() => setAssignmentDraft((current) => selected
                ? current.filter((id) => id !== member.userId)
                : [...current, member.userId])}
              style={[styles.memberSelect, selected && styles.memberSelectActive]}
            >
              <MaterialIcons name={selected ? "check-circle" : "radio-button-unchecked"}
                size={17} color={selected ? Colors.secondary600 : Colors.slate400} />
              <Text style={styles.memberSelectName}>{member.displayName}</Text>
            </Pressable>
          );
        })}
        <Pressable disabled={assignmentBusy} onPress={() => confirmAssignments(item)}
          style={[styles.primaryButton, assignmentBusy && styles.disabled]}>
          <Text style={styles.primaryButtonText}>
            {assignmentBusy ? "Atualizando..." : "Salvar responsáveis"}
          </Text>
        </Pressable>
      </View>
    );
  }

  function monitoringPanel(item: import("@/services/routineService").RoutineItem) {
    if (!permissions.canManage || item.kind !== "task") return null;
    const assignees = item.assignments.filter((assignment) =>
      assignment.relationType === "assignee" && assignment.status !== "cancelled"
    );
    const done = assignees.filter((assignment) => assignment.status === "completed").length;
    const reviews = assignees.filter((assignment) =>
      assignment.completionRequestStatus === "pending"
    ).length;
    return (
      <View style={styles.monitorPanel}>
        <Pressable
          onPress={() => setMonitorItemId((current) => current === item.id ? null : item.id)}
          style={styles.manageEditButton}
        >
          <MaterialIcons name="fact-check" size={16} color={Colors.primary700} />
          <Text style={styles.manageEditText}>
            Acompanhamento: {done}/{assignees.length} concluídas
            {reviews ? ` · ${reviews} em análise` : ""}
          </Text>
        </Pressable>
        {monitorItemId === item.id ? (
          <View style={styles.monitorDetails}>
            {assignees.length ? assignees.map((assignment) => (
              <View key={assignment.userId} style={styles.monitorRow}>
                <Text style={styles.memberName}>{assignment.displayName}</Text>
                <Text style={styles.memberRole}>
                  {assignment.completionRequestStatus === "pending" ? "Conclusão em análise"
                    : assignment.completionRequestStatus === "approved" ? "Conclusão aprovada"
                    : assignment.status === "completed" ? "Concluída"
                    : assignment.status === "in_progress" ? "Em andamento"
                    : assignment.status === "declined" ? "Recusada"
                    : assignment.status === "confirmed" ? "Confirmada" : "Aguardando aceite"}
                </Text>
              </View>
            )) : <Text style={styles.helper}>Nenhum responsável atribuído.</Text>}
          </View>
        ) : null}
      </View>
    );
  }

  async function respondToAssignment(
    itemId: string, status: RoutineAssignmentStatus,
  ) {
    try {
      await updateMyRoutineAssignment(itemId, status);
      await onChanged();
    } catch (error) {
      Alert.alert("Não foi possível responder",
        error instanceof Error ? error.message : "Tente novamente.");
    }
  }

  async function sendCompletionRequest(itemId: string, report: string) {
    try {
      await requestRoutineTaskCompletion(itemId, report);
      await onChanged();
      Alert.alert("Pedido enviado", "A organização recebeu o pedido de conclusão.");
    } catch (error) {
      Alert.alert("Não foi possível pedir a conclusão",
        error instanceof Error ? error.message : "Tente novamente.");
      throw error;
    }
  }

  function organizationCard(item: import("@/services/routineService").RoutineItem) {
    const ownAssignment = item.assignments.find((assignment) =>
      assignment.userId === overview.viewerUserId &&
      (assignment.relationType === "assignee" ||
        assignment.relationType === "participant")
    );

    return (
      <RoutineItemCard
        item={item}
        viewerUserId={overview.viewerUserId}
        onStatus={ownAssignment
          ? (status) => respondToAssignment(item.id, status) : undefined}
        onRequestCompletion={
          ownAssignment?.relationType === "assignee" && item.kind === "task"
            ? (report) => sendCompletionRequest(item.id, report) : undefined
        }
      />
    );
  }

  // Cancela uma demanda da organização.
  function confirmArchive(itemId: string) {
    Alert.alert(
      "Excluir item finalizado?",
      "O item sairá do cronograma, mas o histórico de auditoria continuará salvo.",
      [
        { text: "Voltar", style: "cancel" },
        {
          text: "Excluir",
          style: "destructive",
          onPress: () => {
            void (async () => {
              try {
                await archiveOrganizationRoutineItem(organization.id, itemId);
                await onChanged();
              } catch (error) {
                Alert.alert("Não foi possível excluir",
                  error instanceof Error ? error.message : "Tente novamente.");
              }
            })();
          },
        },
      ],
    );
  }

  function confirmCleanup(status: "completed" | "cancelled") {
    const label = status === "completed" ? "concluídas" : "canceladas";
    Alert.alert(
      `Limpar tarefas ${label}?`,
      `As tarefas ${label} desta instituição sairão do cronograma. O histórico será preservado.`,
      [
        { text: "Voltar", style: "cancel" },
        {
          text: "Limpar",
          style: "destructive",
          onPress: () => {
            void (async () => {
              setCleaning(true);
              try {
                const result = await cleanOrganizationRoutineItems(organization.id, status);
                await onChanged();
                Alert.alert("Limpeza concluída", `${result.archived} tarefa(s) removida(s) do cronograma.`);
              } catch (error) {
                Alert.alert("Não foi possível limpar",
                  error instanceof Error ? error.message : "Tente novamente.");
              } finally {
                setCleaning(false);
              }
            })();
          },
        },
      ],
    );
  }

  async function cancelItem(itemId: string) {
    Alert.alert(
      "Excluir da rotina?",
      "O item será cancelado e deixará a lista ativa. As pessoas envolvidas serão avisadas e o histórico será preservado.",
      [
        { text: "Voltar", style: "cancel" },
        {
          text: "Cancelar item",
          style: "destructive",
          onPress: () => {
            void (async () => {
              try {
                await cancelOrganizationRoutineItem(organization.id, itemId);
                if (editingItemId === itemId) {
                  resetRoutineForm();
                  setShowTaskForm(false);
                }
                await onChanged();
              } catch (error) {
                Alert.alert(
                  "Não foi possível cancelar",
                  error instanceof Error ? error.message : "Tente novamente.",
                );
              }
            })();
          },
        },
      ],
    );
  }

  // Cria ou atualiza uma tarefa da equipe.
  async function createTask() {
    if (kind !== "task" && !time.trim()) {
      setFormError("Informe o horário do compromisso ou da atividade.");
      return;
    }

    const when = kind === "task" && !time.trim()
      ? brazilianDateToTaskDueIso(date)
      : brazilianDateTimeToIso(date, time);
    const ending = kind !== "task" && endTime ? brazilianDateTimeToIso(date, endTime) : null;

    if (!title.trim() || !when) {
      setFormError(!title.trim()
        ? "Informe o título para continuar."
        : "Informe uma data válida e, se usar horário, informe HH:MM.");
      if (!title.trim()) titleInputRef.current?.focus();
      else dateInputRef.current?.focus();
      return;
    }
    if (!editingItemId && kind === "task" && selectedUsers.length === 0) {
      setFormError("Selecione ao menos um responsável para distribuir esta tarefa.");
      return;
    }
    setFormError(null);

    if (ending && new Date(ending).getTime() <= new Date(when).getTime()) {
      Alert.alert("Horário inválido", "O término precisa ser posterior ao início.");
      return;
    }

    const parsedCapacity = capacity.trim() ? Number(capacity) : null;
    if (
      kind === "activity"
      && parsedCapacity !== null
      && (!Number.isInteger(parsedCapacity) || parsedCapacity < 1)
    ) {
      Alert.alert("Vagas inválidas", "Informe uma quantidade de vagas maior que zero.");
      return;
    }

    setBusy(true);
    try {
      const payload = {
        kind,
        title: title.trim(),
        description: description.trim(),
        notes: notes.trim(),
        dueAt: kind === "task" ? when : null,
        dueTimeSpecified: kind === "task" ? Boolean(time.trim()) : undefined,
        startsAt: kind !== "task" ? when : null,
        endsAt: kind !== "task" ? ending : null,
        location: kind !== "task" ? location.trim() : "",
        meetingUrl: kind !== "task" ? meetingUrl.trim() : "",
        mode: kind !== "task" ? mode : "unspecified",
        requiresConfirmation: kind !== "task" ? requiresConfirmation : false,
        capacity: kind === "activity" ? parsedCapacity : null,
        priority: kind === "task" ? priority : "normal",
      } as const;

      if (editingItemId) {
        await updateOrganizationRoutineItem(
          organization.id,
          editingItemId,
          payload,
        );
      } else {
        await createOrganizationRoutineItem(organization.id, {
          ...payload,
          assignments: selectedUsers.map((userId) => ({
            userId,
            functionLabel: assignmentFunction.trim(),
          })),
        });
      }

      resetRoutineForm();
      setShowTaskForm(false);
      await onChanged();
    } catch (error) {
      Alert.alert("Não foi possível salvar", error instanceof Error ? error.message : "Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  async function saveFunction(userId: string, current: string | null) {
    const value = (functionDrafts[userId] ?? current ?? "").trim();
    if (!value) {
      Alert.alert("Informe uma função", "Ex.: Coordenação, Fotografia, Apoio no evento.");
      return;
    }
    try {
      await setOrganizationMemberFunction(organization.id, userId, value);
      await onChanged();
    } catch (error) {
      Alert.alert("Não foi possível salvar", error instanceof Error ? error.message : "Tente novamente.");
    }
  }

  // Aprova ou altera o vínculo de um membro.
  async function membershipAction(membershipId: string, action: "approve" | "suspend" | "reactivate") {
    if (!permissions.canManageMembers || membershipBusyId) return;
    setMembershipBusyId(membershipId);
    try {
      await changeOrganizationMembership(organization.id, membershipId, action);
      await onChanged();
    } catch (error) {
      Alert.alert("Não foi possível alterar o vínculo", error instanceof Error ? error.message : "Tente novamente.");
    } finally {
      setMembershipBusyId(null);
    }
  }

  // Analisa o pedido de conclusão de uma tarefa.
  async function reviewCompletion(itemId: string, userId: string, decision: "approve" | "changes_requested") {
    if (!permissions.canManage) return;
    const key = `${itemId}:${userId}`;
    const note = (reviewNotes[key] ?? "").trim();
    if (decision === "changes_requested" && note.length < 3) {
      Alert.alert("Explique o ajuste", "Escreva uma orientação curta para a pessoa saber o que precisa ser ajustado.");
      return;
    }
    setReviewBusyKey(key);
    try {
      await reviewRoutineTaskCompletion(itemId, userId, decision, note);
      setReviewNotes((current) => ({ ...current, [key]: "" }));
      await onChanged();
      Alert.alert(
        decision === "approve" ? "Conclusão aprovada" : "Ajustes solicitados",
        decision === "approve"
          ? "A tarefa foi marcada como concluída para essa pessoa."
          : "A pessoa recebeu o retorno e poderá reenviar o pedido de conclusão.",
      );
    } catch (error) {
      Alert.alert("Não foi possível revisar", error instanceof Error ? error.message : "Tente novamente.");
    } finally {
      setReviewBusyKey(null);
    }
  }

  // Exporta os dados visíveis da rotina.
  async function exportCsv() {
    if (!permissions.canManage) return;
    const rows = [
      [
        "Organização",
        "Tipo",
        "Tarefa",
        "Status",
        "Prioridade",
        "Data",
        "Responsável",
        "Função",
        "Situação do responsável",
        "Pedido de conclusão",
        "Relato / experiência",
        "Retorno da ONG",
      ],
      ...items.flatMap((item) => {
        const rawDate = item.dueAt ?? item.startsAt ?? "";
        const dateValue = item.kind === "task" && item.dueTimeSpecified === false
          ? isoToBrazilianDateTime(rawDate).date : rawDate;
        if (!item.assignments.length) {
          return [[organization.name, item.kind, item.title, item.status, item.priority, dateValue, "Sem responsável", "", "", "", "", ""]];
        }
        return item.assignments.map((assignment) => [
          organization.name,
          item.kind,
          item.title,
          item.status,
          item.priority,
          dateValue,
          assignment.displayName,
          assignment.functionLabel ?? "",
          assignment.status,
          assignment.completionRequestStatus,
          assignment.completionReport ?? "",
          assignment.completionReviewNote ?? "",
        ]);
      }),
    ];
    const csv = `\ufeff${rows.map((row) => row.map(csvEscape).join(";")).join("\r\n")}`;
    const filename = `CONG-${organization.name.replace(/[^a-z0-9]+/gi, "-")}-tarefas.csv`;

    try {
      if (Platform.OS === "web") {
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = filename;
        anchor.click();
        URL.revokeObjectURL(url);
        return;
      }
      const { File, Paths } = await import("expo-file-system");
      const file = new File(Paths.cache, filename);
      file.create({ overwrite: true });
      await file.write(csv);
      await Share.share({
        title: "Planilha de tarefas da CONG",
        message: "Distribuição de tarefas exportada pela CONG.",
        url: file.uri,
      });
    } catch (error) {
      Alert.alert("Não foi possível exportar", error instanceof Error ? error.message : "Tente novamente.");
    }
  }

  async function openSupportForm() {
    setShowSupportForm((value) => !value);
    if (!ngos.length) {
      try {
        setNgos(await listSupportableNgos());
      } catch {
        setNgos([]);
      }
    }
  }

  // Registra uma solicitação de apoio.
  async function registerSupport() {
    if (!supportNgo) {
      Alert.alert("Escolha uma ONG", "Selecione a organização que recebeu o apoio.");
      return;
    }
    setBusy(true);
    try {
      await createOrganizationSupport(organization.id, {
        beneficiaryOrganizationId: supportNgo,
        supportType,
        notes: supportNotes.trim(),
        startedAt: brazilianDateToIsoDate(todayBrazilian()) ?? undefined,
      });
      setSupportNgo("");
      setSupportNotes("");
      setShowSupportForm(false);
      await onChanged();
    } catch (error) {
      Alert.alert("Não foi possível registrar o apoio", error instanceof Error ? error.message : "Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.organizationCard}>
        <View style={styles.orgIcon}>
          <MaterialIcons name={organization.organizationType === "company" ? "business-center" : "business"} size={23} color={Colors.primary700} />
        </View>
        <View style={styles.flex}>
          <Text style={styles.orgName}>{organization.name}</Text>
          <Text style={styles.orgRole}>{organization.roleName} · {organization.organizationType === "company" ? "Empresa apoiadora" : "ONG"}</Text>
        </View>
        {permissions.canManage ? (
          <Pressable
            onPress={() => {
              if (showTaskForm) {
                resetRoutineForm();
                setShowTaskForm(false);
              } else {
                resetRoutineForm();
                setShowTaskForm(true);
              }
            }}
            style={styles.addButton}
          >
            <MaterialIcons name={showTaskForm ? "close" : "add-task"} size={19} color={Colors.white} />
          </Pressable>
        ) : null}
      </View>

      <View style={styles.accessCard}>
        <View style={styles.accessIcon}>
          <MaterialIcons
            name={permissions.canManage ? "admin-panel-settings" : "visibility"}
            size={20}
            color={Colors.primary700}
          />
        </View>
        <View style={styles.flex}>
          <Text style={styles.accessTitle}>
            {permissions.canManage ? "Gestão da organização" : "Acompanhamento da organização"}
          </Text>
          <Text style={styles.accessText}>
            {permissions.canManage
              ? "Você pode criar e distribuir tarefas, acompanhar o cronograma, organizar a equipe e exportar a distribuição."
              : "Você pode acompanhar a distribuição e o cronograma desta organização. O que for atribuído a você também aparece em Minha rotina."}
          </Text>
          {organization.organizationType === "company" && permissions.canViewSupportAnalytics ? (
            <Text style={styles.accessMeta}>Empresa apoiadora · indicadores e histórico de apoio disponíveis abaixo.</Text>
          ) : null}
        </View>
      </View>

      <View style={styles.summaryGrid}>
        <Summary label="Pendentes" value={summary.pending} icon="pending-actions" tone="blue" />
        <Summary label="Concluídas" value={summary.completed} icon="task-alt" tone="green" />
        <Summary label="Atrasadas" value={summary.overdue} icon="warning-amber" tone="red" />
        <Summary label="Equipe ativa" value={summary.activeMembers} icon="groups" tone="neutral" />
      </View>

      {permissions.canManage && completionRequests.length ? (
        <View style={styles.completionSection}>
          <View style={styles.headingRow}>
            <View style={styles.flex}>
              <Text style={styles.sectionTitle}>Pedidos de conclusão</Text>
              <Text style={styles.helper}>Revise o relato enviado antes de considerar a tarefa concluída.</Text>
            </View>
            <View style={styles.requestCount}><Text style={styles.requestCountText}>{completionRequests.length}</Text></View>
          </View>
          {completionRequests.map(({ item, assignment }) => {
            const key = `${item.id}:${assignment.userId}`;
            const isBusy = reviewBusyKey === key;
            return (
              <View key={key} style={styles.completionCard}>
                <View style={styles.completionTop}>
                  <View style={styles.completionIcon}><MaterialIcons name="fact-check" size={19} color={Colors.primary700} /></View>
                  <View style={styles.flex}>
                    <Text style={styles.memberName}>{assignment.displayName}</Text>
                    <Text style={styles.completionTask}>{item.title}</Text>
                  </View>
                </View>
                {assignment.functionLabel ? <Text style={styles.completionMeta}>Função: {assignment.functionLabel}</Text> : null}
                <View style={styles.reportPreview}>
                  <Text style={styles.reportPreviewLabel}>Relato / experiência</Text>
                  <Text style={styles.reportPreviewText}>{assignment.completionReport || "Sem relato informado."}</Text>
                </View>
                <TextInput
                  onFocus={onInputFocus}
                  value={reviewNotes[key] ?? ""}
                  onChangeText={(value) => setReviewNotes((current) => ({ ...current, [key]: value }))}
                  placeholder="Retorno da ONG (opcional ao aprovar; obrigatório ao pedir ajustes)"
                  placeholderTextColor={Colors.slate400}
                  multiline
                  style={[styles.input, styles.reviewInput]}
                />
                <View style={styles.reviewActions}>
                  <Pressable
                    disabled={isBusy}
                    onPress={() => void reviewCompletion(item.id, assignment.userId, "changes_requested")}
                    style={[styles.adjustButton, isBusy && styles.disabled]}
                  >
                    <MaterialIcons name="rate-review" size={16} color={Colors.routineTaskAccent} />
                    <Text style={styles.adjustText}>Pedir ajustes</Text>
                  </Pressable>
                  <Pressable
                    disabled={isBusy}
                    onPress={() => void reviewCompletion(item.id, assignment.userId, "approve")}
                    style={[styles.approveCompletionButton, isBusy && styles.disabled]}
                  >
                    <MaterialIcons name="verified" size={16} color={Colors.white} />
                    <Text style={styles.approveCompletionText}>{isBusy ? "Salvando..." : "Aprovar conclusão"}</Text>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>
      ) : null}

      {showTaskForm && permissions.canManage ? (
        <View
          ref={editFormRef}
          onLayout={() => {
            if (editingItemId) onEditFormOpen?.();
          }}
          style={styles.formCard}
        >
          <Text style={styles.sectionTitle}>
            {editingItemId ? "Editar item da rotina" : "Criar na rotina da organização"}
          </Text>
          <Text style={styles.helper}>
            {editingItemId
              ? "As pessoas relacionadas receberão uma notificação quando os detalhes forem alterados."
              : "Tarefa é uma entrega com prazo. Agenda é um compromisso com horário. Atividade é uma ação de participação, com presença e vagas."}
          </Text>

          <View style={styles.kindGuide}>
            <View style={styles.kindGuideItem}>
              <MaterialIcons name="checklist" size={18} color={Colors.routineTaskAccent} />
              <View style={styles.flex}>
                <Text style={styles.kindGuideTitle}>Tarefa</Text>
                <Text style={styles.kindGuideText}>Entrega com responsável, prazo e validação de conclusão.</Text>
              </View>
            </View>
            <View style={styles.kindGuideItem}>
              <MaterialIcons name="event" size={18} color={Colors.routineAgendaAccent} />
              <View style={styles.flex}>
                <Text style={styles.kindGuideTitle}>Agenda</Text>
                <Text style={styles.kindGuideText}>Compromisso com data, horário, local e confirmação quando necessário.</Text>
              </View>
            </View>
            <View style={styles.kindGuideItem}>
              <MaterialIcons name="assignment-ind" size={18} color={Colors.routineActivityAccent} />
              <View style={styles.flex}>
                <Text style={styles.kindGuideTitle}>Atividade</Text>
                <Text style={styles.kindGuideText}>Ação participativa; pode ter vagas abertas ou participantes já escolhidos.</Text>
              </View>
            </View>
          </View>

          <View style={styles.chipRow}>
            {(["task", "agenda", "activity"] as RoutineKind[]).map((value) => (
              <Pressable
                key={value}
                disabled={!!editingItemId}
                onPress={() => setKind(value)}
                style={[
                  styles.chip,
                  kind === value && styles.chipActive,
                  !!editingItemId && kind !== value && styles.disabled,
                ]}
              >
                <Text style={[styles.chipText, kind === value && styles.chipTextActive]}>
                  {value === "task" ? "Tarefa" : value === "agenda" ? "Agenda" : "Atividade"}
                </Text>
              </Pressable>
            ))}
          </View>

          <TextInput
            onFocus={onInputFocus}
            multiline={false}
            textAlignVertical="center"
            ref={titleInputRef}
            value={title}
            onChangeText={(value) => { setTitle(value); setFormError(null); }}
            placeholder={
              kind === "task"
                ? "Ex.: finalizar arte do evento"
                : kind === "agenda"
                  ? "Ex.: reunião de alinhamento"
                  : "Ex.: mutirão de arrecadação"
            }
            placeholderTextColor={Colors.slate400}
            style={styles.input}
          />

          {formError ? <Text style={[styles.helper, { color: Colors.danger }]}>{formError}</Text> : null}

          <TextInput
            onFocus={onInputFocus}
            value={description}
            onChangeText={setDescription}
            placeholder={
              kind === "task"
                ? "O que deve ser entregue? (opcional)"
                : "Informações importantes para participação (opcional)"
            }
            placeholderTextColor={Colors.slate400}
            multiline
            style={[styles.input, styles.notes]}
          />

          <Text style={styles.fieldLabel}>
            {kind === "task" ? "Prazo da entrega" : "Data e horário de início"}
          </Text>
          <View style={styles.row}>
            <TextInput
              onFocus={onInputFocus}
              multiline={false}
              textAlignVertical="center"
              ref={dateInputRef}
              value={date}
              onChangeText={(value) => setDate(maskBrazilianDate(value))}
              placeholder="DD/MM/AAAA"
              placeholderTextColor={Colors.slate400}
              style={[styles.input, styles.flex]}
            />
            <TextInput
              onFocus={onInputFocus}
              multiline={false}
              textAlignVertical="center"
              value={time}
              onChangeText={setTime}
              placeholder="HH:MM"
              placeholderTextColor={Colors.slate400}
              style={[styles.input, styles.time]}
            />
          </View>

          {kind === "task" ? (
            <Text style={styles.editAssignmentNote}>
              Horário opcional. Deixe vazio para registrar apenas a data.
            </Text>
          ) : null}

          {kind !== "task" ? (
            <>
              <Text style={styles.fieldLabel}>Término e local</Text>
              <View style={styles.row}>
                <TextInput
                  onFocus={onInputFocus}
                  multiline={false}
                  textAlignVertical="center"
                  value={endTime}
                  onChangeText={setEndTime}
                  placeholder="Fim HH:MM"
                  placeholderTextColor={Colors.slate400}
                  style={[styles.input, styles.time]}
                />
                <TextInput
                  onFocus={onInputFocus}
                  multiline={false}
                  textAlignVertical="center"
                  value={location}
                  onChangeText={setLocation}
                  placeholder="Local (opcional)"
                  placeholderTextColor={Colors.slate400}
                  style={[styles.input, styles.flex]}
                />
              </View>

              <View style={styles.chipRow}>
                {([
                  ["unspecified", "Não informado"],
                  ["in_person", "Presencial"],
                  ["online", "Online"],
                  ["hybrid", "Híbrido"],
                ] as const).map(([value, label]) => (
                  <Pressable key={value} onPress={() => setMode(value)} style={[styles.smallChip, mode === value && styles.smallChipActive]}>
                    <Text style={[styles.smallChipText, mode === value && styles.smallChipTextActive]}>{label}</Text>
                  </Pressable>
                ))}
              </View>

              {mode === "online" || mode === "hybrid" ? (
                <TextInput
                  onFocus={onInputFocus}
                  multiline={false}
                  textAlignVertical="center"
                  value={meetingUrl}
                  onChangeText={setMeetingUrl}
                  placeholder="Link da reunião (opcional)"
                  placeholderTextColor={Colors.slate400}
                  style={styles.input}
                />
              ) : null}

              <Pressable
                onPress={() => setRequiresConfirmation((value) => !value)}
                style={[styles.confirmToggle, requiresConfirmation && styles.confirmToggleActive]}
              >
                <MaterialIcons
                  name={requiresConfirmation ? "check-box" : "check-box-outline-blank"}
                  size={18}
                  color={requiresConfirmation ? Colors.primary700 : Colors.slate500}
                />
                <View style={styles.flex}>
                  <Text style={styles.confirmToggleTitle}>Exigir confirmação de presença</Text>
                  <Text style={styles.confirmToggleText}>A pessoa poderá confirmar ou recusar no próprio Mobile.</Text>
                </View>
              </Pressable>
            </>
          ) : null}

          {kind === "activity" ? (
            <TextInput
              onFocus={onInputFocus}
              multiline={false}
              textAlignVertical="center"
              value={capacity}
              onChangeText={setCapacity}
              keyboardType="number-pad"
              placeholder="Vagas (vazio = sem limite)"
              placeholderTextColor={Colors.slate400}
              style={styles.input}
            />
          ) : null}

          {kind === "task" ? (
            <>
              <Text style={styles.fieldLabel}>Prioridade</Text>
              <View style={styles.chipRow}>
                {(["low", "normal", "high", "urgent"] as RoutinePriority[]).map((value) => (
                  <Pressable key={value} onPress={() => setPriority(value)} style={[styles.smallChip, priority === value && styles.smallChipActive]}>
                    <Text style={[styles.smallChipText, priority === value && styles.smallChipTextActive]}>
                      {value === "low" ? "Baixa" : value === "normal" ? "Normal" : value === "high" ? "Alta" : "Urgente"}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </>
          ) : null}

          {!editingItemId ? (
            <>
              <Text style={styles.fieldLabel}>
                {kind === "task" ? "Responsáveis" : "Participantes já definidos (opcional)"}
              </Text>
              <View style={styles.memberSelectWrap}>
                {activeMembers.filter(
                  (member) => member.userId !== overview.viewerUserId
                ).map((member) => {
                  const selected = selectedUsers.includes(member.userId);
                  return (
                    <Pressable
                      key={member.userId}
                      onPress={() => setSelectedUsers((current) => selected ? current.filter((id) => id !== member.userId) : [...current, member.userId])}
                      style={[styles.memberSelect, selected && styles.memberSelectActive]}
                    >
                      <MaterialIcons
                        name={selected ? "check-circle" : "radio-button-unchecked"}
                        size={17}
                        color={selected ? Colors.secondary600 : Colors.slate400}
                      />
                      <View style={styles.flex}>
                        <Text style={styles.memberSelectName}>{member.displayName}</Text>
                        <Text style={styles.memberSelectRole}>{member.functionLabel || member.collaborationRoles.join(" · ") || member.roleName}</Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>

              <TextInput
                onFocus={onInputFocus}
                multiline={false}
                textAlignVertical="center"
                value={assignmentFunction}
                onChangeText={setAssignmentFunction}
                placeholder={kind === "task" ? "Função nesta tarefa (opcional)" : "Função na participação (opcional)"}
                placeholderTextColor={Colors.slate400}
                style={styles.input}
              />
            </>
          ) : (
            <Text style={styles.editAssignmentNote}>
              Responsáveis e participantes atuais são preservados ao editar os detalhes.
            </Text>
          )}

          <TextInput
            onFocus={onInputFocus}
            value={notes}
            onChangeText={setNotes}
            placeholder={kind === "task" ? "Orientações da entrega (opcional)" : "Orientações de participação (opcional)"}
            placeholderTextColor={Colors.slate400}
            multiline
            style={[styles.input, styles.notes]}
          />
          <Pressable disabled={busy} onPress={() => void createTask()} style={[styles.primaryButton, busy && styles.disabled]}>
            <MaterialIcons name={kind === "task" ? "assignment-add" : kind === "agenda" ? "event" : "event-available"} size={17} color={Colors.white} />
            <Text style={styles.primaryButtonText}>
              {busy
                ? "Salvando..."
                : editingItemId
                  ? "Salvar alterações"
                  : kind === "task"
                    ? "Criar e distribuir tarefa"
                    : kind === "agenda"
                      ? "Adicionar à agenda"
                      : "Criar atividade"}
            </Text>
          </Pressable>
        </View>
      ) : null}

      <View style={styles.headingRow}>
        <View>
          <Text style={styles.sectionTitle}>Distribuição de tarefas</Text>
          <Text style={styles.helper}>Acompanhamento por pessoa, função e andamento.</Text>
        </View>
        {permissions.canManage ? (
          <Pressable onPress={() => void exportCsv()} style={styles.exportButton}>
            <MaterialIcons name="table-view" size={17} color={Colors.primary700} />
            <Text style={styles.exportText}>Planilha</Text>
          </Pressable>
        ) : null}
      </View>

      {activeMembers.map((member) => {
        const total = member.assignedTasks;
        const percentage = total ? Math.round((member.completedTasks / total) * 100) : 0;
        return (
          <View key={member.userId} style={styles.distributionCard}>
            <View style={styles.distributionTop}>
              <View style={styles.avatar}><Text style={styles.avatarText}>{member.displayName.slice(0, 2).toUpperCase()}</Text></View>
              <View style={styles.flex}>
                <Text style={styles.memberName}>{member.displayName}</Text>
                <Text style={styles.memberRole}>{member.functionLabel || member.collaborationRoles.join(" · ") || member.roleName}</Text>
              </View>
              <Text style={styles.percent}>{percentage}%</Text>
            </View>
            <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${percentage}%` }]} /></View>
            <Text style={styles.progressText}>{member.completedTasks} concluída(s) de {member.assignedTasks} atribuída(s)</Text>
          </View>
        );
      })}

      {permissions.canManageMembers ? (
        <View style={styles.teamCard}>
          <Text style={styles.sectionTitle}>Equipe e funções</Text>
          <Text style={styles.helper}>Defina a função interna de cada pessoa na ONG, como Voluntário, Moderador interno, Coordenação, Desenvolvimento ou Comunicação. Isso não concede poderes administrativos globais da CONG.</Text>
          {pendingMembers.length ? <Text style={styles.pendingTitle}>Solicitações pendentes</Text> : null}
          {pendingMembers.map((member) => (
            <View key={member.membershipId} style={styles.pendingRow}>
              <View style={styles.flex}>
                <Text style={styles.memberName}>
                  {member.displayName}
                </Text>
                <Text style={styles.memberRole}>
                  {member.collaborationRoles.join(" · ") || "Representante"}
                </Text>
              </View>
              <Pressable disabled={membershipBusyId !== null} onPress={() => void membershipAction(member.membershipId, "approve")} style={[styles.approveButton, membershipBusyId !== null && styles.disabled]}>
                <Text style={styles.approveText}>Aprovar</Text>
              </Pressable>
            </View>
          ))}
          {activeMembers.map((member) => (
            <View key={member.userId} style={styles.functionBlock}>
              <View style={styles.functionRow}>
                <View style={styles.flex}>
                  <Text style={styles.memberName}>
                    {member.displayName}
                  </Text>
                  <Text style={styles.memberRole}>
                    {member.collaborationRoles.join(" · ") || member.roleName}
                  </Text>
                </View>
                <TextInput
                  onFocus={onInputFocus}
                  multiline={false}
                  textAlignVertical="center"
                  value={functionDrafts[member.userId] ?? member.functionLabel ?? ""}
                  onChangeText={(value) => setFunctionDrafts((current) => ({ ...current, [member.userId]: value }))}
                  placeholder="Ex.: Moderador interno"
                  placeholderTextColor={Colors.slate400}
                  style={styles.functionInput}
                />
                <Pressable onPress={() => void saveFunction(member.userId, member.functionLabel)} style={styles.saveFunction}>
                  <MaterialIcons
                    name="save"
                    size={17}
                    color={Colors.primary700}
                  />
                </Pressable>
              </View>
              <Pressable disabled={membershipBusyId !== null} onPress={() => void membershipAction(member.membershipId, "suspend")} style={[styles.suspendLink, membershipBusyId !== null && styles.disabled]}>
                <MaterialIcons
                  name="person-off"
                  size={14}
                  color={Colors.danger}
                />
                <Text style={styles.suspendLinkText}>Suspender vínculo</Text>
              </Pressable>
            </View>
          ))}
          {suspendedMembers.length ? <Text style={styles.pendingTitle}>Vínculos suspensos</Text> : null}
          {suspendedMembers.map((member) => (
            <View key={member.membershipId} style={styles.suspendedRow}>
              <View style={styles.flex}>
                <Text style={styles.memberName}>
                  {member.displayName}
                </Text>
                <Text style={styles.memberRole}>
                  {member.functionLabel || member.collaborationRoles.join(" · ") || member.roleName}
                </Text>
              </View>
              <Pressable disabled={membershipBusyId !== null} onPress={() => void membershipAction(member.membershipId, "reactivate")} style={[styles.reactivateButton, membershipBusyId !== null && styles.disabled]}>
                <MaterialIcons
                  name="person-add"
                  size={15}
                  color={Colors.secondary600}
                />
                <Text style={styles.reactivateText}>Reativar</Text>
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}

      <View style={styles.headingRow}>
        <View>
          <Text style={styles.sectionTitle}>Cronograma da organização</Text>
          <Text style={styles.helper}>Cada bloco mantém sua finalidade: compromissos, entregas e participações.</Text>
        </View>
      </View>

      <Text style={styles.timelineLabel}>AGENDA · COMPROMISSOS</Text>
      {agendaItems.length ? agendaItems.map((item) => (
        <View key={item.id} style={styles.managedItem}>
          {organizationCard(item)}
          {permissions.canManage && item.status === "completed" ? (
            <Pressable onPress={() => confirmArchive(item.id)} style={styles.manageCancelButton}>
              <MaterialIcons name="delete-outline" size={16} color={Colors.danger} />
              <Text style={styles.manageCancelText}>Excluir item concluído</Text>
            </Pressable>
          ) : null}
          {permissions.canManage && item.status === "active" ? (
            <View style={styles.manageRow}>
              <Pressable onPress={() => startEdit(item)} style={styles.manageEditButton}>
                <MaterialIcons
                  name="edit"
                  size={15}
                  color={Colors.primary700}
                />
                <Text style={styles.manageEditText}>Editar</Text>
              </Pressable>
              {permissions.canAssign ? (
                <Pressable onPress={() => startAssignmentEdit(item)} style={styles.manageEditButton}>
                  <MaterialIcons name="group" size={15} color={Colors.primary700} />
                  <Text style={styles.manageEditText}>Responsáveis</Text>
                </Pressable>
              ) : null}
              <Pressable onPress={() => void cancelItem(item.id)} style={styles.manageCancelButton}>
                <MaterialIcons
                  name="event-busy"
                  size={15}
                  color={Colors.danger}
                />
                <Text style={styles.manageCancelText}>Cancelar</Text>
              </Pressable>
            </View>
          ) : null}
          {assignmentEditor(item)}
        </View>
      )) : <View style={styles.empty}><Text style={styles.emptyText}>Nenhum compromisso agendado.</Text></View>}

      <Text style={styles.timelineLabel}>TAREFAS · ENTREGAS</Text>
      {permissions.canManage ? (
        <View style={styles.manageRow}>
          <Pressable
            disabled={cleaning}
            onPress={() => confirmCleanup("completed")}
            style={[styles.manageCancelButton, cleaning && styles.disabled]}
          >
            <MaterialIcons name="delete-sweep" size={16} color={Colors.danger} />
            <Text style={styles.manageCancelText}>Limpar tarefas concluídas</Text>
          </Pressable>
          <Pressable
            disabled={cleaning}
            onPress={() => confirmCleanup("cancelled")}
            style={[styles.manageCancelButton, cleaning && styles.disabled]}
          >
            <MaterialIcons name="delete-outline" size={16} color={Colors.danger} />
            <Text style={styles.manageCancelText}>Limpar tarefas canceladas</Text>
          </Pressable>
        </View>
      ) : null}
      {taskItems.length ? taskItems.map((item) => (
        <View key={item.id} style={styles.managedItem}>
          {organizationCard(item)}
          {permissions.canManage && item.status === "completed" ? (
            <Pressable onPress={() => confirmArchive(item.id)} style={styles.manageCancelButton}>
              <MaterialIcons name="delete-outline" size={16} color={Colors.danger} />
              <Text style={styles.manageCancelText}>Excluir item concluído</Text>
            </Pressable>
          ) : null}
          {monitoringPanel(item)}
          {permissions.canManage && item.status === "active" ? (
            <View style={styles.manageRow}>
              <Pressable onPress={() => startEdit(item)} style={styles.manageEditButton}>
                <MaterialIcons
                  name="edit"
                  size={15}
                  color={Colors.primary700}
                />
                <Text style={styles.manageEditText}>Editar</Text>
              </Pressable>
              {permissions.canAssign ? (
                <Pressable onPress={() => startAssignmentEdit(item)} style={styles.manageEditButton}>
                  <MaterialIcons name="group" size={15} color={Colors.primary700} />
                  <Text style={styles.manageEditText}>Responsáveis</Text>
                </Pressable>
              ) : null}
              <Pressable onPress={() => void cancelItem(item.id)} style={styles.manageCancelButton}>
                <MaterialIcons
                  name="cancel"
                  size={15}
                  color={Colors.danger}
                />
                <Text style={styles.manageCancelText}>Cancelar</Text>
              </Pressable>
            </View>
          ) : null}
          {assignmentEditor(item)}
        </View>
      )) : <View style={styles.empty}><Text style={styles.emptyText}>Nenhuma tarefa cadastrada.</Text></View>}

      <Text style={styles.timelineLabel}>ATIVIDADES · PARTICIPAÇÃO</Text>
      {activityItems.length ? activityItems.map((item) => (
        <View key={item.id} style={styles.managedItem}>
          {organizationCard(item)}
          {permissions.canManage && item.status === "completed" ? (
            <Pressable onPress={() => confirmArchive(item.id)} style={styles.manageCancelButton}>
              <MaterialIcons name="delete-outline" size={16} color={Colors.danger} />
              <Text style={styles.manageCancelText}>Excluir item concluído</Text>
            </Pressable>
          ) : null}
          {permissions.canManage && item.status === "active" ? (
            <View style={styles.manageRow}>
              <Pressable onPress={() => startEdit(item)} style={styles.manageEditButton}>
                <MaterialIcons
                  name="edit"
                  size={15}
                  color={Colors.primary700}
                />
                <Text style={styles.manageEditText}>Editar</Text>
              </Pressable>
              {permissions.canAssign ? (
                <Pressable onPress={() => startAssignmentEdit(item)} style={styles.manageEditButton}>
                  <MaterialIcons name="group" size={15} color={Colors.primary700} />
                  <Text style={styles.manageEditText}>Responsáveis</Text>
                </Pressable>
              ) : null}
              <Pressable onPress={() => void cancelItem(item.id)} style={styles.manageCancelButton}>
                <MaterialIcons
                  name="event-busy"
                  size={15}
                  color={Colors.danger}
                />
                <Text style={styles.manageCancelText}>Cancelar</Text>
              </Pressable>
            </View>
          ) : null}
          {assignmentEditor(item)}
        </View>
      )) : <View style={styles.empty}><Text style={styles.emptyText}>Nenhuma atividade cadastrada.</Text></View>}
      {permissions.canManage && items.some((item) => item.status === "cancelled") ? (
        <View style={styles.managedItem}>
          <Text style={styles.sectionTitle}>Itens cancelados</Text>
          <Text style={styles.helper}>Você pode retirá-los da lista sem apagar a auditoria.</Text>
          {items.filter((item) => item.status === "cancelled").map((item) => (
            <View key={item.id} style={styles.headingRow}>
              <View style={styles.flex}>
                <Text style={styles.memberName}>{item.title}</Text>
                <Text style={styles.helper}>{item.kind === "task" ? "Tarefa" : "Compromisso ou atividade"}</Text>
              </View>
              <Pressable onPress={() => confirmArchive(item.id)} style={styles.manageCancelButton}>
                <MaterialIcons name="delete-outline" size={16} color={Colors.danger} />
                <Text style={styles.manageCancelText}>Excluir</Text>
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}

      {organization.organizationType === "company" && permissions.canViewSupportAnalytics ? (
        <View style={styles.supportSection}>
          <View style={styles.headingRow}>
            <View>
              <Text style={styles.sectionTitle}>Impacto dos apoios</Text>
              <Text style={styles.helper}>Visão de quantas ONGs a empresa apoiou e de que forma.</Text>
            </View>
            {permissions.canManageSupport ? (
              <Text style={styles.helper}>O cadastro de apoios depende de integração com a API.</Text>
            ) : null}
          </View>
          <View style={styles.summaryGrid}>
            <Summary label="ONGs ajudadas" value={supportAnalytics?.supportedOrganizations ?? 0} icon="favorite" tone="green" />
            <Summary label="Apoios ativos" value={supportAnalytics?.activeSupports ?? 0} icon="handshake" tone="blue" />
            <Summary label="Concluídos" value={supportAnalytics?.completedSupports ?? 0} icon="verified" tone="neutral" />
          </View>
          {supportAnalytics?.supportByType.map((entry) => (
            <View key={entry.type} style={styles.supportTypeRow}>
              <Text style={styles.supportTypeLabel}>
                {SUPPORT_LABELS[entry.type] ?? entry.type}
              </Text>
              <Text style={styles.supportCount}>
                {entry.count}
              </Text>
            </View>
          ))}
          {showSupportForm && permissions.canManageSupport ? (
            <View style={styles.formCard}>
              <Text style={styles.fieldLabel}>ONG apoiada</Text>
              <View style={styles.memberSelectWrap}>
                {ngos.slice(0, 80).map((ngo) => (
                  <Pressable
                    key={ngo.id}
                    onPress={() => setSupportNgo(ngo.id)}
                    style={[styles.memberSelect, supportNgo === ngo.id && styles.memberSelectActive]}
                  >
                    <MaterialIcons
                      name={supportNgo === ngo.id ? "check-circle" : "radio-button-unchecked"}
                      size={17}
                      color={supportNgo === ngo.id ? Colors.secondary600 : Colors.slate400}
                    />
                    <Text style={styles.memberSelectName}>{ngo.name}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={styles.fieldLabel}>Tipo de apoio</Text>
              <View style={styles.chipRow}>
                {(Object.keys(SUPPORT_LABELS) as Array<keyof typeof SUPPORT_LABELS>).map((value) => (
                  <Pressable
                    key={value}
                    onPress={() => setSupportType(value as typeof supportType)}
                    style={[styles.smallChip, supportType === value && styles.smallChipActive]}
                  >
                    <Text style={[styles.smallChipText, supportType === value && styles.smallChipTextActive]}>
                      {SUPPORT_LABELS[value]}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <TextInput
                onFocus={onInputFocus}
                value={supportNotes}
                onChangeText={setSupportNotes}
                placeholder="Descreva o apoio (opcional)"
                placeholderTextColor={Colors.slate400}
                style={[styles.input, styles.notes]}
                multiline
              />
              <Pressable
                disabled={busy}
                onPress={() => void registerSupport()}
                style={[styles.primaryButton, busy && styles.disabled]}
              >
                <Text style={styles.primaryButtonText}>Salvar apoio</Text>
              </Pressable>
            </View>
          ) : null}
          {supportAnalytics?.recentSupports.map((support) => (
            <View key={support.id} style={styles.supportCard}>
              <View style={styles.flex}>
                <Text style={styles.memberName}>
                  {support.organizationName}
                </Text>
                <Text style={styles.memberRole}>{SUPPORT_LABELS[support.supportType] ?? support.supportType} · {isoDateToBrazilian(support.startedAt) || support.startedAt}</Text>
              </View>
              <Text style={styles.supportStatus}>
                {support.status === "active" ? "Ativo" : support.status === "completed" ? "Concluído" : "Cancelado"}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Summary({ label, value, icon, tone }: { label: string; value: number; icon: string; tone: "blue" | "green" | "red" | "neutral" }) {
  const palette = tone === "green"
    ? { soft: Colors.secondary50, accent: Colors.secondary600 }
    : tone === "red"
      ? { soft: Colors.red50, accent: Colors.danger }
      : tone === "neutral"
        ? { soft: Colors.slate100, accent: Colors.slate600 }
        : { soft: Colors.primary50, accent: Colors.primary700 };
  return (
    <View style={styles.summaryCard}>
      <View style={[styles.summaryIcon, { backgroundColor: palette.soft }]}><MaterialIcons name={icon} size={19} color={palette.accent} /></View>
      <Text style={styles.summaryValue}>{value}</Text><Text style={styles.summaryLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  monitorPanel: { marginHorizontal: 8, marginBottom: 5, gap: 7 },
  monitorDetails: { paddingHorizontal: 10, paddingVertical: 7, gap: 8 },
  monitorRow: { flexDirection: "row", justifyContent: "space-between", flexWrap: "wrap", gap: 8 },
  container: {
    gap: 12,
  },
  flex: {
    flex: 1,
  },
  organizationCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    padding: 15,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.primary200,
    backgroundColor: Colors.white,
  },
  accessCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: 13,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.appSurfaceSubtle,
  },
  accessIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.primary50,
  },
  accessTitle: {
    fontFamily: Fonts.bodyBold,
    fontSize: 11,
    color: Colors.ink,
  },
  accessText: {
    marginTop: 2,
    fontFamily: Fonts.body,
    fontSize: 9.5,
    lineHeight: 15,
    color: Colors.slate600,
  },
  accessMeta: {
    marginTop: 5,
    fontFamily: Fonts.bodySemiBold,
    fontSize: 9,
    lineHeight: 14,
    color: Colors.primary700,
  },
  orgIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.primary50,
  },
  orgName: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 15,
    color: Colors.ink,
    fontWeight: "800",
  },
  orgRole: {
    marginTop: 2,
    fontFamily: Fonts.body,
    fontSize: 10,
    color: Colors.muted,
  },
  addButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.primary700,
  },
  summaryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  summaryCard: {
    width: "48%",
    minHeight: 92,
    padding: 12,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  summaryIcon: {
    width: 31,
    height: 31,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  summaryValue: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 20,
    color: Colors.ink,
    fontWeight: "900",
  },
  summaryLabel: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 9,
    color: Colors.muted,
  },
  formCard: {
    gap: 9,
    padding: 15,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  kindGuide: {
    gap: 6,
  },
  kindGuideItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 9,
    borderRadius: 11,
    backgroundColor: Colors.appSurfaceSubtle,
  },
  kindGuideTitle: {
    fontFamily: Fonts.bodyBold,
    fontSize: 9.5,
    color: Colors.ink,
  },
  kindGuideText: {
    marginTop: 1,
    fontFamily: Fonts.body,
    fontSize: 8.5,
    lineHeight: 12,
    color: Colors.muted,
  },
  confirmToggle: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    padding: 10,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  confirmToggleActive: {
    borderColor: Colors.primary200,
    backgroundColor: Colors.primary50,
  },
  confirmToggleTitle: {
    fontFamily: Fonts.bodyBold,
    fontSize: 9.5,
    color: Colors.ink,
  },
  confirmToggleText: {
    marginTop: 1,
    fontFamily: Fonts.body,
    fontSize: 8.5,
    lineHeight: 12,
    color: Colors.muted,
  },
  timelineLabel: {
    marginTop: 6,
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 8.5,
    letterSpacing: 0.8,
    color: Colors.slate500,
    fontWeight: "800",
  },
  editAssignmentNote: {
    padding: 9,
    borderRadius: 10,
    backgroundColor: Colors.appSurfaceSubtle,
    fontFamily: Fonts.body,
    fontSize: 8.5,
    lineHeight: 13,
    color: Colors.muted,
  },
  managedItem: {
    gap: 6,
  },
  manageRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 7,
    marginTop: -2,
  },
  manageEditButton: {
    minHeight: 32,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: Colors.primary200,
    backgroundColor: Colors.primary50,
  },
  manageEditText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 8.5,
    color: Colors.primary700,
  },
  manageCancelButton: {
    minHeight: 32,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: Colors.red200,
    backgroundColor: Colors.red50,
  },
  manageCancelText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 8.5,
    color: Colors.danger,
  },
  sectionTitle: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 15,
    color: Colors.ink,
    fontWeight: "800",
  },
  helper: {
    marginTop: 2,
    fontFamily: Fonts.body,
    fontSize: 10,
    lineHeight: 15,
    color: Colors.muted,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },
  chip: {
    minHeight: 35,
    justifyContent: "center",
    paddingHorizontal: 10,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: Colors.primary200,
    backgroundColor: Colors.white,
  },
  chipActive: {
    borderColor: Colors.primary700,
    backgroundColor: Colors.primary700,
  },
  chipText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 10,
    color: Colors.primary700,
  },
  chipTextActive: {
    color: Colors.white,
  },
  smallChip: {
    minHeight: 31,
    justifyContent: "center",
    paddingHorizontal: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  smallChipActive: {
    borderColor: Colors.primary200,
    backgroundColor: Colors.primary50,
  },
  smallChipText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 9,
    color: Colors.slate600,
  },
  smallChipTextActive: {
    color: Colors.primary700,
  },
  input: {
    minHeight: 44,
    paddingHorizontal: 10,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.appSurfaceSubtle,
    fontFamily: Fonts.body,
    fontSize: 11,
    color: Colors.ink,
  },
  row: {
    flexDirection: "row",
    gap: 8,
  },
  time: {
    width: 96,
  },
  notes: {
    minHeight: 72,
    paddingTop: 10,
    textAlignVertical: "top",
  },
  fieldLabel: {
    fontFamily: Fonts.bodyBold,
    fontSize: 10,
    color: Colors.slate700,
  },
  memberSelectWrap: {
    gap: 6,
  },
  memberSelect: {
    minHeight: 45,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 10,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  memberSelectActive: {
    borderColor: Colors.secondary200,
    backgroundColor: Colors.secondary50,
  },
  memberSelectName: {
    fontFamily: Fonts.bodyBold,
    fontSize: 10,
    color: Colors.ink,
  },
  memberSelectRole: {
    marginTop: 1,
    fontFamily: Fonts.body,
    fontSize: 9,
    color: Colors.muted,
  },
  primaryButton: {
    minHeight: 43,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 11,
    backgroundColor: Colors.primary700,
  },
  primaryButtonText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 11,
    color: Colors.white,
  },
  disabled: {
    opacity: 0.55,
  },
  headingRow: {
    marginTop: 5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  exportButton: {
    minHeight: 36,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.primary200,
    backgroundColor: Colors.primary50,
  },
  exportText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 9,
    color: Colors.primary700,
  },
  distributionCard: {
    gap: 7,
    padding: 13,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  distributionTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  avatar: {
    width: 35,
    height: 35,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.primary50,
  },
  avatarText: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 9,
    color: Colors.primary700,
    fontWeight: "800",
  },
  memberName: {
    fontFamily: Fonts.bodyBold,
    fontSize: 11,
    color: Colors.ink,
  },
  memberRole: {
    marginTop: 2,
    fontFamily: Fonts.body,
    fontSize: 9,
    color: Colors.muted,
  },
  percent: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 12,
    color: Colors.secondary600,
    fontWeight: "800",
  },
  progressTrack: {
    height: 7,
    overflow: "hidden",
    borderRadius: 999,
    backgroundColor: Colors.slate100,
  },
  progressFill: {
    height: 7,
    borderRadius: 999,
    backgroundColor: Colors.secondary500,
  },
  progressText: {
    fontFamily: Fonts.body,
    fontSize: 9,
    color: Colors.muted,
  },
  teamCard: {
    gap: 9,
    padding: 14,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  pendingTitle: {
    fontFamily: Fonts.bodyBold,
    fontSize: 10,
    color: Colors.primary700,
  },
  pendingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 9,
    borderRadius: 11,
    backgroundColor: Colors.primary50,
  },
  approveButton: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 9,
    backgroundColor: Colors.secondary600,
  },
  approveText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 9,
    color: Colors.white,
  },
  functionBlock: {
    gap: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  functionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  functionInput: {
    minWidth: 0,
    paddingVertical: 0,
    width: 112,
    minHeight: 36,
    paddingHorizontal: 8,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.appSurfaceSubtle,
    fontFamily: Fonts.body,
    fontSize: 9,
    color: Colors.ink,
  },
  saveFunction: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 9,
    backgroundColor: Colors.primary50,
  },
  suspendLink: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 3,
  },
  suspendLinkText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 8,
    color: Colors.danger,
  },
  suspendedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 9,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.appSurfaceSubtle,
  },
  reactivateButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: Colors.secondary200,
    backgroundColor: Colors.secondary50,
  },
  reactivateText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 8,
    color: Colors.secondary600,
  },
  completionSection: {
    gap: 9,
    padding: 14,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: Colors.primary200,
    backgroundColor: Colors.primary50,
  },
  requestCount: {
    minWidth: 29,
    height: 29,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
    borderRadius: 999,
    backgroundColor: Colors.primary700,
  },
  requestCountText: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 10,
    color: Colors.white,
    fontWeight: "800",
  },
  completionCard: {
    gap: 8,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  completionTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  completionIcon: {
    width: 35,
    height: 35,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.primary50,
  },
  completionTask: {
    marginTop: 2,
    fontFamily: Fonts.body,
    fontSize: 10,
    color: Colors.slate600,
  },
  completionMeta: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 9,
    color: Colors.muted,
  },
  reportPreview: {
    gap: 3,
    padding: 10,
    borderRadius: 11,
    backgroundColor: Colors.appSurfaceSubtle,
  },
  reportPreviewLabel: {
    fontFamily: Fonts.bodyBold,
    fontSize: 9,
    color: Colors.primary700,
  },
  reportPreviewText: {
    fontFamily: Fonts.body,
    fontSize: 10,
    lineHeight: 15,
    color: Colors.slate600,
  },
  reviewInput: {
    minHeight: 70,
    paddingTop: 9,
    textAlignVertical: "top",
  },
  reviewActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: 7,
  },
  adjustButton: {
    minHeight: 35,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.routineTaskBorder,
    backgroundColor: Colors.routineTaskSoft,
  },
  adjustText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 9,
    color: Colors.routineTaskAccent,
  },
  approveCompletionButton: {
    minHeight: 35,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: Colors.secondary600,
  },
  approveCompletionText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 9,
    color: Colors.white,
  },
  empty: {
    padding: 16,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  emptyText: {
    fontFamily: Fonts.body,
    fontSize: 10,
    lineHeight: 16,
    color: Colors.muted,
    textAlign: "center",
  },
  supportSection: {
    gap: 10,
    marginTop: 5,
  },
  supportTypeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 11,
    borderRadius: 12,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  supportTypeLabel: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10,
    color: Colors.slate700,
  },
  supportCount: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 11,
    color: Colors.primary700,
    fontWeight: "800",
  },
  supportCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: 13,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  supportStatus: {
    fontFamily: Fonts.bodyBold,
    fontSize: 9,
    color: Colors.secondary600,
  },
});
