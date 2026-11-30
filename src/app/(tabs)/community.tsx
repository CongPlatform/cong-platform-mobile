import type { ScrollViewInstance, TextInputInstance, ViewInstance } from "react-native";
import { useKeyboardScroll } from "@/hooks/useKeyboardScroll";
import CommunityEventsPanel from "@/components/community/CommunityEventsPanel";
import CommunityNotificationButton from "@/components/community/CommunityNotificationButton";
import CongHeroCard from "@/components/ui/CongHeroCard";
import CommunityPostCard from "@/components/community/CommunityPostCard";
import CommunityPostComposer from "@/components/community/CommunityPostComposer";
import CommunitySearchPanel from "@/components/community/CommunitySearchPanel";
import { Colors } from "@/constants/Colors";
import { Fonts } from "@/constants/Fonts";
import { useSession } from "@/context/SessionContext";
import {
  getCommunityPostsApi,
  setCommunityFollowApi,
  type CommunityFeedFilter,
  type CommunityFeedSort,
  type CommunitySearchResult,
} from "@/services/communityApiService";
import {
  getCommunityBootstrap,
  type CommunityBootstrap,
  type CommunityPost,
  type CommunityRecommendation,
  type CommunityRoleDefinition,
} from "@/services/communityService";
import MaterialIcons from "@/components/ui/CongIcon";
import { Image } from "expo-image";
import { router, useFocusEffect } from "expo-router";
import { useLiveRefresh } from "@/hooks/useLiveRefresh";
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
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type CommunitySection = "community" | "explore" | "projects" | "modules" | "events";

const SECTION_ITEMS: Array<{ id: CommunitySection; label: string; icon: string }> = [
  { id: "community", label: "Comunidade", icon: "groups" },
  { id: "explore", label: "Explorar", icon: "explore" },
  { id: "projects", label: "Projetos", icon: "account-tree" },
  { id: "modules", label: "Módulos", icon: "extension" },
  { id: "events", label: "Eventos", icon: "event" },
];

const FEED_FILTERS: Array<{ id: CommunityFeedFilter; label: string; personal?: boolean }> = [
  { id: "all", label: "Para você" },
  { id: "following", label: "Seguindo" },
  { id: "projects", label: "Projetos" },
  { id: "opportunities", label: "Oportunidades" },
  { id: "discussions", label: "Discussões" },
  { id: "mine", label: "Minhas", personal: true },
  { id: "saved", label: "Salvas", personal: true },
  { id: "archived", label: "Arquivadas", personal: true },
];

const SORTS: Array<{ id: CommunityFeedSort; label: string }> = [
  { id: "recommended", label: "Recomendadas" },
  { id: "recent", label: "Recentes" },
  { id: "supported", label: "Mais apoiadas" },
  { id: "discussed", label: "Mais comentadas" },
];

const FALLBACK_ROLES: CommunityRoleDefinition[] = [
  { id: "organization", label: "ONG", helper: "Necessidades e projetos sociais", icon: "business" },
  { id: "developer", label: "Desenvolvedor", helper: "Issues, módulos e código", icon: "code" },
  { id: "designer", label: "Designer", helper: "Interfaces, fluxos e revisões", icon: "palette" },
  { id: "translator", label: "Tradutor", helper: "Conteúdo e internacionalização", icon: "translate" },
  { id: "volunteer", label: "Voluntário", helper: "Ações e oportunidades abertas", icon: "volunteer-activism" },
  { id: "supporter", label: "Apoiador", helper: "Campanhas e projetos para apoiar", icon: "favorite" },
];

function normalizedRole(value: string) {
  const lower = value.toLowerCase();
  if (lower === "ngo") return "organization";
  if (lower === "company") return "supporter";
  return lower;
}

function isProject(post: CommunityPost) {
  const type = `${post.postType || ""} ${post.subtype.update?.entityType || ""} ${post.area || ""}`.toLowerCase();
  return type.includes("project") || type.includes("projeto") || post.subtype.update?.entityType === "project";
}

function isModule(post: CommunityPost) {
  const type = `${post.postType || ""} ${post.subtype.update?.entityType || ""} ${post.subtype.request?.requestType || ""}`.toLowerCase();
  return (
    post.subtype.resource?.resourceType === "code" ||
    post.subtype.update?.entityType === "module" ||
    post.subtype.request?.requestType === "module" ||
    type.includes("module") ||
    type.includes("módulo")
  );
}

