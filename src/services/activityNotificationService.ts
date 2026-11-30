// Lembretes locais relacionados aos itens da rotina.
import type { RoutineItem } from "@/services/routineService";
import { Colors } from "@/constants/Colors";
import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

let handlerConfigured = false;
let channelConfigured = false;
let reminderVersion = 0;

const STORAGE_KEY = "cong.routine.local-reminders.v12";
const OLD_STORAGE_KEY = "cong.routine.local-reminders.v11";

type SavedReminder = { key: string; identifier: string };
type SavedReminders = { userId: string; reminders: SavedReminder[] };

async function getNotifications(): Promise<typeof import("expo-notifications") | null> {
  if (
    Platform.OS === "web" ||
    (Platform.OS === "android" && Constants.expoGoConfig != null)
  ) return null;

  try {
    return await import("expo-notifications");
  } catch {
    return null;
  }
}

// Prepara as permissões e o canal de notificações.
async function prepareNotifications(): Promise<typeof import("expo-notifications") | null> {
  const Notifications = await getNotifications();
  if (!Notifications) return null;

  if (!handlerConfigured) {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldPlaySound: false,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
    handlerConfigured = true;
  }

  if (Platform.OS === "android" && !channelConfigured) {
    await Notifications.setNotificationChannelAsync("cong-activities", {
      name: "Rotina da CONG",
      importance: Notifications.AndroidImportance.DEFAULT,
      vibrationPattern: [0, 250, 180, 250],
      lightColor: Colors.primary,
    });
    channelConfigured = true;
  }

  const current = await Notifications.getPermissionsAsync();
  let status = current.status;

  if (status !== "granted") {
    const requested = await Notifications.requestPermissionsAsync();
    status = requested.status;
  }

  return status === "granted" ? Notifications : null;
}

function reminderDate(item: RoutineItem): Date | null {
  const targetRaw = item.kind === "task" ? item.dueAt : item.startsAt;
  if (!targetRaw) return null;

  const target = new Date(targetRaw);
  if (Number.isNaN(target.getTime()) || target.getTime() <= Date.now()) {
    return null;
  }

  const offset =
    item.kind === "task"
      ? 24 * 60 * 60 * 1000
      : 2 * 60 * 60 * 1000;

  const preferred = new Date(target.getTime() - offset);
  if (preferred.getTime() > Date.now()) return preferred;

  const immediate = new Date(Date.now() + 5000);
  return immediate.getTime() < target.getTime() ? immediate : null;
}

function titleFor(item: RoutineItem) {
  if (item.kind === "task") return "Prazo chegando";
  if (item.kind === "agenda") return "Compromisso próximo";
  return "Atividade próxima";
}

