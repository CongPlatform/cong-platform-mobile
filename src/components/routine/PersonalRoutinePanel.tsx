import type { ScrollViewInstance, TextInputInstance, ViewInstance } from "react-native";
import RoutineItemCard from "@/components/routine/RoutineItemCard";
import { Colors } from "@/constants/Colors";
import { Fonts } from "@/constants/Fonts";
import {
  createPersonalRoutineItem,
  updatePersonalRoutineItem,
  removePersonalRoutineItem,
  cleanPersonalRoutineItems,
  getAvailableRoutineActivities,
  joinRoutineActivity,
  requestRoutineTaskCompletion,
  updateMyRoutineAssignment,
  type RoutineAssignmentStatus,
  type RoutineItem,
  type RoutineKind,
} from "@/services/routineService";
import MaterialIcons from "@/components/ui/CongIcon";
import { brazilianDateToTaskDueIso, brazilianDateTimeToIso, isoToBrazilianDateTime, maskBrazilianDate, todayBrazilian } from "@/utils/brazilianDate";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

function TypeGuide({
  icon,
  title,
  text,
  accent,
  soft,
}: {
  icon: string;
  title: string;
  text: string;
  accent: string;
  soft: string;
}) {
  return (
    <View style={styles.guideCard}>
      <View style={[styles.guideIcon, { backgroundColor: soft }]}>
        <MaterialIcons name={icon} size={18} color={accent} />
      </View>
      <View style={styles.flex}>
        <Text style={styles.guideTitle}>{title}</Text>
        <Text style={styles.guideText}>{text}</Text>
      </View>
    </View>
  );
}

