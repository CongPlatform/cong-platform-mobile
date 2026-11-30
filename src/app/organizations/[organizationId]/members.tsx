import type { ScrollViewInstance, TextInputInstance, ViewInstance } from "react-native";
import { useLiveRefresh } from "@/hooks/useLiveRefresh";
import { useKeyboardScroll } from "@/hooks/useKeyboardScroll";
import { ApiError } from "@/services/api";
import MaterialIcons from "@/components/ui/CongIcon";
import { Colors } from "@/constants/Colors";
import { Fonts } from "@/constants/Fonts";
import {
  listOrganizationMemberships,
  updateOrganizationMembership,
  type OrganizationMembership,
} from "@/services/organizationMembershipService";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const validId = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default function OrganizationMembers() {
  const { organizationId, name } = useLocalSearchParams<{ organizationId: string; name?: string }>();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const { onScroll, onInputFocus } = useKeyboardScroll(scrollRef);
  const [members, setMembers] = useState<OrganizationMembership[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const id = typeof organizationId === "string" ? organizationId : "";

  const load = useCallback(async (silent = false) => {
    if (!validId.test(id)) {
      setError("Organização inválida.");
      setLoading(false);
      return;
    }
    if (!silent) setLoading(true);
    try {
      const list = await listOrganizationMemberships(id);
      setMembers(list);
      setError("");
    } catch (cause) {
      if (cause instanceof ApiError && [401, 403].includes(cause.status)) {
        setMembers([]);
      }
      if (!silent || (cause instanceof ApiError && [401, 403].includes(cause.status))) {
        setError(cause instanceof Error ? cause.message : "Não foi possível carregar os membros.");
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [id]);

  useFocusEffect(useCallback(() => {
    void load();
  }, [load]));

  useLiveRefresh(() => load(true));

  const shown = useMemo(() => {
    const search = query.trim().toLocaleLowerCase("pt-BR");
    return search
      ? members.filter((member) =>
          `${member.displayName} ${member.username ?? ""}`.toLocaleLowerCase("pt-BR").includes(search))
      : members;
  }, [members, query]);

  async function applyAction(member: OrganizationMembership, action: "approve" | "suspend" | "reactivate") {
    if (busyId || !validId.test(id)) return;
    setBusyId(member.membershipId);
    try {
      await updateOrganizationMembership(id, member.membershipId, action);
      await load();
    } catch (cause) {
      Alert.alert("Não foi possível alterar o vínculo", cause instanceof Error ? cause.message : "Tente novamente.");
    } finally {
      setBusyId(null);
    }
  }

  function confirmAction(member: OrganizationMembership, action: "approve" | "suspend" | "reactivate") {
    if (action === "approve") {
      void applyAction(member, action);
      return;
    }
    Alert.alert(
      action === "suspend" ? "Suspender vínculo?" : "Reativar vínculo?",
      `Confirma a alteração para ${member.displayName}?`,
      [
        { text: "Cancelar", style: "cancel" },
        { text: "Confirmar", onPress: () => void applyAction(member, action) },
      ],
    );
  }

  function section(status: OrganizationMembership["status"], heading: string) {
    const list = shown.filter((member) => member.status === status);
    if (!list.length) return null;
    return (
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{heading} ({list.length})</Text>
        {list.map((member) => (
          <View key={member.membershipId} style={styles.member}>
            <View style={styles.memberInfo}>
              <Text style={styles.memberName} numberOfLines={2}>{member.displayName}</Text>
              <Text style={styles.memberSecondary} numberOfLines={1}>
                {member.username ? `@${member.username} · ` : ""}{member.roleName}
              </Text>
            </View>
            {member.roleCode !== "organization_admin" ? (
              <Pressable
                disabled={busyId !== null}
                onPress={() => confirmAction(member, status === "pending" ? "approve" : status === "active" ? "suspend" : "reactivate")}
                style={[styles.action, status !== "pending" && styles.secondaryAction]}
                accessibilityRole="button"
              >
                {busyId === member.membershipId ? (
                  <ActivityIndicator size="small" color={Colors.white} />
                ) : (
                  <Text style={[styles.actionText, status !== "pending" && styles.secondaryActionText]}>
                    {status === "pending" ? "Aprovar" : status === "active" ? "Suspender" : "Reativar"}
                  </Text>
                )}
              </Pressable>
            ) : null}
          </View>
        ))}
      </View>
    );
  }

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} accessibilityLabel="Voltar" style={styles.back}>
          <MaterialIcons name="arrow-back" size={23} color={Colors.ink} />
        </Pressable>
        <View style={styles.headerInfo}>
          <Text style={styles.title}>Gerenciar membros</Text>
          <Text style={styles.subtitle} numberOfLines={1}>{name || "ONG / empresa apoiadora"}</Text>
        </View>
      </View>
      <View style={styles.search}>
        <MaterialIcons name="search" size={20} color={Colors.muted} />
        <TextInput onFocus={onInputFocus}
          multiline={false}
          textAlignVertical="center"
          style={styles.searchInput}
          placeholder="Pesquisar membro"
          placeholderTextColor={Colors.muted}
          value={query}
          onChangeText={setQuery}
          autoCapitalize="none"
          maxFontSizeMultiplier={1.2}
        />
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <ScrollView
        ref={scrollRef}
        onScroll={onScroll}
        scrollEventThrottle={16}
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} />}
        keyboardShouldPersistTaps="handled"
      >
        {loading && !members.length ? <ActivityIndicator color={Colors.primary700} /> : (
          <>
            {section("pending", "Solicitações pendentes")}
            {section("active", "Membros ativos")}
            {section("suspended", "Vínculos suspensos")}
            {!shown.length && !error ? (
              <Text style={styles.empty}>{query ? "Nenhuma pessoa encontrada." : "Nenhum vínculo para exibir."}</Text>
            ) : null}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.appCanvas },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 14, gap: 10 },
  back: { width: 35, height: 40, alignItems: "center", justifyContent: "center" },
  headerInfo: { flex: 1, minWidth: 0 },
  title: { fontFamily: Fonts.bodyBold, fontSize: 20, color: Colors.ink },
  subtitle: { fontFamily: Fonts.body, fontSize: 12, color: Colors.muted },
  search: { flexDirection: "row", alignItems: "center", marginHorizontal: 16, paddingHorizontal: 14, gap: 10, backgroundColor: Colors.white, borderWidth: 1, borderColor: Colors.border, borderRadius: 14 },
  searchInput: { flex: 1, minWidth: 0, paddingVertical: 13, fontFamily: Fonts.body, fontSize: 14, color: Colors.ink },
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 40, gap: 20 },
  section: { gap: 7 },
  sectionTitle: { fontFamily: Fonts.bodyBold, fontSize: 14, color: Colors.ink, marginBottom: 4 },
  member: { flexDirection: "row", alignItems: "center", padding: 13, gap: 12, borderWidth: 1, borderColor: Colors.border, borderRadius: 13, backgroundColor: Colors.white },
  memberInfo: { flex: 1, minWidth: 0, gap: 4 },
  memberName: { fontFamily: Fonts.bodySemiBold, fontSize: 14, color: Colors.ink },
  memberSecondary: { fontFamily: Fonts.body, fontSize: 12, color: Colors.muted },
  action: { minWidth: 77, alignItems: "center", borderRadius: 9, paddingHorizontal: 11, paddingVertical: 10, backgroundColor: Colors.primary700 },
  secondaryAction: { backgroundColor: Colors.primary50, borderWidth: 1, borderColor: Colors.primary200 },
  actionText: { fontFamily: Fonts.bodySemiBold, fontSize: 12, color: Colors.white },
  secondaryActionText: { color: Colors.primary700 },
  error: { marginHorizontal: 16, marginTop: 10, fontFamily: Fonts.body, fontSize: 13, color: Colors.danger },
  empty: { textAlign: "center", marginTop: 36, fontFamily: Fonts.body, color: Colors.muted, fontSize: 14 },
});