function bodyFor(item: RoutineItem) {
  const targetRaw = item.kind === "task" ? item.dueAt : item.startsAt;
  const date = targetRaw ? new Date(targetRaw) : null;
  const when = date && !Number.isNaN(date.getTime())
    ? date.toLocaleString("pt-BR", item.kind === "task" && item.dueTimeSpecified === false
      ? { day: "2-digit", month: "2-digit", year: "numeric" }
      : { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
    : "";

  const context = item.organizationName || "Sua rotina";
  return `${item.title}${when ? ` · ${when}` : ""} · ${context}`;
}

async function readSavedReminders(): Promise<SavedReminders | null> {
  try {
    const raw = await SecureStore.getItemAsync(STORAGE_KEY);
    if (!raw) return null;
    const saved: unknown = JSON.parse(raw);
    if (!saved || typeof saved !== "object" || !("userId" in saved) ||
        !("reminders" in saved) || !Array.isArray(saved.reminders)) return null;

    const userId = saved.userId;
    if (typeof userId !== "string") return null;
    const reminders = saved.reminders.filter((entry: unknown): entry is SavedReminder =>
      !!entry && typeof entry === "object" &&
      "key" in entry && typeof entry.key === "string" &&
      "identifier" in entry && typeof entry.identifier === "string",
    );
    return { userId, reminders };
  } catch {
    return null;
  }
}

function reminderKey(item: RoutineItem): string {
  const target = item.kind === "task" ? item.dueAt : item.startsAt;
  return `${item.id}:${item.kind}:${target || ""}:${item.dueTimeSpecified === false ? "date" : "time"}`;
}

function canRemind(item: RoutineItem, userId: string): boolean {
  if (item.status !== "active") return false;
  const assignment = item.assignments.find((person) => person.userId === userId);

  if (item.source === "personal") {
    return item.createdByUserId === userId &&
      (!assignment || !["completed", "cancelled", "declined"].includes(assignment.status));
  }

  return !!assignment &&
    (assignment.relationType === "assignee" || assignment.relationType === "participant") &&
    !["completed", "cancelled", "declined"].includes(assignment.status);
}

// Lembra cada compromisso uma vez, sem reagendar após atualizar a tela.
export async function syncRoutineLocalReminders(
  items: RoutineItem[],
  viewerUserId?: string | null,
): Promise<void> {
  const version = ++reminderVersion;
  if (!viewerUserId) return;

  try {
    const Notifications = await prepareNotifications();
    if (!Notifications || version !== reminderVersion) return;

    // Cancela lembretes antigos na primeira sincronização.
    const oldRaw = await SecureStore.getItemAsync(OLD_STORAGE_KEY);
    if (oldRaw) {
      try {
        const oldIds: unknown = JSON.parse(oldRaw);
        if (Array.isArray(oldIds)) {
          await Promise.all(oldIds.filter((id): id is string => typeof id === "string")
            .map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => {})));
        }
      } catch {
        // Um cache antigo inválido não impede novos lembretes.
      }
      await SecureStore.deleteItemAsync(OLD_STORAGE_KEY);
    }
    if (version !== reminderVersion) return;

    const saved = await readSavedReminders();
    if (version !== reminderVersion) return;

    const eligible = items.filter((item) => canRemind(item, viewerUserId)).slice(0, 40);
    const eligibleKeys = new Set(eligible.map(reminderKey));
    const previous = saved?.reminders ?? [];
    const sameUser = saved?.userId === viewerUserId;

    const outdated = previous.filter((entry) => !sameUser || !eligibleKeys.has(entry.key));
    await Promise.all(outdated.map((entry) =>
      Notifications.cancelScheduledNotificationAsync(entry.identifier).catch(() => {}),
    ));
    if (version !== reminderVersion) return;

    // Mantém também os identificadores que já dispararam, evitando avisos repetidos.
    const current = sameUser
      ? previous.filter((entry) => eligibleKeys.has(entry.key))
      : [];
    const knownKeys = new Set(current.map((entry) => entry.key));
    const created: SavedReminder[] = [];

    for (const item of eligible) {
      if (version !== reminderVersion) break;
      const key = reminderKey(item);
      if (knownKeys.has(key)) continue;
      const date = reminderDate(item);
      if (!date) continue;

      const identifier = await Notifications.scheduleNotificationAsync({
        content: {
          title: titleFor(item),
          body: bodyFor(item),
          data: {
            url: `/(tabs)/activities?itemId=${encodeURIComponent(item.id)}`,
            routineItemId: item.id,
            routineKind: item.kind,
          },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date,
          ...(Platform.OS === "android" ? { channelId: "cong-activities" } : {}),
        },
      });

      if (version !== reminderVersion) {
        await Notifications.cancelScheduledNotificationAsync(identifier).catch(() => {});
        break;
      }
      if (identifier) {
        created.push({ key, identifier });
        knownKeys.add(key);
      }
    }

    if (version === reminderVersion) {
      await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify({
        userId: viewerUserId,
        reminders: [...current, ...created],
      } satisfies SavedReminders));
    } else {
      await Promise.all(created.map((entry) =>
        Notifications.cancelScheduledNotificationAsync(entry.identifier).catch(() => {}),
      ));
    }
  } catch {
    // A rotina continua funcionando mesmo se o SO negar notificações.
  }
}

// Cancela os lembretes da conta anterior ao encerrar a sessão.
export async function clearRoutineLocalReminders(): Promise<void> {
  reminderVersion += 1;
  try {
    const Notifications = await getNotifications();
    const saved = await readSavedReminders();
    if (Notifications && saved) {
      await Promise.all(saved.reminders.map((entry) =>
        Notifications.cancelScheduledNotificationAsync(entry.identifier).catch(() => {}),
      ));
    }
    const oldRaw = await SecureStore.getItemAsync(OLD_STORAGE_KEY);
    if (Notifications && oldRaw) {
      try {
        const oldIds: unknown = JSON.parse(oldRaw);
        if (Array.isArray(oldIds)) {
          await Promise.all(oldIds.filter((id): id is string => typeof id === "string")
            .map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => {})));
        }
      } catch {
        // Ignora identificadores inválidos de versões anteriores.
      }
    }
    await SecureStore.deleteItemAsync(STORAGE_KEY);
    await SecureStore.deleteItemAsync(OLD_STORAGE_KEY);
  } catch {
    // O encerramento da sessão não depende das notificações.
  }
}
