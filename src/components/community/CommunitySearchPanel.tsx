import { Colors } from "@/constants/Colors";
import { Fonts } from "@/constants/Fonts";
import {
  searchCommunity,
  type CommunitySearchResult,
} from "@/services/communityApiService";
import MaterialIcons from "@/components/ui/CongIcon";
import { Image } from "expo-image";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

interface Props {
  query: string;
  visible: boolean;
  onSelect: (result: CommunitySearchResult) => void;
}

const TYPE_LABELS: Record<CommunitySearchResult["type"], string> = {
  post: "Publicações",
  user: "Pessoas",
  organization: "Organizações",
  event: "Eventos",
};

function iconFor(result: CommunitySearchResult) {
  if (result.type === "user") return "person-outline";
  if (result.type === "organization") return "business";
  if (result.type === "event") return "event";
  if (result.meta?.toLowerCase().includes("projeto")) return "account-tree";
  if (result.meta?.toLowerCase().includes("recurso")) return "inventory-2";
  return "article";
}

function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "CO";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}

// Resultados de busca em pessoas, posts e eventos.
export default function CommunitySearchPanel({ query, visible, onSelect }: Props) {
  const normalized = query.trim();
  const [results, setResults] = useState<CommunitySearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible || normalized.length < 2) {
      setResults([]);
      setError(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      setLoading(true);
      setError(null);
      void searchCommunity(normalized)
        .then((payload) => {
          if (!cancelled) setResults(payload.results);
        })
        .catch((cause) => {
          if (!cancelled) {
            setResults([]);
            setError(
              cause instanceof Error
                ? cause.message
                : "Não foi possível pesquisar na comunidade.",
            );
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 320);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [normalized, visible]);

  if (!visible) return null;

  return (
    <View style={styles.panel}>
      {normalized.length < 2 ? (
        <View style={styles.hint}>
          <View style={styles.stateIcon}>
            <MaterialIcons name="search" size={20} color={Colors.primary700} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.stateTitle}>Pesquise na Comunidade</Text>
            <Text style={styles.stateText}>
              Digite ao menos 2 caracteres para procurar pessoas, organizações,
              publicações, projetos e eventos.
            </Text>
          </View>
        </View>
      ) : loading ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color={Colors.primary700} />
          <Text style={styles.stateText}>Buscando...</Text>
        </View>
      ) : error ? (
        <Text style={styles.errorText}>{error}</Text>
      ) : results.length === 0 ? (
        <Text style={styles.stateText}>
          Nenhum resultado encontrado para “{normalized}”.
        </Text>
      ) : (
        <View style={styles.results}>
          {(["user", "organization", "post", "event"] as CommunitySearchResult["type"][]).map((type) => {
            const group = results.filter((result) => result.type === type);
            if (!group.length) return null;
            return (
              <View key={type}>
                <Text style={styles.groupLabel}>{TYPE_LABELS[type]}</Text>
                {group.map((result) => (
                  <Pressable
                    key={`${result.type}:${result.id}`}
                    accessibilityRole="button"
                    onPress={() => onSelect(result)}
                    style={({ pressed }) => [styles.result, pressed && styles.resultPressed]}
                  >
                    <View style={styles.resultIcon}>
                      {result.avatarUrl ? (
                        <Image source={{ uri: result.avatarUrl }} style={styles.avatar} contentFit="cover" />
                      ) : result.type === "user" || result.type === "organization" ? (
                        <Text style={styles.initials}>{initials(result.title)}</Text>
                      ) : (
                        <MaterialIcons name={iconFor(result)} size={20} color={Colors.primary700} />
                      )}
                    </View>
                    <View style={styles.flex}>
                      <Text numberOfLines={1} style={styles.resultTitle}>{result.title}</Text>
                      {result.subtitle ? <Text numberOfLines={2} style={styles.resultSubtitle}>{result.subtitle}</Text> : null}
                    </View>
                    {result.meta ? <Text numberOfLines={1} style={styles.meta}>{result.meta}</Text> : null}
                    <MaterialIcons name="chevron-right" size={20} color={Colors.slate400} />
                  </Pressable>
                ))}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    marginTop: -6,
    marginBottom: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.slate200,
    backgroundColor: Colors.white,
    padding: 10,
  },
  flex: {
    flex: 1,
  },
  hint: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: 8,
  },
  stateIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: Colors.primary50,
    alignItems: "center",
    justifyContent: "center",
  },
  stateTitle: {
    fontFamily: Fonts.bodyBold,
    fontSize: 12,
    color: Colors.ink,
  },
  stateText: {
    fontFamily: Fonts.body,
    fontSize: 11,
    lineHeight: 16,
    color: Colors.muted,
  },
  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    padding: 10,
  },
  errorText: {
    fontFamily: Fonts.body,
    fontSize: 11,
    lineHeight: 16,
    color: Colors.danger,
    padding: 10,
  },
  results: {
    gap: 2,
  },
  groupLabel: {
    marginTop: 7,
    marginBottom: 4,
    paddingHorizontal: 7,
    fontFamily: Fonts.bodyBold,
    fontSize: 9,
    letterSpacing: 0.8,
    color: Colors.slate500,
    textTransform: "uppercase",
  },
  result: {
    minHeight: 58,
    borderRadius: 12,
    padding: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  resultPressed: {
    backgroundColor: Colors.appSurfaceSubtle,
  },
  resultIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.primary50,
  },
  avatar: {
    width: 40,
    height: 40,
  },
  initials: {
    fontFamily: Fonts.bodyBold,
    color: Colors.primary700,
    fontSize: 11,
  },
  resultTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.ink,
  },
  resultSubtitle: {
    marginTop: 2,
    fontFamily: Fonts.body,
    fontSize: 10,
    color: Colors.muted,
  },
  meta: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 9,
    color: Colors.primary700,
  },
});