function isOpportunity(post: CommunityPost) {
  return Boolean(post.subtype.request);
}

function postMatchesRole(post: CommunityPost, selectedRole: string) {
  if (selectedRole === "all") return true;
  const role = normalizedRole(selectedRole);
  const targets = post.targetRoles.map(normalizedRole);
  if (!targets.length || targets.includes("all")) return true;
  return targets.includes(role) || normalizedRole(post.author.role || "") === role;
}

function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "CO";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}

function RecommendationAvatar({ person }: { person: CommunityRecommendation }) {
  const avatarUri = person.avatarPath && /^(https?:|data:|file:)/i.test(person.avatarPath)
    ? person.avatarPath
    : null;

  return (
    <View style={styles.personAvatar}>
      {avatarUri ? (
        <Image source={{ uri: avatarUri }} style={styles.personAvatarImage} contentFit="cover" />
      ) : (
        <Text style={styles.personAvatarText}>{initials(person.name)}</Text>
      )}
    </View>
  );
}

// Feed, busca e recomendações da comunidade.
export default function CommunityScreen() {
  const { account } = useSession();
  const [bootstrap, setBootstrap] = useState<CommunityBootstrap | null>(null);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [feedLoaded, setFeedLoaded] = useState(false);
  const [hasMorePosts, setHasMorePosts] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [section, setSection] = useState<CommunitySection>("community");
  const [feedFilter, setFeedFilter] = useState<CommunityFeedFilter>("all");
  const [feedSort, setFeedSort] = useState<CommunityFeedSort>("recommended");
  const [selectedRole, setSelectedRole] = useState("all");
  const [search, setSearch] = useState("");
  const [searchActive, setSearchActive] = useState(false);
  const [followingBusyId, setFollowingBusyId] = useState<string | null>(null);
  const [registeredCount, setRegisteredCount] = useState<number | null>(null);
  const [canModerate, setCanModerate] = useState(false);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const { onInputFocus, onScroll } = useKeyboardScroll(scrollRef);
  const requestSequence = useRef(0);
  const loadingMoreRef = useRef(false);

  // Projetos usam o filtro do servidor; módulos reaproveitam o feed geral,
  // pois não existe um filtro exclusivo de módulos na API atual.
  const effectiveFilter: CommunityFeedFilter =
    section === "projects" ? "projects" :
      section === "modules" ? "all" : feedFilter;

  // Carrega o feed e os dados de descoberta.
  const loadAll = useCallback(async (mode: "initial" | "refresh" | "background" = "initial") => {
    if (mode === "background" && loadingMoreRef.current) return;
    const requestId = ++requestSequence.current;
    loadingMoreRef.current = false;
    setLoadingMore(false);
    if (mode === "initial") setLoading(true);
    else if (mode === "refresh") setRefreshing(true);
    if (mode !== "background") setError(null);
    try {
      const [bootstrapResult, feedResult] = await Promise.allSettled([
        getCommunityBootstrap(),
        getCommunityPostsApi({ filter: effectiveFilter, sort: feedSort, limit: 40 }),
      ]);
      if (requestId !== requestSequence.current) return;

      if (bootstrapResult.status === "fulfilled") {
        const boot = bootstrapResult.value;
        setBootstrap(boot);
        setRegisteredCount(boot.stats.members);
        setCanModerate(Boolean(boot.permissions?.canModerate));
      }

      if (feedResult.status === "fulfilled") {
        setPosts(feedResult.value.posts);
        setHasMorePosts(feedResult.value.hasMore);
        setFeedLoaded(true);
      } else {
        const cause = feedResult.reason;
        setError(
          cause instanceof Error
            ? cause.message
            : "Não foi possível carregar as publicações.",
        );
      }

      if (bootstrapResult.status === "rejected" && feedResult.status === "rejected") {
        const cause = bootstrapResult.reason;
        setError(
          cause instanceof Error
            ? cause.message
            : "Não foi possível carregar a comunidade.",
        );
      }
    } catch (cause) {
      if (requestId === requestSequence.current) {
        setError(cause instanceof Error ? cause.message : "Não foi possível carregar a comunidade.");
      }
    } finally {
      if (requestId === requestSequence.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [effectiveFilter, feedSort]);

  // Busca a próxima página de publicações.
  const loadMorePosts = useCallback(async () => {
    if (loadingMoreRef.current || loading || refreshing || !hasMorePosts) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    const requestId = requestSequence.current;
    try {
      const page = await getCommunityPostsApi({
        filter: effectiveFilter,
        sort: feedSort,
        limit: 40,
        offset: posts.length,
      });
      if (requestId !== requestSequence.current) return;
      setPosts((current) => {
        const seen = new Set(current.map((post) => post.id));
        return [...current, ...page.posts.filter((post) => !seen.has(post.id))];
      });
      setHasMorePosts(page.hasMore && page.posts.length > 0);
    } catch (cause) {
      if (requestId === requestSequence.current) {
        setError(cause instanceof Error ? cause.message : "Não foi possível carregar mais publicações.");
      }
    } finally {
      if (requestId === requestSequence.current) setLoadingMore(false);
      loadingMoreRef.current = false;
    }
  }, [effectiveFilter, feedSort, hasMorePosts, loading, posts.length, refreshing]);

  useFocusEffect(useCallback(() => { void loadAll("initial"); }, [loadAll]));
  useLiveRefresh(() => loadAll("background"));

  // Ao mudar o filtro, a tela carrega os dados da nova seleção.
  const changeSection = (next: CommunitySection) => {
    setSection(next);
    setSearch("");
    setSearchActive(false);
  };

  const changeFilter = (filter: CommunityFeedFilter) => {
    setFeedFilter(filter);
  };

  const changeSort = (sort: CommunityFeedSort) => {
    setFeedSort(sort);
  };

  const availableRoles = useMemo(() => {
    const definitions = bootstrap?.roles?.length ? bootstrap.roles : FALLBACK_ROLES;
    const owned = new Set<string>();
    for (const item of account?.onboardingRoles || []) owned.add(normalizedRole(item));
    for (const item of account?.onboardingRepresentations || []) owned.add(normalizedRole(item));
    const filtered = definitions.filter((role) => !owned.size || owned.has(normalizedRole(role.id)));
    return [
      {
        id: "all",
        label: "Para você",
        helper: "Tudo que combina com seus perfis",
        icon: "auto-awesome",
      },
      ...(filtered.length ? filtered : definitions),
    ];
  }, [account?.onboardingRepresentations, account?.onboardingRoles, bootstrap?.roles]);

  const visiblePosts = useMemo(() => posts.filter((post) => {
    if (!postMatchesRole(post, selectedRole)) return false;
    if (section === "projects") return isProject(post);
    if (section === "modules") return isModule(post);
    return true;
  }), [posts, section, selectedRole]);

  const featuredProject = useMemo(() => posts.find(isProject) ?? null, [posts]);
  const opportunities = useMemo(() => posts.filter(isOpportunity).slice(0, 6), [posts]);
  const recommendations = bootstrap?.recommendations ?? [];
  const stats = bootstrap?.stats ?? { members: 0, online: 0, posts: posts.length, upcomingEvents: 0 };

  // Insere a nova publicação no feed.
  function handleCreatedPost(created: CommunityPost) {
    setPosts((items) => [created, ...items.filter((item) => item.id !== created.id)]);
    setSection("community");
    setFeedFilter("all");
  }

  function patchPost(next: CommunityPost) {
    setPosts((items) => items.map((item) => item.id === next.id ? next : item));
  }

  function removePost(postId: string) {
    setPosts((items) => items.filter((item) => item.id !== postId));
  }

  function removeBlockedAuthor(userId: string) {
    setPosts((items) => items.filter((item) => item.author.userId !== userId));
    setBootstrap((current) => current ? { ...current, recommendations: current.recommendations.filter((item) => item.id !== userId) } : current);
  }

  // Segue um perfil sugerido.
  async function followRecommendation(person: CommunityRecommendation) {
    if (followingBusyId) return;
    const next = !person.following;
    setFollowingBusyId(person.id);
    setBootstrap((current) =>
      current
        ? {
          ...current,
          recommendations: current.recommendations.map((item) =>
            item.id === person.id ? { ...item, following: next } : item,
          ),
        }
        : current,
    );
    setPosts((items) => items.map((post) => post.author.userId === person.id ? { ...post, followingAuthor: next } : post));
    try {
      await setCommunityFollowApi(person.id, next);
    } catch {
      setBootstrap((current) =>
        current
          ? {
            ...current,
            recommendations: current.recommendations.map((item) =>
              item.id === person.id ? { ...item, following: !next } : item,
            ),
          }
          : current,
      );
      setPosts((items) => items.map((post) => post.author.userId === person.id ? { ...post, followingAuthor: !next } : post));
    } finally { setFollowingBusyId(null); }
  }

  function openSearchResult(result: CommunitySearchResult) {
    setSearchActive(false);
    setSearch("");
    if (result.type === "user") router.push(`/community/profile/user/${result.id}` as never);
    else if (result.type === "organization") router.push(`/community/profile/organization/${result.id}` as never);
    else if (result.type === "event") router.push(`/community/event/${result.id}` as never);
    else router.push(`/community/post/${result.id}` as never);
  }

  if (loading && !bootstrap && !feedLoaded) {
    return <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.primary700} />
        <Text style={styles.centerText}>Carregando a Comunidade CONG...</Text>
      </View>
    </SafeAreaView>;
  }

  if (error && !bootstrap && !feedLoaded) {
    return <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <View style={styles.center}>
        <MaterialIcons
          name="cloud-off"
          size={38}
          color={Colors.primary700}
        />
        <Text style={styles.centerTitle}>Não foi possível carregar a comunidade</Text>
        <Text style={styles.centerText}>
          {error}
        </Text>
        <Pressable onPress={() => void loadAll("initial")} style={styles.primaryButton}>
          <Text style={styles.primaryButtonText}>Tentar novamente</Text>
        </Pressable>
      </View>
    </SafeAreaView>;
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <KeyboardAvoidingView style={styles.keyboardContainer} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        ref={scrollRef}
        onScroll={onScroll}
        scrollEventThrottle={16}
        style={styles.page}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl
          refreshing={refreshing}
          onRefresh={() => void loadAll("refresh")}
          tintColor={Colors.primary700}
        />}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets={Platform.OS === "ios"}
      >
        <CongHeroCard
          eyebrow="CONG · REDE DE IMPACTO"
          title="Comunidade que transforma"
          highlight="conexões em ação."
          description="Encontre pessoas, organizações, oportunidades, pesquisas e projetos em um espaço construído para colaboração."
          icon="groups"
          showYellowAccent
          accessory={<CommunityNotificationButton />}
          stats={[
            { value: registeredCount ?? stats.members, label: (registeredCount ?? stats.members) === 1 ? "pessoa cadastrada" : "pessoas cadastradas" },
            { value: stats.posts, label: "publicações" },
            { value: stats.upcomingEvents, label: "eventos próximos" },
          ]}
        />

        <View style={[styles.searchShell, searchActive && styles.searchShellActive]}>
          <MaterialIcons name="search" size={21} color={Colors.muted} />
          <TextInput
            multiline={false}
            textAlignVertical="center"
            value={search}
            onChangeText={setSearch}
            onFocus={() => { setSearchActive(true); onInputFocus(); }}
            placeholder="Buscar pessoas, ONGs e posts"
            placeholderTextColor={Colors.muted}
            style={styles.searchInput}
          />
          {search ? <Pressable onPress={() => { setSearch(""); setSearchActive(false); }}>
            <MaterialIcons
              name="close"
              size={20}
              color={Colors.muted}
            />
          </Pressable> : null}
        </View>
        <CommunitySearchPanel query={search} visible={searchActive || search.trim().length > 0} onSelect={openSearchResult} />

        <CommunityPostComposer
          audienceRole={selectedRole}
          onCreated={handleCreatedPost}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.navScroller}>
          {SECTION_ITEMS.slice(0, 1).map((item) => {
            const active = section === item.id; return <Pressable
              key={item.id}
              onPress={() => changeSection(item.id)}
              style={[styles.navChip, active && styles.navChipActive]}
            >
              <MaterialIcons
                name={item.icon}
                size={17}
                color={active ? Colors.white : Colors.slate600}
              />
              <Text style={[styles.navChipText, active && styles.navChipTextActive]}>
                {item.label}
              </Text>
            </Pressable>;
          })}
          {canModerate ? (
            <Pressable
              onPress={() => router.push("/community/moderation" as never)}
              style={[styles.navChip, styles.adminNavChip]}
            >
              <MaterialIcons name="shield" size={17} color={Colors.primary700} />
              <Text style={[styles.navChipText, styles.adminNavText]}>Moderação</Text>
            </Pressable>
          ) : null}
          {SECTION_ITEMS.slice(1).map((item) => {
            const active = section === item.id; return <Pressable
              key={item.id}
              onPress={() => changeSection(item.id)}
              style={[styles.navChip, active && styles.navChipActive]}
            >
              <MaterialIcons
                name={item.icon}
                size={17}
                color={active ? Colors.white : Colors.slate600}
              />
              <Text style={[styles.navChipText, active && styles.navChipTextActive]}>
                {item.label}
              </Text>
            </Pressable>;
          })}
        </ScrollView>

        {section !== "events" ? (
          <>
            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionTitle}>Seu modo de participação</Text>
                <Text style={styles.sectionSubtitle}>A comunidade prioriza conteúdos de acordo com seus perfis.</Text>
              </View>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.roleScroller}>
              {availableRoles.map((role) => {
                const active = selectedRole === role.id; return <Pressable
                  key={role.id}
                  onPress={() => setSelectedRole(role.id)}
                  style={[styles.roleCard, active && styles.roleCardActive]}
                >
                  <View style={styles.roleIcon}>
                    <MaterialIcons
                      name={role.icon}
                      size={20}
                      color={Colors.primary700}
                    />
                  </View>
                  <Text style={[styles.roleLabel, active && styles.roleLabelActive]}>
                    {role.label}
                  </Text>
                  <Text numberOfLines={2} style={styles.roleHelper}>
                    {role.helper}
                  </Text>
                </Pressable>;
              })}
            </ScrollView>
          </>
        ) : null}

        {section === "events" ? <CommunityEventsPanel /> : (
          <>
            {section === "community" && featuredProject ? (
              <Pressable onPress={() => router.push(`/community/post/${featuredProject.id}` as never)} style={styles.featuredCard}>
                <View style={styles.featuredBadge}>
                  <MaterialIcons
                    name="star"
                    size={15}
                    color={Colors.accent800}
                  />
                  <Text style={styles.featuredBadgeText}>PROJETO EM DESTAQUE</Text>
                </View>
                <Text style={styles.featuredTitle}>{featuredProject.subtype.update?.entityLabel || featuredProject.title || "Projeto da comunidade"}</Text>
                <Text numberOfLines={3} style={styles.featuredText}>{featuredProject.description || featuredProject.content}</Text>
                <Text style={styles.featuredMeta}>{featuredProject.likes} apoios · {featuredProject.comments} comentários</Text>
              </Pressable>
            ) : null}

            {(section === "community" || section === "explore") && opportunities.length ? (
              <>
                <View style={styles.sectionHeader}>
                  <View>
                    <Text style={styles.sectionTitle}>Oportunidades para você</Text>
                    <Text style={styles.sectionSubtitle}>Solicitações abertas na comunidade.</Text>
                  </View>
                </View>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.horizontalCards}
                >
                  {opportunities.map((post) => <Pressable
                    key={post.id}
                    onPress={() => router.push(`/community/post/${post.id}` as never)}
                    style={styles.opportunityCard}
                  >
                    <View style={styles.opportunityIcon}>
                      <MaterialIcons
                        name="volunteer-activism"
                        size={21}
                        color={Colors.secondary600}
                      />
                    </View>
                    <Text numberOfLines={1} style={styles.opportunityOrg}>
                      {post.author.name}
                    </Text>
                    <Text numberOfLines={3} style={styles.opportunityTitle}>
                      {post.title || "Solicitação aberta"}
                    </Text>
                    <Text style={styles.opportunityMeta}>
                      {post.subtype.request?.skills?.slice(0, 3).join(" · ") || "Ajuda da comunidade"}
                    </Text>
                  </Pressable>)}
                </ScrollView>
              </>
            ) : null}

            {(section === "community" || section === "explore") && recommendations.length ? (
              <>
                <View style={styles.sectionHeader}>
                  <View>
                    <Text style={styles.sectionTitle}>Pessoas que combinam com você</Text>
                    <Text style={styles.sectionSubtitle}>Perfis reais da mesma comunidade do WEB.</Text>
                  </View>
                </View>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.horizontalCards}
                >
                  {recommendations.slice(0, 12).map((person) => <View key={person.id} style={styles.personCard}>
                    <Pressable onPress={() => router.push(`/community/profile/user/${person.id}` as never)} style={styles.personLink}>
                      <RecommendationAvatar person={person} />
                      <Text numberOfLines={1} style={styles.personName}>
                        {person.name}
                      </Text>
                      <Text numberOfLines={1} style={styles.personUser}>
                        {person.username ? `@${person.username}` : person.roles.join(" · ")}
                      </Text>
                    </Pressable>
                    <Pressable
                      disabled={followingBusyId === person.id}
                      onPress={() => void followRecommendation(person)}
                      style={[styles.personFollow, person.following && styles.personFollowing]}
                    >
                      <Text style={[styles.personFollowText, person.following && styles.personFollowingText]}>
                        {person.following ? "Seguindo" : "Seguir"}
                      </Text>
                    </Pressable>
                  </View>)}
                </ScrollView>
              </>
            ) : null}

            <View style={styles.feedHeader}>
              <View style={styles.flex}>
                <Text style={styles.sectionTitle}>
                  {section === "projects" ? "Projetos" : section === "modules" ? "Módulos e recursos" : "Feed da comunidade"}
                </Text>
                <Text style={styles.sectionSubtitle}>{visiblePosts.length} publicações carregadas.</Text>
              </View>
              {refreshing ? <ActivityIndicator size="small" color={Colors.primary700} /> : null}
            </View>

            {(section === "community" || section === "explore") ? (
              <>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.filterScroller}
                >
                  {FEED_FILTERS.map((filter) => {
                    const active = feedFilter === filter.id; return <Pressable
                      key={filter.id}
                      onPress={() => changeFilter(filter.id)}
                      style={[styles.filterChip, active && styles.filterChipActive, filter.personal && styles.filterChipPersonal]}
                    >
                      <Text style={[styles.filterText, active && styles.filterTextActive]}>
                        {filter.label}
                      </Text>
                    </Pressable>;
                  })}
                </ScrollView>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.sortScroller}
                >
                  {SORTS.map((sort) => {
                    const active = feedSort === sort.id; return <Pressable
                      key={sort.id}
                      onPress={() => changeSort(sort.id)}
                      style={[styles.sortChip, active && styles.sortChipActive]}
                    >
                      <MaterialIcons
                        name="sort"
                        size={14}
                        color={active ? Colors.primary700 : Colors.slate500}
                      />
                      <Text style={[styles.sortText, active && styles.sortTextActive]}>
                        {sort.label}
                      </Text>
                    </Pressable>;
                  })}
                </ScrollView>
              </>
            ) : null}

            {error ? <View style={styles.inlineError}>
              <MaterialIcons
                name="error-outline"
                size={18}
                color={Colors.danger}
              />
              <Text style={styles.inlineErrorText}>
                {error}
              </Text>
            </View> : null}
            {loading && !visiblePosts.length ? <View style={styles.empty}>
              <ActivityIndicator color={Colors.primary700} />
              <Text style={styles.emptyText}>Atualizando publicações...</Text>
            </View> : visiblePosts.length ? visiblePosts.map((post) => <CommunityPostCard
              key={post.id}
              post={post}
              onChanged={patchPost}
              onDeleted={removePost}
              onBlocked={removeBlockedAuthor}
            />) : <View style={styles.empty}>
              <MaterialIcons
                name="dynamic-feed"
                size={30}
                color={Colors.primary700}
              />
              <Text style={styles.emptyTitle}>Nada por aqui ainda</Text>
              <Text style={styles.emptyText}>Não há publicações que correspondam aos filtros escolhidos.</Text>
            </View>}
            {hasMorePosts && !loading && !refreshing ? (
              <Pressable onPress={() => void loadMorePosts()} disabled={loadingMore} style={styles.loadMoreButton}>
                {loadingMore ? <ActivityIndicator size="small" color={Colors.primary700} /> : null}
                <Text style={styles.loadMoreText}>{loadingMore ? "Carregando mais publicações..." : "Carregar mais publicações"}</Text>
              </Pressable>
            ) : null}
          </>
        )}
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  keyboardContainer: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    backgroundColor: Colors.appCanvas,
  },
  page: {
    flex: 1,
    backgroundColor: Colors.appCanvas,
  },
  content: {
    padding: 18,
    paddingBottom: 48,
    gap: 13,
  },
  flex: {
    flex: 1,
    minWidth: 0,
  },
  center: {
    flex: 1,
    padding: 28,
    alignItems: "center",
    justifyContent: "center",
    gap: 11,
  },
  centerTitle: {
    fontFamily: Fonts.bodyBold,
    fontSize: 18,
    color: Colors.ink,
    textAlign: "center",
  },
  centerText: {
    fontFamily: Fonts.body,
    fontSize: 12,
    lineHeight: 18,
    color: Colors.muted,
    textAlign: "center",
  },
  primaryButton: {
    marginTop: 5,
    minHeight: 42,
    justifyContent: "center",
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: Colors.primary700,
  },
  primaryButtonText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 11,
    color: Colors.white,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  eyebrow: {
    fontFamily: Fonts.bodyBold,
    fontSize: 9,
    letterSpacing: 1.1,
    color: Colors.primary700,
  },
  title: {
    marginTop: 2,
    fontFamily: Fonts.brand,
    fontSize: 30,
    lineHeight: 39,
    color: Colors.inkStrong,
  },
  onlineRow: {
    marginTop: 4,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  onlineText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10,
    color: Colors.primary700,
  },
  searchShell: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.slate200,
    borderRadius: 16,
    paddingHorizontal: 14,
  },
  searchShellActive: {
    borderColor: Colors.primary200,
  },
  searchInput: {
    minWidth: 0,
    paddingVertical: 0,
    flex: 1,
    minHeight: 48,
    fontFamily: Fonts.body,
    fontSize: 13,
    color: Colors.ink,
  },
  navScroller: {
    gap: 7,
    paddingRight: 8,
  },
  navChip: {
    minHeight: 38,
    paddingHorizontal: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.slate200,
    backgroundColor: Colors.white,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  navChipActive: {
    borderColor: Colors.appNavigationActive,
    backgroundColor: Colors.appNavigationActive,
  },
  navChipText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10,
    color: Colors.slate600,
  },
  navChipTextActive: {
    color: Colors.white,
  },
  sectionHeader: {
    marginTop: 4,
  },
  sectionTitle: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 18,
    color: Colors.ink,
  },
  sectionSubtitle: {
    marginTop: 2,
    fontFamily: Fonts.body,
    fontSize: 11,
    lineHeight: 16,
    color: Colors.muted,
  },
  roleScroller: {
    gap: 8,
    paddingRight: 8,
  },
  roleCard: {
    width: 142,
    minHeight: 110,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.slate200,
    backgroundColor: Colors.white,
  },
  roleCardActive: {
    borderColor: Colors.primary200,
    backgroundColor: Colors.primary50,
  },
  roleIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.primary50,
  },
  roleLabel: {
    marginTop: 8,
    fontFamily: Fonts.bodyBold,
    fontSize: 12,
    color: Colors.ink,
  },
  roleLabelActive: {
    color: Colors.primary700,
  },
  roleHelper: {
    marginTop: 2,
    fontFamily: Fonts.body,
    fontSize: 9,
    lineHeight: 13,
    color: Colors.muted,
  },
  featuredCard: {
    gap: 8,
    padding: 15,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.slate200,
    borderLeftWidth: 4,
    borderLeftColor: Colors.accent,
    backgroundColor: Colors.white,
  },
  featuredBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: Colors.accent50,
  },
  featuredBadgeText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 8,
    letterSpacing: 0.6,
    color: Colors.accent800,
  },
  featuredTitle: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 18,
    lineHeight: 23,
    color: Colors.ink,
  },
  featuredText: {
    fontFamily: Fonts.body,
    fontSize: 11,
    lineHeight: 17,
    color: Colors.slate600,
  },
  featuredMeta: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 9,
    color: Colors.muted,
  },
  horizontalCards: {
    gap: 9,
    paddingRight: 8,
  },
  opportunityCard: {
    width: 210,
    minHeight: 150,
    gap: 7,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.slate200,
    backgroundColor: Colors.white,
  },
  opportunityIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.secondary50,
  },
  opportunityOrg: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 9,
    color: Colors.secondary600,
  },
  opportunityTitle: {
    fontFamily: Fonts.bodyBold,
    fontSize: 12,
    lineHeight: 17,
    color: Colors.ink,
  },
  opportunityMeta: {
    marginTop: "auto",
    fontFamily: Fonts.body,
    fontSize: 9,
    lineHeight: 13,
    color: Colors.muted,
  },
  personCard: {
    width: 160,
    minHeight: 174,
    alignItems: "center",
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.slate200,
    backgroundColor: Colors.white,
  },
  personLink: {
    width: "100%",
    alignItems: "center",
  },
  personAvatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.primary50,
  },
  personAvatarImage: {
    width: 54,
    height: 54,
  },
  personAvatarText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 13,
    color: Colors.primary700,
  },
  personName: {
    marginTop: 8,
    fontFamily: Fonts.bodyBold,
    fontSize: 11,
    color: Colors.ink,
  },
  personUser: {
    marginTop: 2,
    fontFamily: Fonts.body,
    fontSize: 9,
    color: Colors.muted,
  },
  personFollow: {
    marginTop: 10,
    minHeight: 33,
    minWidth: 78,
    paddingHorizontal: 10,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 10,
    backgroundColor: Colors.primary700,
  },
  personFollowing: {
    borderWidth: 1,
    borderColor: Colors.primary200,
    backgroundColor: Colors.primary50,
  },
  personFollowText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 9,
    color: Colors.white,
  },
  personFollowingText: {
    color: Colors.primary700,
  },
  feedHeader: {
    marginTop: 5,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  filterScroller: {
    gap: 7,
    paddingRight: 8,
  },
  filterChip: {
    minHeight: 34,
    paddingHorizontal: 10,
    justifyContent: "center",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.slate200,
    backgroundColor: Colors.white,
  },
  filterChipActive: {
    borderColor: Colors.primary700,
    backgroundColor: Colors.primary700,
  },
  filterChipPersonal: {
    borderStyle: "dashed",
  },
  filterText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 9,
    color: Colors.slate600,
  },
  filterTextActive: {
    color: Colors.white,
  },
  sortScroller: {
    gap: 7,
    paddingRight: 8,
  },
  sortChip: {
    minHeight: 31,
    paddingHorizontal: 9,
    borderRadius: 999,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: Colors.appSurfaceSubtle,
  },
  sortChipActive: {
    backgroundColor: Colors.primary50,
  },
  sortText: {
    fontFamily: Fonts.body,
    fontSize: 9,
    color: Colors.slate500,
  },
  sortTextActive: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.primary700,
  },
  inlineError: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 7,
    padding: 10,
    borderRadius: 12,
    backgroundColor: Colors.dangerSoft,
  },
  inlineErrorText: {
    flex: 1,
    fontFamily: Fonts.body,
    fontSize: 10,
    lineHeight: 15,
    color: Colors.danger,
  },
  empty: {
    minHeight: 150,
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    padding: 18,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.slate200,
    backgroundColor: Colors.white,
  },
  emptyTitle: {
    fontFamily: Fonts.bodyBold,
    fontSize: 13,
    color: Colors.ink,
  },
  emptyText: {
    fontFamily: Fonts.body,
    fontSize: 10,
    lineHeight: 15,
    color: Colors.muted,
    textAlign: "center",
  },
  loadMoreButton: {
    alignSelf: "center",
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.primary200,
    backgroundColor: Colors.white,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    justifyContent: "center",
  },
  loadMoreText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.primary700,
  },
  adminNavChip: {
    borderColor: Colors.primary200,
    backgroundColor: Colors.primary50,
  },
  adminNavText: {
    color: Colors.primary700,
  },
});
