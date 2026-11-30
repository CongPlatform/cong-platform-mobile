import CommunityPostCard from "@/components/community/CommunityPostCard";
import { Colors } from "@/constants/Colors";
import { Fonts } from "@/constants/Fonts";
import { getCommunityPostApi } from "@/services/communityApiService";
import type { CommunityPost } from "@/services/communityService";
import MaterialIcons from "@/components/ui/CongIcon";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// Publicação completa com comentários e ações do autor.
export default function CommunityPostScreen() {
  const params = useLocalSearchParams<{ postId?: string | string[] }>();
  const postId = Array.isArray(params.postId) ? params.postId[0] : params.postId;
  const [post, setPost] = useState<CommunityPost | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (refresh = false) => {
    if (!postId) { setError("Publicação não encontrada."); setLoading(false); return; }
    refresh ? setRefreshing(true) : setLoading(true);
    setError(null);
    try { setPost(await getCommunityPostApi(postId)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Não foi possível abrir a publicação."); }
    finally { setLoading(false); setRefreshing(false); }
  }, [postId]);

  useEffect(() => { void load(); }, [load]);

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.back}>
          <MaterialIcons
            name="arrow-back"
            size={21}
            color={Colors.ink}
          />
        </Pressable>
        <View style={styles.flex}>
          <Text style={styles.eyebrow}>COMUNIDADE</Text>
          <Text style={styles.title}>Publicação</Text>
        </View>
      </View>
      <ScrollView
        style={styles.page}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl
          refreshing={refreshing}
          onRefresh={() => void load(true)}
          tintColor={Colors.primary700}
        />}
      >
        {loading && !post ? <View style={styles.state}>
          <ActivityIndicator color={Colors.primary700} />
          <Text style={styles.stateText}>Carregando publicação...</Text>
        </View> : error && !post ? <View style={styles.state}>
          <MaterialIcons
            name="error-outline"
            size={30}
            color={Colors.danger}
          />
          <Text style={styles.stateText}>
            {error}
          </Text>
          <Pressable onPress={() => void load()} style={styles.retry}>
            <Text style={styles.retryText}>Tentar novamente</Text>
          </Pressable>
        </View> : post ? <CommunityPostCard
          post={post}
          onChanged={setPost}
          onDeleted={() => router.back()}
          onBlocked={() => router.back()}
        /> : null}
      </ScrollView>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.appCanvas,
  },
  page: {
    flex: 1,
  },
  content: {
    padding: 18,
    paddingBottom: 40,
  },
  header: {
    minHeight: 62,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.slate200,
    backgroundColor: Colors.white,
  },
  back: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.appSurfaceSubtle,
  },
  flex: {
    flex: 1,
  },
  eyebrow: {
    fontFamily: Fonts.bodyBold,
    fontSize: 8,
    letterSpacing: .8,
    color: Colors.primary700,
  },
  title: {
    marginTop: 2,
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 18,
    color: Colors.ink,
  },
  state: {
    minHeight: 240,
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    padding: 20,
  },
  stateText: {
    fontFamily: Fonts.body,
    fontSize: 11,
    lineHeight: 16,
    color: Colors.muted,
    textAlign: "center",
  },
  retry: {
    minHeight: 38,
    paddingHorizontal: 12,
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: Colors.primary700,
  },
  retryText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 10,
    color: Colors.white,
  },
});
