import CommunityReportModal from "@/components/community/CommunityReportModal";
import { Colors } from "@/constants/Colors";
import { blockCommunityUser, setCommunityFollowApi, unblockCommunityUser } from "@/services/communityApiService";
import { Fonts } from "@/constants/Fonts";
import {
  getCommunityOrganizationProfile,
  getCommunityUserProfile,
  type CommunityOrganizationProfile,
  type CommunityProfile,
  type CommunityProfilePost,
  type CommunityUserProfile,
} from "@/services/communityService";
import MaterialIcons from "@/components/ui/CongIcon";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const ROLE_LABELS: Record<string, string> = {
  developer: "Desenvolvedor",
  designer: "Designer",
  translator: "Tradutor",
  volunteer: "Voluntário",
  supporter: "Apoiador",
  organization: "ONG",
  ngo: "ONG",
  company: "Empresa",
};

function roleLabel(value: string) {
  return ROLE_LABELS[value.toLowerCase()] || value;
}

function initials(value: string) {
  const words = value.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "CO";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}

function formatPublishedAt(value?: string | null) {
  if (!value) return "agora";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "agora";
  return date.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function ProfileAvatar({ profile }: { profile: CommunityProfile }) {
  const uri = profile.entityType === "user" ? profile.avatarUrl : null;
  return (
    <View style={styles.avatar}>
      {uri ? (
        <Image source={{ uri }} style={styles.avatarImage} contentFit="cover" />
      ) : (
        <Text style={styles.avatarText}>{initials(profile.displayName)}</Text>
      )}
    </View>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.statItem}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function PostPreview({ post }: { post: CommunityProfilePost }) {
  const likes = post.engagement?.likeCount ?? 0;
  const comments = post.engagement?.commentCount ?? 0;
  return (
    <Pressable onPress={() => router.push(`/community/post/${post.id}` as never)} style={styles.postCard}>
      <Text style={styles.postDate}>{formatPublishedAt(post.publishedAt)}</Text>
      <Text style={styles.postTitle}>{post.title || "Publicação da comunidade"}</Text>
      {post.summary || post.content ? (
        <Text style={styles.postText} numberOfLines={4}>
          {post.summary || post.content}
        </Text>
      ) : null}
      <View style={styles.postMeta}>
        <View style={styles.metaItem}>
          <MaterialIcons name="favorite-border" size={16} color={Colors.slate600} />
          <Text style={styles.metaText}>{likes}</Text>
        </View>
        <View style={styles.metaItem}>
          <MaterialIcons name="chat-bubble-outline" size={16} color={Colors.slate600} />
          <Text style={styles.metaText}>{comments}</Text>
        </View>
      </View>
    </Pressable>
  );
}

// Perfil público de uma pessoa ou organização.
export default function CommunityProfileScreen() {
  const params = useLocalSearchParams<{ entityType?: string; entityId?: string }>();
  const entityType = params.entityType === "organization" ? "organization" : "user";
  const entityId = typeof params.entityId === "string" ? params.entityId : "";

  const [profile, setProfile] = useState<CommunityProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);
  const [safetyBusy, setSafetyBusy] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (refresh = false) => {
    if (!entityId) {
      setError("Perfil não encontrado.");
      setLoading(false);
      return;
    }

    refresh ? setRefreshing(true) : setLoading(true);
    setError(null);
    try {
      const result = entityType === "organization"
        ? await getCommunityOrganizationProfile(entityId)
        : await getCommunityUserProfile(entityId);
      setProfile(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível abrir o perfil.");
      setProfile(null);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [entityId, entityType]);

  useEffect(() => {
    void load(false);
  }, [load]);

  const userProfile = profile?.entityType === "user"
    ? (profile as CommunityUserProfile)
    : null;
  const organizationProfile = profile?.entityType === "organization"
    ? (profile as CommunityOrganizationProfile)
    : null;

  const skills = useMemo(
    () => userProfile
      ? [...new Set(userProfile.roles.flatMap((role) => role.skills || []).filter(Boolean))]
      : [],
    [userProfile],
  );

  async function toggleFollow() {
    if (!userProfile || userProfile.isSelf || userProfile.blockedByMe || userProfile.blocksMe || followBusy) return;

    const previous = userProfile.followedByMe;
    setFollowBusy(true);
    setProfile((current) => current?.entityType === "user"
      ? {
        ...current,
        followedByMe: !previous,
        stats: {
          ...current.stats,
          followers: Math.max(0, current.stats.followers + (previous ? -1 : 1)),
        },
      }
      : current,
    );

    try {
      await setCommunityFollowApi(userProfile.id, !previous);
    } catch {
      setProfile((current) => current?.entityType === "user"
        ? {
          ...current,
          followedByMe: previous,
          stats: {
            ...current.stats,
            followers: Math.max(0, current.stats.followers + (previous ? 1 : -1)),
          },
        }
        : current,
      );
    } finally {
      setFollowBusy(false);
    }
  }

  function toggleBlock() {
    if (!userProfile || userProfile.isSelf || safetyBusy) return;
    const blocked = userProfile.blockedByMe;
    Alert.alert(
      blocked ? "Desbloquear usuário" : "Bloquear usuário",
      blocked
        ? `Deseja desbloquear ${userProfile.displayName}?`
        : `Você deixará de ver conteúdos de ${userProfile.displayName} na comunidade.`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: blocked ? "Desbloquear" : "Bloquear",
          style: blocked ? "default" : "destructive",
          onPress: () => void (async () => {
            setSafetyBusy(true);
            try {
              if (blocked) await unblockCommunityUser(userProfile.id);
              else await blockCommunityUser(userProfile.id);
              setProfile((current) => current?.entityType === "user" ? { ...current, blockedByMe: !blocked, followedByMe: blocked ? current.followedByMe : false } : current);
            } catch (cause) {
              Alert.alert("Comunidade", cause instanceof Error ? cause.message : "Não foi possível atualizar o bloqueio.");
            } finally { setSafetyBusy(false); }
          })(),
        },
      ],
    );
  }

  return (
    <SafeAreaView edges={["top"]} style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Voltar" onPress={() => router.back()} style={styles.headerButton}>
          <MaterialIcons name="arrow-back" size={23} color={Colors.slate700} />
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.headerTitle}>Perfil da comunidade</Text>
          <Text style={styles.headerSubtitle}>CONG</Text>
        </View>
        <View style={styles.headerSpacer} />
      </View>

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator color={Colors.primary} size="large" />
          <Text style={styles.centerText}>Carregando perfil...</Text>
        </View>
      ) : error || !profile ? (
        <View style={styles.centerState}>
          <View style={styles.errorIcon}>
            <MaterialIcons name="person-off" size={30} color={Colors.danger} />
          </View>
          <Text style={styles.centerTitle}>Não foi possível abrir o perfil</Text>
          <Text style={styles.centerText}>{error || "Perfil não encontrado."}</Text>
          <Pressable onPress={() => void load(false)} style={styles.retryButton}>
            <Text style={styles.retryText}>Tentar novamente</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          style={styles.page}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={(
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void load(true)}
              tintColor={Colors.primary}
            />
          )}
        >
          <View style={styles.profileCard}>
            <View style={styles.profileAccent} />
            <ProfileAvatar profile={profile} />
            <View style={styles.identity}>
              <Text style={styles.name}>{profile.displayName}</Text>
              <Text style={styles.handle}>
                {userProfile?.username
                  ? `@${userProfile.username}`
                  : organizationProfile
                    ? organizationProfile.organizationType === "ngo" ? "ONG" : "Empresa"
                    : "Comunidade CONG"}
              </Text>
              <Text style={styles.bio}>
                {userProfile?.bio || organizationProfile?.description || "Este perfil ainda não adicionou uma descrição."}
              </Text>

              {userProfile?.roles.length ? (
                <View style={styles.chips}>
                  {userProfile.roles.map((role) => (
                    <View key={role.role} style={styles.roleChip}>
                      <Text style={styles.roleChipText}>{roleLabel(role.role)}</Text>
                    </View>
                  ))}
                </View>
              ) : null}

              {skills.length ? (
                <View style={styles.chips}>
                  {skills.slice(0, 10).map((skill) => (
                    <View key={skill} style={styles.skillChip}>
                      <Text style={styles.skillChipText}>{skill}</Text>
                    </View>
                  ))}
                </View>
              ) : null}

              {userProfile && !userProfile.isSelf && !userProfile.blockedByMe && !userProfile.blocksMe ? (
                <Pressable
                  disabled={followBusy}
                  onPress={() => void toggleFollow()}
                  style={[styles.followButton, userProfile.followedByMe && styles.followingButton]}
                >
                  {followBusy ? <ActivityIndicator size="small" color={userProfile.followedByMe ? Colors.primary700 : Colors.white} /> : null}
                  <Text style={[styles.followButtonText, userProfile.followedByMe && styles.followingButtonText]}>
                    {userProfile.followedByMe ? "Seguindo" : "Seguir"}
                  </Text>
                </Pressable>
              ) : null}

              {userProfile && !userProfile.isSelf ? (
                <View style={styles.safetyActions}>
                  <Pressable disabled={safetyBusy} onPress={() => setReportOpen(true)} style={styles.safetyButton}>
                    <MaterialIcons name="flag" size={16} color={Colors.slate600} />
                    <Text style={styles.safetyButtonText}>Denunciar</Text>
                  </Pressable>
                  <Pressable disabled={safetyBusy} onPress={toggleBlock} style={styles.safetyButton}>
                    <MaterialIcons
                      name={userProfile.blockedByMe ? "lock-open" : "block"}
                      size={16}
                      color={userProfile.blockedByMe ? Colors.primary700 : Colors.danger}
                    />
                    <Text style={[styles.safetyButtonText, !userProfile.blockedByMe && { color: Colors.danger }]}>
                      {userProfile.blockedByMe ? "Desbloquear" : "Bloquear"}
                    </Text>
                  </Pressable>
                </View>
              ) : null}

              {userProfile?.blocksMe ? (
                <View style={styles.notice}>
                  <MaterialIcons name="block" size={17} color={Colors.muted} />
                  <Text style={styles.noticeText}>Algumas interações com este perfil estão indisponíveis.</Text>
                </View>
              ) : null}
            </View>

            <View style={styles.stats}>
              <Stat value={profile.stats.posts} label="publicações" />
              {userProfile ? (
                <>
                  <Stat value={userProfile.stats.followers} label="seguidores" />
                  <Stat value={userProfile.stats.following} label="seguindo" />
                </>
              ) : (
                <Stat value={organizationProfile?.memberCount ?? 0} label="integrantes" />
              )}
            </View>
          </View>

          {userProfile?.organizations.length ? (
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionIcon}><MaterialIcons name="business" size={20} color={Colors.primary700} /></View>
                <View style={styles.flex}>
                  <Text style={styles.sectionTitle}>Organizações</Text>
                  <Text style={styles.sectionSubtitle}>Representações ativas desta pessoa</Text>
                </View>
              </View>
              <View style={styles.organizationList}>
                {userProfile.organizations.map((organization) => (
                  <Pressable
                    key={organization.id}
                    onPress={() => router.push(`/community/profile/organization/${organization.id}` as never)}
                    style={styles.organizationRow}
                  >
                    <View style={styles.organizationAvatar}><Text style={styles.organizationAvatarText}>{initials(organization.name)}</Text></View>
                    <View style={styles.flex}>
                      <Text style={styles.organizationName}>{organization.name}</Text>
                      <Text style={styles.organizationType}>{organization.organizationType === "ngo" ? "ONG" : "Empresa"}</Text>
                    </View>
                    <MaterialIcons name="chevron-right" size={22} color={Colors.slate500} />
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}

          <View style={styles.sectionHeaderStandalone}>
            <View>
              <Text style={styles.sectionTitle}>Publicações</Text>
              <Text style={styles.sectionSubtitle}>Atividade recente na comunidade</Text>
            </View>
          </View>

          {profile.recentPosts.length ? (
            <View style={styles.postsList}>
              {profile.recentPosts.map((post) => <PostPreview key={post.id} post={post} />)}
            </View>
          ) : (
            <View style={styles.emptyPosts}>
              <MaterialIcons name="favorite-border" size={28} color={Colors.primary700} />
              <Text style={styles.emptyTitle}>Nenhuma publicação por aqui ainda.</Text>
              <Text style={styles.emptyText}>Quando este perfil publicar na comunidade, o conteúdo aparecerá aqui.</Text>
            </View>
          )}
        </ScrollView>
      )}
      {userProfile && reportOpen ? (
        <CommunityReportModal visible targetType="user" targetId={userProfile.id} onClose={() => setReportOpen(false)} />
      ) : null}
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
    backgroundColor: Colors.appCanvas,
  },
  flex: {
    flex: 1,
  },
  header: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    backgroundColor: Colors.appSurface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  headerText: {
    flex: 1,
    alignItems: "center",
  },
  headerTitle: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.inkStrong,
    fontSize: 14,
    fontWeight: "600",
  },
  headerSubtitle: {
    fontFamily: Fonts.brand,
    color: Colors.primary700,
    fontSize: 12,
    marginTop: 1,
  },
  headerSpacer: {
    width: 40,
  },
  centerState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    padding: 28,
  },
  centerTitle: {
    fontFamily: Fonts.bodyExtraBold,
    color: Colors.inkStrong,
    fontSize: 18,
    textAlign: "center",
    fontWeight: "800",
  },
  centerText: {
    fontFamily: Fonts.body,
    color: Colors.muted,
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
  },
  errorIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.dangerSoft,
  },
  retryButton: {
    marginTop: 6,
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 18,
    borderRadius: 11,
    backgroundColor: Colors.appNavigationActive,
  },
  retryText: {
    fontFamily: Fonts.bodyExtraBold,
    color: Colors.white,
    fontSize: 12,
    fontWeight: "800",
  },
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 14,
  },
  profileCard: {
    position: "relative",
    alignItems: "center",
    overflow: "hidden",
    padding: 18,
    paddingTop: 25,
    borderRadius: 20,
    backgroundColor: Colors.appSurface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  profileAccent: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 5,
    backgroundColor: Colors.accent400,
  },
  avatar: {
    width: 92,
    height: 92,
    borderRadius: 46,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    backgroundColor: Colors.primary50,
    borderWidth: 1,
    borderColor: Colors.primary100,
  },
  avatarImage: {
    width: 92,
    height: 92,
    borderRadius: 46,
  },
  avatarText: {
    fontFamily: Fonts.bodyExtraBold,
    color: Colors.primary700,
    fontSize: 26,
    fontWeight: "800",
  },
  identity: {
    width: "100%",
    alignItems: "center",
    marginTop: 12,
  },
  name: {
    fontFamily: Fonts.brand,
    color: Colors.inkStrong,
    fontSize: 26,
    lineHeight: 35,
    textAlign: "center",
  },
  handle: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.primary700,
    fontSize: 11,
    marginTop: 2,
    fontWeight: "600",
  },
  bio: {
    fontFamily: Fonts.body,
    maxWidth: 520,
    color: Colors.slate600,
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
    marginTop: 10,
  },
  chips: {
    marginTop: 11,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 6,
  },
  roleChip: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: Colors.primary50,
    borderWidth: 1,
    borderColor: Colors.primary100,
  },
  roleChipText: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.primary700,
    fontSize: 9,
    fontWeight: "600",
  },
  skillChip: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: Colors.appSurfaceSubtle,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  skillChipText: {
    fontFamily: Fonts.body,
    color: Colors.slate700,
    fontSize: 9,
  },
  followButton: {
    minWidth: 130,
    minHeight: 42,
    marginTop: 15,
    paddingHorizontal: 18,
    borderRadius: 11,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    backgroundColor: Colors.appNavigationActive,
  },
  followingButton: {
    backgroundColor: Colors.primary50,
    borderWidth: 1,
    borderColor: Colors.primary200,
  },
  followButtonText: {
    fontFamily: Fonts.bodyExtraBold,
    color: Colors.white,
    fontSize: 11,
    fontWeight: "800",
  },
  followingButtonText: {
    color: Colors.primary700,
  },
  notice: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: Colors.appSurfaceSubtle,
  },
  noticeText: {
    fontFamily: Fonts.body,
    color: Colors.muted,
    fontSize: 10,
    flex: 1,
  },
  stats: {
    width: "100%",
    marginTop: 18,
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    flexDirection: "row",
    justifyContent: "space-around",
  },
  statItem: {
    minWidth: 76,
    alignItems: "center",
  },
  statValue: {
    fontFamily: Fonts.bodyExtraBold,
    color: Colors.inkStrong,
    fontSize: 18,
    fontWeight: "800",
  },
  statLabel: {
    fontFamily: Fonts.body,
    color: Colors.muted,
    fontSize: 9,
    marginTop: 2,
  },
  sectionCard: {
    padding: 15,
    borderRadius: 18,
    backgroundColor: Colors.appSurface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 10,
  },
  sectionHeaderStandalone: {
    paddingHorizontal: 2,
    paddingTop: 4,
  },
  sectionIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.primary50,
  },
  sectionTitle: {
    fontFamily: Fonts.bodyExtraBold,
    color: Colors.inkStrong,
    fontSize: 16,
    fontWeight: "800",
  },
  sectionSubtitle: {
    fontFamily: Fonts.body,
    color: Colors.muted,
    fontSize: 10,
    marginTop: 2,
  },
  organizationList: {
    gap: 7,
  },
  organizationRow: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 9,
    borderRadius: 13,
    backgroundColor: Colors.appSurfaceSubtle,
  },
  organizationAvatar: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.accent50,
  },
  organizationAvatarText: {
    fontFamily: Fonts.bodyExtraBold,
    color: Colors.accent800,
    fontSize: 11,
    fontWeight: "800",
  },
  organizationName: {
    fontFamily: Fonts.bodyExtraBold,
    color: Colors.ink,
    fontSize: 12,
    fontWeight: "800",
  },
  organizationType: {
    fontFamily: Fonts.body,
    color: Colors.muted,
    fontSize: 9,
    marginTop: 2,
  },
  postsList: {
    gap: 10,
  },
  postCard: {
    padding: 14,
    borderRadius: 17,
    backgroundColor: Colors.appSurface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  postDate: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.primary700,
    fontSize: 9,
    fontWeight: "600",
    textTransform: "uppercase",
  },
  postTitle: {
    fontFamily: Fonts.bodyExtraBold,
    color: Colors.inkStrong,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "800",
    marginTop: 5,
  },
  postText: {
    fontFamily: Fonts.body,
    color: Colors.slate600,
    fontSize: 11,
    lineHeight: 17,
    marginTop: 6,
  },
  postMeta: {
    marginTop: 10,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    flexDirection: "row",
    gap: 16,
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  metaText: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.slate600,
    fontSize: 10,
    fontWeight: "600",
  },
  emptyPosts: {
    alignItems: "center",
    gap: 6,
    padding: 24,
    borderRadius: 18,
    backgroundColor: Colors.appSurface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  emptyTitle: {
    fontFamily: Fonts.bodyExtraBold,
    color: Colors.inkStrong,
    fontSize: 13,
    fontWeight: "800",
    textAlign: "center",
  },
  emptyText: {
    fontFamily: Fonts.body,
    color: Colors.muted,
    fontSize: 10,
    lineHeight: 15,
    textAlign: "center",
  },
  safetyActions: {
    marginTop: 10,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 7,
  },
  safetyButton: {
    minHeight: 36,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  safetyButtonText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 9,
    color: Colors.slate600,
  },
});
