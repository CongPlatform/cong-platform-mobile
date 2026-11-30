import type { ScrollViewInstance, TextInputInstance, ViewInstance } from "react-native";
import OrganizationRoutinePanel from "@/components/routine/OrganizationRoutinePanel";
import CongHeroCard from "@/components/ui/CongHeroCard";
import PersonalRoutinePanel from "@/components/routine/PersonalRoutinePanel";
import { Colors } from "@/constants/Colors";
import { Fonts } from "@/constants/Fonts";
import { useAuthentication } from "@/hooks/useAuthentication";
import { useKeyboardScroll } from "@/hooks/useKeyboardScroll";
import { useLiveRefresh } from "@/hooks/useLiveRefresh";
import { ApiError } from "@/services/api";
import { syncRoutineLocalReminders } from "@/services/activityNotificationService";
import { getMyRepresentations, type MyRepresentation } from "@/services/representationService";
import {
  getMyRoutine,
  getOrganizationRoutineOverview,
  listAccessibleOrganizations,
  type AccessibleOrganization,
  type OrganizationRoutineOverview,
  type RoutineItem,
} from "@/services/routineService";
import MaterialIcons from "@/components/ui/CongIcon";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// Rotina pessoal e demandas das organizações vinculadas.
export default function Activities() {
  const { account } = useAuthentication();
  const { itemId } = useLocalSearchParams<{ itemId?: string }>();
  const [items, setItems] = useState<RoutineItem[]>([]);
  const [organizations, setOrganizations] = useState<AccessibleOrganization[]>([]);
  const [managedInstitutions, setManagedInstitutions] = useState<MyRepresentation[]>([]);
  const [selectedOrganizationId, setSelectedOrganizationId] = useState<string | null>(null);
  const [overview, setOverview] = useState<OrganizationRoutineOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestVersion = useRef(0);
  const organizationsRef = useRef<AccessibleOrganization[]>([]);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const scrollContainerRef = useRef<ViewInstance>(null);
  const editFormRef = useRef<ViewInstance>(null);
  const scrollOffset = useRef(0);
  const { onInputFocus, onScroll } = useKeyboardScroll(scrollRef, scrollOffset);

  const revealEditForm = useCallback(() => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        editFormRef.current?.measureInWindow((_x, formY) => {
          scrollContainerRef.current?.measureInWindow((_scrollX, scrollY) => {
            scrollRef.current?.scrollTo({
              y: Math.max(0, scrollOffset.current + formY - scrollY - 16),
              animated: true,
            });
          });
        });
      });
    });
  }, []);

  const selectedOrganization = useMemo(
    () => organizations.find((organization) => organization.id === selectedOrganizationId) ?? null,
    [organizations, selectedOrganizationId],
  );

  // Atualiza a rotina e as organizações disponíveis.
  const load = useCallback(async (silent: boolean | "background" = false) => {
    const version = ++requestVersion.current;
    if (!silent) setLoading(true);
    else if (silent === true) setRefreshing(true);
    if (silent !== "background") setError(null);
    if (!account?.id) {
      setItems([]);
      setOrganizations([]);
      organizationsRef.current = [];
      setOverview(null);
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const [routineResult, organizationsResult] = await Promise.allSettled([
        getMyRoutine(account.id),
        listAccessibleOrganizations(),
      ]);
      if (version !== requestVersion.current) return;

      const errors: string[] = [];
      const nextOrganizations = organizationsResult.status === "fulfilled"
        ? organizationsResult.value : organizationsRef.current;

      if (routineResult.status === "fulfilled") {
        setItems(routineResult.value);
        void syncRoutineLocalReminders(routineResult.value, account.id);
      } else {
        if (silent !== "background" ||
            (routineResult.reason instanceof ApiError &&
              [401, 403].includes(routineResult.reason.status))) {
          setItems([]);
        }
        errors.push(`Minha rotina: ${routineResult.reason instanceof Error
          ? routineResult.reason.message : "Falha ao consultar suas tarefas."}`);
      }

      if (organizationsResult.status === "fulfilled") {
        organizationsRef.current = nextOrganizations;
        setOrganizations(nextOrganizations);
      }
      if (organizationsResult.status === "rejected") {
        if (organizationsResult.reason instanceof ApiError &&
            [401, 403].includes(organizationsResult.reason.status)) {
          organizationsRef.current = [];
          setOrganizations([]);
          setOverview(null);
        }
        errors.push(`Organizações: ${organizationsResult.reason instanceof Error
          ? organizationsResult.reason.message : "Falha ao consultar seus vínculos."}`);
      }

      if (selectedOrganizationId && nextOrganizations.some(
        (organization) => organization.id === selectedOrganizationId
      )) {
        try {
          const nextOverview = await getOrganizationRoutineOverview(selectedOrganizationId);
          if (version !== requestVersion.current) return;
          setOverview(nextOverview);
        } catch (cause) {
          if (version !== requestVersion.current) return;
          if (silent !== "background" ||
              (cause instanceof ApiError && [401, 403].includes(cause.status))) {
            setOverview(null);
          }
          errors.push(`Cronograma da ONG: ${cause instanceof Error
            ? cause.message : "Falha ao carregar o cronograma."}`);
        }
      } else if (organizationsResult.status === "fulfilled") {
        setOverview(null);
      }

      if (errors.length || silent !== "background") {
        setError(errors.length ? errors.join("\n") : null);
      }
    } catch (cause) {
      if (version !== requestVersion.current) return;
      if (silent !== "background") {
        setError(cause instanceof Error ? cause.message : "Não foi possível carregar sua rotina.");
      }
    } finally {
      if (version === requestVersion.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [account?.id, selectedOrganizationId]);

  useFocusEffect(useCallback(() => {
    void load();
    return () => {
      requestVersion.current += 1;
    };
  }, [load]));

  useLiveRefresh(() => load("background"));

  // A gestão de membros não depende da permissão de leitura da rotina.
  useFocusEffect(useCallback(() => {
    let active = true;
    setManagedInstitutions([]);
    if (account?.id) {
      void getMyRepresentations()
        .then((representations) => {
          if (!active) return;
          setManagedInstitutions(representations.filter((item) =>
            item.status === "active" && item.roleCode === "organization_admin",
          ));
        })
        .catch(() => {
          if (active) setManagedInstitutions([]);
        });
    }
    return () => {
      active = false;
      setManagedInstitutions([]);
    };
  }, [account?.id]));

  // Troca a organização exibida na rotina.
  function selectOrganization(organizationId: string | null) {
    setSelectedOrganizationId(organizationId);
    setOverview(null);
    setError(null);
  }

  const taskCount = items.filter((item) => item.kind === "task").length;
  const agendaCount = items.filter((item) => item.kind === "agenda").length;
  const activityCount = items.filter((item) => item.kind === "activity").length;

  return (
    <SafeAreaView edges={["top"]} style={styles.safeArea}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <View ref={scrollContainerRef} style={styles.scrollContainer}>
      <ScrollView
        ref={scrollRef}
        style={styles.page}
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets={Platform.OS === "ios"}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={Colors.primary700} />}
      >
        <CongHeroCard
          eyebrow="ROTINA CONG"
          title="O que precisa acontecer"
          highlight="agora?"
          description="Tarefa é entrega com prazo. Agenda é compromisso com horário. Atividade é participação em uma ação da organização."
          icon="event-note"
        />

        <View style={styles.quickStats}>
          <View style={styles.quickCard}><Text style={styles.quickValue}>{taskCount}</Text><Text style={styles.quickLabel}>tarefas</Text></View>
          <View style={styles.quickCard}><Text style={styles.quickValue}>{agendaCount}</Text><Text style={styles.quickLabel}>agenda</Text></View>
          <View style={styles.quickCard}><Text style={styles.quickValue}>{activityCount}</Text><Text style={styles.quickLabel}>atividades</Text></View>
        </View>

        <View style={styles.roleNotice}>
          <View style={styles.roleNoticeIcon}><MaterialIcons name="account-tree" size={20} color={Colors.primary700} /></View>
          <View style={styles.flex}>
            <Text style={styles.roleNoticeTitle}>Três funções diferentes</Text>
            <Text style={styles.roleNoticeText}>Tarefas acompanham entregas e prazos; a Agenda organiza compromissos; Atividades representam participação, presença e vagas. Vínculos ativos também liberam o cronograma da organização conforme as permissões do cargo.</Text>
          </View>
        </View>

        <Text style={styles.sectionLabel}>VISUALIZAÇÃO</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.contextRow}>
          <Pressable onPress={() => void selectOrganization(null)} style={[styles.contextChip, !selectedOrganizationId && styles.contextChipActive]}>
            <MaterialIcons name="person-outline" size={17} color={!selectedOrganizationId ? Colors.white : Colors.primary700} />
            <Text style={[styles.contextText, !selectedOrganizationId && styles.contextTextActive]}>Minha rotina</Text>
          </Pressable>
          {organizations.map((organization) => {
            const active = selectedOrganizationId === organization.id;
            return (
              <Pressable
                key={organization.id}
                onPress={() => void selectOrganization(organization.id)}
                style={[styles.contextChip, active && styles.contextChipActive]}
              >
                <MaterialIcons
                  name={organization.organizationType === "company" ? "business-center" : "business"}
                  size={17}
                  color={active ? Colors.white : Colors.primary700}
                />
                <Text style={[styles.contextText, active && styles.contextTextActive]} numberOfLines={1}>{organization.name}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {managedInstitutions.length > 0 ? (
          <View style={styles.managementSection}>
            <Text style={styles.sectionLabel}>GESTÃO DA INSTITUIÇÃO</Text>
            {managedInstitutions.map((institution) => (
              <Pressable
                key={institution.id}
                style={styles.managementCard}
                onPress={() => router.push({
                  pathname: "/organizations/[organizationId]/members",
                  params: {
                    organizationId: institution.organizationId,
                    name: institution.organizationName,
                  },
                })}
                accessibilityRole="button"
              >
                <MaterialIcons
                  name={institution.organizationType === "company" ? "business-center" : "business"}
                  size={21}
                  color={Colors.primary700}
                />
                <View style={styles.flex}>
                  <Text style={styles.managementName} numberOfLines={1}>
                    {institution.organizationName}
                  </Text>
                  <Text style={styles.managementDescription}>Solicitações e membros</Text>
                </View>
                <MaterialIcons name="chevron-right" size={22} color={Colors.muted} />
              </Pressable>
            ))}
          </View>
        ) : null}

        {error ? (
          <View style={styles.errorBox}>
            <MaterialIcons name="error-outline" size={19} color={Colors.danger} />
            <View style={styles.flex}>
              <Text style={styles.errorTitle}>Não foi possível carregar tudo</Text>
              <Text style={styles.errorText}>
                {error}
              </Text>
            </View>
            <Pressable onPress={() => void load()}><MaterialIcons name="refresh" size={20} color={Colors.primary700} /></Pressable>
          </View>
        ) : null}

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator color={Colors.primary700} />
            <Text style={styles.loadingText}>Atualizando rotina...</Text>
          </View>
        ) : selectedOrganizationId && overview ? (
          <OrganizationRoutinePanel
            overview={overview}
            onChanged={() => load(true)}
            editFormRef={editFormRef}
            onEditFormOpen={revealEditForm}
            onInputFocus={onInputFocus}
          />
        ) : selectedOrganizationId && selectedOrganization ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>
              {selectedOrganization.name}
            </Text>
            <Text style={styles.emptyText}>Você não possui permissão de leitura da rotina desta organização.</Text>
          </View>
        ) : (
          <PersonalRoutinePanel
            items={items}
            viewerUserId={account?.id}
            focusItemId={typeof itemId === "string" ? itemId : null}
            onChanged={() => load(true)}
            editFormRef={editFormRef}
            onEditFormOpen={revealEditForm}
            onInputFocus={onInputFocus}
          />
        )}
      </ScrollView>
      </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.appCanvas,
  },
  scrollContainer: {
    flex: 1,
  },
  page: {
    flex: 1,
    backgroundColor: Colors.appCanvas,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 13,
    paddingBottom: 40,
    gap: 12,
  },
  flex: {
    flex: 1,
  },
  managementSection: {
    gap: 8,
  },
  managementCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 14,
    backgroundColor: Colors.white,
  },
  managementName: {
    fontFamily: Fonts.bodyBold,
    fontSize: 12,
    color: Colors.ink,
  },
  managementDescription: {
    fontFamily: Fonts.body,
    fontSize: 11,
    color: Colors.muted,
    marginTop: 3,
  },
  roleNotice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: 13,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  roleNoticeIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.primary50,
  },
  roleNoticeTitle: {
    fontFamily: Fonts.bodyBold,
    fontSize: 11,
    color: Colors.ink,
  },
  roleNoticeText: {
    marginTop: 2,
    fontFamily: Fonts.body,
    fontSize: 9.5,
    lineHeight: 15,
    color: Colors.slate600,
  },
  hero: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: 17,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  heroMark: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.primary50,
  },
  eyebrow: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 9,
    letterSpacing: 1,
    color: Colors.primary700,
    fontWeight: "800",
  },
  heading: {
    marginTop: 4,
    fontFamily: Fonts.brand,
    fontSize: 25,
    lineHeight: 31,
    color: Colors.ink,
  },
  subtitle: {
    marginTop: 5,
    fontFamily: Fonts.body,
    fontSize: 11,
    lineHeight: 17,
    color: Colors.muted,
  },
  quickStats: {
    flexDirection: "row",
    gap: 8,
  },
  quickCard: {
    flex: 1,
    minHeight: 70,
    justifyContent: "center",
    paddingHorizontal: 12,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  quickValue: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 19,
    color: Colors.ink,
    fontWeight: "900",
  },
  quickLabel: {
    marginTop: 2,
    fontFamily: Fonts.bodySemiBold,
    fontSize: 9,
    color: Colors.muted,
  },
  sectionLabel: {
    marginTop: 3,
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 9,
    letterSpacing: 0.9,
    color: Colors.slate500,
    fontWeight: "800",
  },
  contextRow: {
    gap: 7,
    paddingRight: 12,
  },
  contextChip: {
    maxWidth: 190,
    minHeight: 39,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.primary200,
    backgroundColor: Colors.white,
  },
  contextChipActive: {
    borderColor: Colors.primary700,
    backgroundColor: Colors.primary700,
  },
  contextText: {
    flexShrink: 1,
    fontFamily: Fonts.bodyBold,
    fontSize: 10,
    color: Colors.primary700,
  },
  contextTextActive: {
    color: Colors.white,
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.red200,
    backgroundColor: Colors.red50,
  },
  errorTitle: {
    fontFamily: Fonts.bodyBold,
    fontSize: 10,
    color: Colors.danger,
  },
  errorText: {
    marginTop: 2,
    fontFamily: Fonts.body,
    fontSize: 9,
    lineHeight: 14,
    color: Colors.slate600,
  },
  loadingBox: {
    alignItems: "center",
    gap: 8,
    paddingVertical: 40,
  },
  loadingText: {
    fontFamily: Fonts.body,
    fontSize: 10,
    color: Colors.muted,
  },
  emptyBox: {
    alignItems: "center",
    gap: 5,
    padding: 24,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  emptyTitle: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 14,
    color: Colors.ink,
    fontWeight: "800",
  },
  emptyText: {
    fontFamily: Fonts.body,
    fontSize: 10,
    lineHeight: 15,
    color: Colors.muted,
    textAlign: "center",
  },
});
