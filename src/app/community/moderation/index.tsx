import CommunityModerationPanel from "@/components/community/CommunityModerationPanel";
import CongHeroCard from "@/components/ui/CongHeroCard";
import { Colors } from "@/constants/Colors";
import { Fonts } from "@/constants/Fonts";
import { getMobileCommunityCapabilities } from "@/services/communityAdminService";
import MaterialIcons from "@/components/ui/CongIcon";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// Restringe o acesso ao painel de moderação pela permissão da API.
export default function CommunityModerationScreen() {
  const [loading, setLoading] = useState(true);
  const [canModerate, setCanModerate] = useState(false);
  const [canManageUsers, setCanManageUsers] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const checkAccess = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const capabilities = await getMobileCommunityCapabilities();
      setCanModerate(Boolean(capabilities.canModerate));
      setCanManageUsers(Boolean(capabilities.canManageUsers));
    } catch (cause) {
      setCanModerate(false);
      setCanManageUsers(false);
      setError(cause instanceof Error ? cause.message : "Não foi possível verificar sua permissão.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { void checkAccess(); }, [checkAccess]));

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <MaterialIcons name="arrow-back" size={22} color={Colors.ink} />
        </Pressable>
        <View style={styles.flex}>
          <Text style={styles.eyebrow}>ADMINISTRAÇÃO DA PLATAFORMA</Text>
          <Text style={styles.title}>Moderação</Text>
        </View>
        <View style={styles.shieldIcon}>
          <MaterialIcons name="shield" size={20} color={Colors.primary700} />
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary700} />
          <Text style={styles.centerText}>Verificando permissões...</Text>
        </View>
      ) : !canModerate ? (
        <View style={styles.center}>
          <MaterialIcons name="lock-outline" size={36} color={Colors.primary700} />
          <Text style={styles.centerTitle}>Acesso administrativo</Text>
          <Text style={styles.centerText}>
            Esta área é exibida somente para administrador da plataforma ou moderador da Comunidade.
          </Text>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Pressable style={styles.retryButton} onPress={() => void checkAccess()}>
            <Text style={styles.retryText}>Verificar novamente</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView style={styles.page} contentContainerStyle={styles.content}>
          <CongHeroCard
            eyebrow={canManageUsers ? "ADMINISTRAÇÃO DA PLATAFORMA" : "MODERAÇÃO DA COMUNIDADE"}
            title="Cuidar da comunidade também é"
            highlight="parte do impacto."
            description={canManageUsers ? "Revise denúncias, modere conteúdo e administre contas com ações registradas e permissões protegidas." : "Revise denúncias e modere conteúdos usando as mesmas regras de segurança da plataforma."}
            icon="shield"
            compact
          />
          <CommunityModerationPanel canManageUsers={canManageUsers} />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.appCanvas,
  },
  flex: {
    flex: 1,
  },
  header: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.white,
  },
  backButton: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
  },
  eyebrow: {
    fontFamily: Fonts.bodyBold,
    fontSize: 9,
    letterSpacing: 0.9,
    color: Colors.primary700,
  },
  title: {
    marginTop: 2,
    fontFamily: Fonts.brand,
    fontSize: 20,
    color: Colors.ink,
  },
  shieldIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.primary50,
  },
  page: {
    flex: 1,
  },
  content: {
    padding: 14,
    paddingBottom: 30,
    gap: 12,
  },
  intro: {
    fontFamily: Fonts.body,
    fontSize: 11,
    lineHeight: 17,
    color: Colors.muted,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    paddingHorizontal: 28,
  },
  centerTitle: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 15,
    color: Colors.ink,
    fontWeight: "800",
    textAlign: "center",
  },
  centerText: {
    fontFamily: Fonts.body,
    fontSize: 11,
    lineHeight: 17,
    color: Colors.muted,
    textAlign: "center",
  },
  error: {
    fontFamily: Fonts.body,
    fontSize: 10,
    lineHeight: 15,
    color: Colors.danger,
    textAlign: "center",
  },
  retryButton: {
    marginTop: 5,
    minHeight: 40,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: Colors.primary700,
  },
  retryText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 11,
    color: Colors.white,
  },
});