// Compromissos e demandas individuais da rotina.
export default function PersonalRoutinePanel({
  items,
  viewerUserId,
  focusItemId,
  onChanged,
  editFormRef,
  onEditFormOpen,
  onInputFocus,
}: {
  items: RoutineItem[];
  viewerUserId?: string | null;
  focusItemId?: string | null;
  onChanged: () => Promise<void> | void;
  editFormRef?: RefObject<ViewInstance | null>;
  onEditFormOpen?: () => void;
  onInputFocus?: () => void;
}) {
  const [showForm, setShowForm] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [kind, setKind] = useState<Extract<RoutineKind, "task" | "agenda">>(
    "task",
  );
  const [title, setTitle] = useState("");
  const titleInputRef = useRef<TextInputInstance>(null);
  const dateInputRef = useRef<TextInputInstance>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [date, setDate] = useState(todayBrazilian());
  const [time, setTime] = useState("");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [available, setAvailable] = useState<RoutineItem[]>([]);
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [cleaning, setCleaning] = useState(false);

  const prioritizeFocus = (values: RoutineItem[]) =>
    [...values].sort((a, b) => {
      if (a.id === focusItemId) return -1;
      if (b.id === focusItemId) return 1;
      const aDate = new Date(a.dueAt ?? a.startsAt ?? a.createdAt).getTime();
      const bDate = new Date(b.dueAt ?? b.startsAt ?? b.createdAt).getTime();
      return aDate - bDate;
    });

  const tasks = useMemo(
    () => prioritizeFocus(items.filter((item) => item.kind === "task")),
    [focusItemId, items],
  );
  const agenda = useMemo(
    () => prioritizeFocus(items.filter((item) => item.kind === "agenda")),
    [focusItemId, items],
  );
  const activities = useMemo(
    () => prioritizeFocus(items.filter((item) => item.kind === "activity")),
    [focusItemId, items],
  );

  // Carrega atividades disponíveis para participação.
  async function loadAvailable() {
    try {
      setAvailable(await getAvailableRoutineActivities(viewerUserId));
    } catch {
      setAvailable([]);
    }
  }

  useEffect(() => {
    setAvailable([]);
    void loadAvailable();
  }, [viewerUserId]);

  function resetForm() {
    setEditingItemId(null);
    setKind("task");
    setTitle("");
    setDate(todayBrazilian());
    setTime("");
    setLocation("");
    setNotes("");
    setFormError(null);
    setShowForm(false);
  }

  function startEdit(item: RoutineItem) {
    const parts = isoToBrazilianDateTime(item.kind === "task" ? item.dueAt : item.startsAt);
    setEditingItemId(item.id);
    setKind(item.kind === "task" ? "task" : "agenda");
    setTitle(item.title);
    setDate(parts.date);
    setTime(
      item.kind === "task" && item.dueTimeSpecified === false
        ? ""
        : parts.time,
    );
    setLocation(item.location || "");
    setNotes(item.notes || "");
    setFormError(null);
    setShowForm(true);
    requestAnimationFrame(() => onEditFormOpen?.());
  }

  function confirmRemove(item: RoutineItem) {
    Alert.alert(
      item.kind === "task" ? "Excluir tarefa?" : "Excluir compromisso?",
      "O item sairá da sua rotina. O registro da alteração será mantido para auditoria.",
      [
        { text: "Voltar", style: "cancel" },
        {
          text: "Excluir",
          style: "destructive",
          onPress: () => {
            void (async () => {
              try {
                await removePersonalRoutineItem(item.id);
                if (editingItemId === item.id) resetForm();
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
      `Todas as suas tarefas pessoais ${label} sairão da rotina. O histórico será preservado.`,
      [
        { text: "Voltar", style: "cancel" },
        {
          text: "Limpar",
          style: "destructive",
          onPress: () => {
            void (async () => {
              setCleaning(true);
              try {
                const result = await cleanPersonalRoutineItems(status);
                await onChanged();
                Alert.alert("Limpeza concluída", `${result.archived} tarefa(s) removida(s) da lista.`);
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

  // Salva um compromisso pessoal.
  async function create() {
    if (!title.trim()) {
      setFormError("Digite um título para continuar.");
      titleInputRef.current?.focus();
      return;
    }

    if (kind === "agenda" && !time.trim()) {
      setFormError("Informe o horário do compromisso.");
      return;
    }

    const when = kind === "task" && !time.trim()
      ? brazilianDateToTaskDueIso(date)
      : brazilianDateTimeToIso(date, time);
    if (!when) {
      setFormError("Use uma data válida no formato DD/MM/AAAA e, se informar horário, HH:MM.");
      dateInputRef.current?.focus();
      return;
    }
    setFormError(null);

    setBusy(true);
    try {
      const data = {
        kind,
        title: title.trim(),
        notes: notes.trim(),
        location: kind === "agenda" ? location.trim() : "",
        dueAt: kind === "task" ? when : null,
        dueTimeSpecified: kind === "task" ? Boolean(time.trim()) : undefined,
        startsAt: kind === "agenda" ? when : null,
        priority: "normal" as const,
      };
      if (editingItemId) {
        await updatePersonalRoutineItem(editingItemId, data);
      } else {
        await createPersonalRoutineItem(data);
      }
      resetForm();
      await onChanged();
    } catch (error) {
      Alert.alert(
        "Não foi possível adicionar",
        error instanceof Error ? error.message : "Tente novamente.",
      );
    } finally {
      setBusy(false);
    }
  }

  // Atualiza o andamento da tarefa.
  async function update(item: RoutineItem, status: RoutineAssignmentStatus) {
    try {
      await updateMyRoutineAssignment(item.id, status);
      await onChanged();
      await loadAvailable();
    } catch (error) {
      Alert.alert(
        "Não foi possível atualizar",
        error instanceof Error ? error.message : "Tente novamente.",
      );
    }
  }

  // Solicita a validação de uma tarefa concluída.
  async function requestCompletion(item: RoutineItem, report: string) {
    try {
      await requestRoutineTaskCompletion(item.id, report);
      await onChanged();
      Alert.alert(
        "Pedido enviado",
        "A organização recebeu seu relato e poderá aprovar a conclusão ou solicitar ajustes.",
      );
    } catch (error) {
      Alert.alert(
        "Não foi possível pedir a conclusão",
        error instanceof Error ? error.message : "Tente novamente.",
      );
      throw error;
    }
  }

  // Entra em uma atividade disponível.
  async function join(item: RoutineItem) {
    setJoiningId(item.id);
    try {
      await joinRoutineActivity(item.id);
      await Promise.all([onChanged(), loadAvailable()]);
      Alert.alert(
        "Participação confirmada",
        "A atividade foi adicionada às suas atividades.",
      );
    } catch (error) {
      Alert.alert(
        "Não foi possível participar",
        error instanceof Error ? error.message : "Tente novamente.",
      );
    } finally {
      setJoiningId(null);
    }
  }

  function renderItem(item: RoutineItem) {
    const organizationTask = item.source === "organization" && item.kind === "task";
    const participation =
      item.source === "organization"
      && (item.kind === "agenda" || item.kind === "activity");

    const canEditPersonal = item.source === "personal";

    return (
      <View key={item.id}>
      <RoutineItemCard
        item={item}
        viewerUserId={viewerUserId}
        highlighted={item.id === focusItemId}
        onStatus={
          item.kind === "task" || participation
            ? (status) => update(item, status)
            : undefined
        }
        onRequestCompletion={
          organizationTask
            ? (report) => requestCompletion(item, report)
            : undefined
        }
      />
      {canEditPersonal ? (
        <View style={styles.itemActions}>
          {item.status === "active" ? (
            <Pressable onPress={() => startEdit(item)} style={styles.itemAction}>
              <MaterialIcons name="edit" size={17} color={Colors.primary700} />
              <Text style={styles.itemActionText}>Editar</Text>
            </Pressable>
          ) : null}
          <Pressable onPress={() => confirmRemove(item)} style={styles.itemAction}>
            <MaterialIcons name="delete-outline" size={17} color={Colors.danger} />
            <Text style={[styles.itemActionText, { color: Colors.danger }]}>Excluir</Text>
          </Pressable>
        </View>
      ) : null}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.heroCard}>
        <View style={styles.heroIcon}>
          <MaterialIcons name="today" size={22} color={Colors.primary700} />
        </View>
        <View style={styles.flex}>
          <Text style={styles.heroTitle}>Minha rotina</Text>
          <Text style={styles.heroText}>
            Cada tipo tem uma função diferente: tarefa é entrega, agenda é
            compromisso e atividade é participação em uma ação da organização.
          </Text>
        </View>
        <Pressable
          onPress={() => {
            if (showForm) resetForm();
            else { setEditingItemId(null); setShowForm(true); }
          }}
          style={styles.addButton}
        >
          <MaterialIcons
            name={showForm ? "close" : "add"}
            size={20}
            color={Colors.white}
          />
        </Pressable>
      </View>

      <View style={styles.guideWrap}>
        <TypeGuide
          icon="checklist"
          title="Tarefa"
          text="Algo para entregar, com prazo e andamento."
          accent={Colors.routineTaskAccent}
          soft={Colors.routineTaskSoft}
        />
        <TypeGuide
          icon="event"
          title="Agenda"
          text="Compromisso com data, horário e local."
          accent={Colors.routineAgendaAccent}
          soft={Colors.routineAgendaSoft}
        />
        <TypeGuide
          icon="assignment-ind"
          title="Atividade"
          text="Ação da organização da qual você participa."
          accent={Colors.routineActivityAccent}
          soft={Colors.routineActivitySoft}
        />
      </View>

      {showForm ? (
        <View
          ref={editFormRef}
          onLayout={() => {
            if (editingItemId) onEditFormOpen?.();
          }}
          style={styles.formCard}
        >
          <Text style={styles.sectionTitle}>{editingItemId ? "Editar item pessoal" : "Novo item pessoal"}</Text>
          <Text style={styles.formHelper}>
            Atividades são criadas pela organização. Na rotina pessoal você
            organiza tarefas e compromissos de agenda.
          </Text>

          <View style={styles.chips}>
            {([
              ["task", "Tarefa", "checklist"],
              ["agenda", "Agenda", "event"],
            ] as const).map(([value, label, icon]) => (
              <Pressable
                key={value}
                onPress={() => { if (!editingItemId) setKind(value); }}
                style={[styles.chip, kind === value && styles.chipActive, editingItemId && styles.disabled]}
              >
                <MaterialIcons
                  name={icon}
                  size={16}
                  color={kind === value ? Colors.white : Colors.primary700}
                />
                <Text
                  style={[
                    styles.chipText,
                    kind === value && styles.chipTextActive,
                  ]}
                >
                  {label}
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
                ? "O que precisa ser entregue?"
                : "Qual é o compromisso?"
            }
            placeholderTextColor={Colors.slate400}
            style={styles.input}
          />

          {formError ? <Text style={[styles.formHelper, { color: Colors.danger }]}>{formError}</Text> : null}
          <Text style={styles.fieldLabel}>
            {kind === "task" ? "Prazo" : "Data e horário"}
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
            <Text style={styles.fieldLabel}>
              Horário opcional — deixe vazio para salvar só a data.
            </Text>
          ) : null}

          {kind === "agenda" ? (
            <TextInput
              onFocus={onInputFocus}
              multiline={false}
              textAlignVertical="center"
              value={location}
              onChangeText={setLocation}
              placeholder="Local ou online (opcional)"
              placeholderTextColor={Colors.slate400}
              style={styles.input}
            />
          ) : null}

          <TextInput
            onFocus={onInputFocus}
            value={notes}
            onChangeText={setNotes}
            placeholder={
              kind === "task"
                ? "Observação sobre a entrega (opcional)"
                : "Observação do compromisso (opcional)"
            }
            placeholderTextColor={Colors.slate400}
            multiline
            style={[styles.input, styles.notes]}
          />

          <Pressable
            disabled={busy}
            onPress={() => void create()}
            style={[styles.primaryButton, busy && styles.disabled]}
          >
            <MaterialIcons
              name={kind === "task" ? "add-task" : "event"}
              size={18}
              color={Colors.white}
            />
            <Text style={styles.primaryButtonText}>
              {busy
                ? "Salvando..."
                : editingItemId
                  ? "Salvar alterações"
                : kind === "task"
                  ? "Criar tarefa"
                  : "Adicionar à agenda"}
            </Text>
          </Pressable>
        </View>
      ) : null}

      <View style={styles.headingRow}>
        <View style={styles.flex}>
          <Text style={styles.sectionTitle}>Tarefas</Text>
          <Text style={styles.sectionHelper}>
            Entregas pessoais e tarefas que uma organização atribuiu a você.
          </Text>
        </View>
        <Text style={styles.count}>{tasks.length}</Text>
      </View>
      <View style={styles.itemActions}>
        <Pressable
          disabled={cleaning}
          onPress={() => confirmCleanup("completed")}
          style={[styles.itemAction, cleaning && styles.disabled]}
        >
          <MaterialIcons name="delete-sweep" size={17} color={Colors.danger} />
          <Text style={[styles.itemActionText, { color: Colors.danger }]}>Limpar concluídas</Text>
        </Pressable>
        <Pressable
          disabled={cleaning}
          onPress={() => confirmCleanup("cancelled")}
          style={[styles.itemAction, cleaning && styles.disabled]}
        >
          <MaterialIcons name="delete-outline" size={17} color={Colors.danger} />
          <Text style={[styles.itemActionText, { color: Colors.danger }]}>Limpar canceladas</Text>
        </Pressable>
      </View>
      {tasks.length ? (
        tasks.map(renderItem)
      ) : (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>Nenhuma tarefa pendente.</Text>
        </View>
      )}

      <View style={styles.headingRow}>
        <View style={styles.flex}>
          <Text style={styles.sectionTitle}>Agenda</Text>
          <Text style={styles.sectionHelper}>
            Compromissos organizados por data, horário e local.
          </Text>
        </View>
        <Text style={styles.count}>{agenda.length}</Text>
      </View>
      {agenda.length ? (
        agenda.map(renderItem)
      ) : (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>Nenhum compromisso na agenda.</Text>
        </View>
      )}

      <View style={styles.headingRow}>
        <View style={styles.flex}>
          <Text style={styles.sectionTitle}>Minhas atividades</Text>
          <Text style={styles.sectionHelper}>
            Ações da organização em que você já está escalado ou confirmou presença.
          </Text>
        </View>
        <Text style={styles.count}>{activities.length}</Text>
      </View>
      {activities.length ? (
        activities.map(renderItem)
      ) : (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>Nenhuma atividade vinculada a você.</Text>
        </View>
      )}

      <View style={styles.headingRow}>
        <View style={styles.flex}>
          <Text style={styles.sectionTitle}>Atividades disponíveis</Text>
          <Text style={styles.sectionHelper}>
            Vagas abertas nas organizações com as quais você possui vínculo.
          </Text>
        </View>
        <Text style={styles.count}>{available.length}</Text>
      </View>

      {available.length ? (
        available.map((item) => (
          <View key={item.id} style={styles.availableCard}>
            <View style={styles.availableTop}>
              <View style={styles.availableIcon}>
                <MaterialIcons
                  name="event-available"
                  size={20}
                  color={Colors.routineActivityAccent}
                />
              </View>
              <View style={styles.flex}>
                <Text style={styles.availableTitle}>{item.title}</Text>
                <Text style={styles.availableMeta}>
                  {item.organizationName || "Organização"}
                  {item.availableSpots !== null
                    ? ` · ${item.availableSpots} vaga(s)`
                    : " · vagas abertas"}
                </Text>
              </View>
            </View>
            {item.location ? (
              <Text style={styles.availableDetail}>Local: {item.location}</Text>
            ) : null}
            <Pressable
              disabled={joiningId === item.id}
              onPress={() => void join(item)}
              style={[
                styles.joinButton,
                joiningId === item.id && styles.disabled,
              ]}
            >
              <MaterialIcons
                name="how-to-reg"
                size={17}
                color={Colors.white}
              />
              <Text style={styles.joinText}>
                {joiningId === item.id ? "Confirmando..." : "Participar"}
              </Text>
            </Pressable>
          </View>
        ))
      ) : (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>
            Nenhuma atividade com vaga disponível agora.
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  itemActions: {
    flexDirection: "row", alignItems: "center", justifyContent: "flex-end",
    gap: 16, paddingHorizontal: 12, paddingVertical: 7,
  },
  itemAction: { flexDirection: "row", alignItems: "center", gap: 5, padding: 6 },
  itemActionText: { fontFamily: Fonts.medium, fontSize: 13, color: Colors.primary700 },
  container: {
    gap: 11,
  },
  flex: {
    flex: 1,
  },
  heroCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    padding: 15,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.primary200,
    backgroundColor: Colors.primary50,
  },
  heroIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.white,
  },
  heroTitle: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 14,
    color: Colors.ink,
    fontWeight: "800",
  },
  heroText: {
    marginTop: 3,
    fontFamily: Fonts.body,
    fontSize: 10,
    lineHeight: 15,
    color: Colors.slate600,
  },
  addButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.primary700,
  },
  guideWrap: {
    gap: 7,
  },
  guideCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    padding: 11,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  guideIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  guideTitle: {
    fontFamily: Fonts.bodyBold,
    fontSize: 10.5,
    color: Colors.ink,
  },
  guideText: {
    marginTop: 1,
    fontFamily: Fonts.body,
    fontSize: 9,
    lineHeight: 13,
    color: Colors.muted,
  },
  formCard: {
    gap: 9,
    padding: 15,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  formHelper: {
    fontFamily: Fonts.body,
    fontSize: 9.5,
    lineHeight: 14,
    color: Colors.muted,
  },
  sectionTitle: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 15,
    color: Colors.ink,
    fontWeight: "800",
  },
  sectionHelper: {
    marginTop: 2,
    fontFamily: Fonts.body,
    fontSize: 9.5,
    lineHeight: 14,
    color: Colors.muted,
  },
  headingRow: {
    marginTop: 5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  count: {
    minWidth: 28,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    textAlign: "center",
    fontFamily: Fonts.bodyBold,
    fontSize: 10,
    color: Colors.primary700,
    backgroundColor: Colors.primary50,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },
  chip: {
    minHeight: 36,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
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
  fieldLabel: {
    fontFamily: Fonts.bodyBold,
    fontSize: 10,
    color: Colors.slate700,
  },
  input: {
    minHeight: 45,
    paddingHorizontal: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.appSurfaceSubtle,
    fontFamily: Fonts.body,
    fontSize: 12,
    color: Colors.ink,
  },
  row: {
    flexDirection: "row",
    gap: 8,
  },
  time: {
    width: 100,
  },
  notes: {
    minHeight: 78,
    paddingTop: 11,
    textAlignVertical: "top",
  },
  primaryButton: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 12,
    backgroundColor: Colors.primary700,
  },
  primaryButtonText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 11,
    color: Colors.white,
  },
  availableCard: {
    gap: 8,
    padding: 13,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: Colors.routineActivityBorder,
    backgroundColor: Colors.white,
  },
  availableTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  availableIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.routineActivitySoft,
  },
  availableTitle: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 12,
    color: Colors.ink,
    fontWeight: "800",
  },
  availableMeta: {
    marginTop: 2,
    fontFamily: Fonts.body,
    fontSize: 9.5,
    color: Colors.muted,
  },
  availableDetail: {
    fontFamily: Fonts.body,
    fontSize: 9.5,
    color: Colors.slate600,
  },
  joinButton: {
    alignSelf: "flex-start",
    minHeight: 36,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 11,
    borderRadius: 10,
    backgroundColor: Colors.routineActivityAccent,
  },
  joinText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 10,
    color: Colors.white,
  },
  disabled: {
    opacity: 0.55,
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
    fontSize: 11,
    lineHeight: 17,
    color: Colors.muted,
    textAlign: "center",
  },
});
