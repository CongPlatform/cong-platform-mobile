import { Colors } from "@/constants/Colors";
import { Fonts } from "@/constants/Fonts";
import type { OnboardingRepresentation } from "@/services/onboardingService";
import {
  requestMyRepresentation,
  searchRepresentationOrganizations,
  type MyRepresentation,
  type OrganizationSearchResult,
} from "@/services/representationService";
import MaterialIcons from "@/components/ui/CongIcon";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

interface Props {
  type: OnboardingRepresentation;
  saving: boolean;
  onBack: () => void;
  onRequested: (representation: MyRepresentation) => void;
  onError: (message: string) => void;
}

function formatLocation(item: OrganizationSearchResult): string {
  return [item.city, item.state].filter(Boolean).join(" / ") || "Localização não informada";
}

function statusLabel(status: OrganizationSearchResult["membershipStatus"]): string {
  if (status === "active") return "Já vinculado";
  if (status === "pending") return "Solicitação enviada";
  if (status === "suspended") return "Vínculo suspenso";
  return "Solicitar vínculo";
}

// Busca de organizações para solicitar vínculo.
export default function OrganizationRepresentationSearch({
  type,
  saving,
  onBack,
  onRequested,
  onError,
}: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<OrganizationSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [requestingId, setRequestingId] = useState<string | null>(null);
  const [searchedQuery, setSearchedQuery] = useState("");
  const requestRef = useRef(0);

  // Pesquisa organizações cadastradas.
  async function search(rawQuery = query) {
    const normalized = rawQuery.trim();
    if (normalized.length < 2) {
      setResults([]);
      setSearchedQuery("");
      return;
    }

    const requestId = ++requestRef.current;
    setSearching(true);
    onError("");

    try {
      const next = await searchRepresentationOrganizations(type, normalized);
      if (requestId !== requestRef.current) return;
      setResults(next);
      setSearchedQuery(normalized);
    } catch (error) {
      if (requestId !== requestRef.current) return;
      setResults([]);
      setSearchedQuery(normalized);
      onError(
        error instanceof Error
          ? error.message
          : "Não foi possível pesquisar instituições agora.",
      );
    } finally {
      if (requestId === requestRef.current) setSearching(false);
    }
  }

  useEffect(() => {
    const normalized = query.trim();
    if (normalized.length < 2) {
      requestRef.current += 1;
      setSearching(false);
      setResults([]);
      setSearchedQuery("");
      return;
    }

    const timer = setTimeout(() => {
      void search(normalized);
    }, 350);

    return () => clearTimeout(timer);
  }, [query, type]);

  // Solicita o vínculo com a organização.
  async function request(item: OrganizationSearchResult) {
    if (saving || requestingId || item.membershipStatus) return;
    setRequestingId(item.id);
    onError("");

    try {
      const representation = await requestMyRepresentation(item.id);
      onRequested(representation);
    } catch (error) {
      onError(
        error instanceof Error
          ? error.message
          : "Não foi possível solicitar o vínculo.",
      );
    } finally {
      setRequestingId(null);
    }
  }

  return (
    <View style={styles.container}>
      <Pressable style={styles.backButton} onPress={onBack} disabled={saving}>
        <MaterialIcons name="arrow-back" size={17} color={Colors.primaryDark} />
        <Text style={styles.backText}>Voltar</Text>
      </Pressable>

      <View style={styles.heading}>
        <Text style={styles.eyebrow}>REPRESENTAÇÃO</Text>
        <Text style={styles.title}>Encontrar instituição</Text>
        <Text style={styles.description}>
          {type === "ngo"
            ? "Procure uma ONG, projeto ou iniciativa já cadastrada antes de criar uma nova."
            : "Procure a empresa já cadastrada antes de criar uma nova representação."}
        </Text>
      </View>

      <View style={styles.searchRow}>
        <View style={styles.inputShell}>
          <MaterialIcons name="search" size={20} color={Colors.muted} />
          <TextInput
            multiline={false}
            textAlignVertical="center"
            value={query}
            onChangeText={(value) => {
              setQuery(value);
              onError("");
            }}
            placeholder={type === "ngo" ? "Ex.: Alimento Para Todos" : "Ex.: Empresa apoiadora"}
            placeholderTextColor={Colors.slate400}
            style={styles.input}
            returnKeyType="search"
            onSubmitEditing={() => void search()}
          />
          {query ? (
            <Pressable onPress={() => setQuery("")}>
              <MaterialIcons name="close" size={19} color={Colors.muted} />
            </Pressable>
          ) : null}
        </View>
        <Pressable
          disabled={searching || query.trim().length < 2}
          onPress={() => void search()}
          style={[styles.searchButton, (searching || query.trim().length < 2) && styles.disabled]}
        >
          {searching ? (
            <ActivityIndicator size="small" color={Colors.white} />
          ) : (
            <MaterialIcons name="search" size={18} color={Colors.white} />
          )}
        </Pressable>
      </View>

      <View style={styles.results}>
        {results.map((item) => {
          const unavailable = Boolean(item.membershipStatus);
          const busy = requestingId === item.id;

          return (
            <View key={item.id} style={styles.card}>
              <View style={styles.cardIcon}>
                <MaterialIcons
                  name={item.organizationType === "company" ? "business-center" : "business"}
                  size={21}
                  color={Colors.primary700}
                />
              </View>

              <View style={styles.cardBody}>
                <View style={styles.cardTitleRow}>
                  <Text style={styles.cardTitle} numberOfLines={2}>{item.name}</Text>
                  {item.membershipStatus ? (
                    <View style={styles.statusBadge}>
                      <Text style={styles.statusBadgeText}>{statusLabel(item.membershipStatus)}</Text>
                    </View>
                  ) : null}
                </View>

                <Text style={styles.meta}>{formatLocation(item)}</Text>
                {item.legalName ? <Text style={styles.meta}>Razão social: {item.legalName}</Text> : null}
                {item.cnpj ? <Text style={styles.meta}>CNPJ: {item.cnpj}</Text> : null}
                {item.description ? (
                  <Text style={styles.descriptionText} numberOfLines={3}>{item.description}</Text>
                ) : null}
                {item.areas?.length ? (
                  <Text style={styles.areas} numberOfLines={2}>{item.areas.slice(0, 4).join(" · ")}</Text>
                ) : null}

                <Pressable
                  disabled={saving || busy || unavailable}
                  onPress={() => void request(item)}
                  style={[styles.requestButton, (saving || busy || unavailable) && styles.requestButtonDisabled]}
                >
                  {busy ? <ActivityIndicator size="small" color={Colors.white} /> : null}
                  <Text style={styles.requestButtonText}>{busy ? "Enviando..." : statusLabel(item.membershipStatus)}</Text>
                </Pressable>
              </View>
            </View>
          );
        })}

        {!searching && query.trim().length >= 2 && searchedQuery === query.trim() && results.length === 0 ? (
          <View style={styles.empty}>
            <MaterialIcons name="search-off" size={28} color={Colors.primary700} />
            <Text style={styles.emptyTitle}>Nenhuma instituição encontrada</Text>
            <Text style={styles.emptyText}>Volte e escolha cadastrar uma nova instituição.</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 16,
  },
  backButton: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    minHeight: 38,
  },
  backText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.primaryDark,
  },
  heading: {
    gap: 5,
  },
  eyebrow: {
    fontFamily: Fonts.bodyBold,
    fontSize: 10,
    letterSpacing: 1.1,
    color: Colors.primary700,
  },
  title: {
    fontFamily: Fonts.brand,
    fontSize: 22,
    color: Colors.ink,
  },
  description: {
    fontFamily: Fonts.body,
    fontSize: 12,
    lineHeight: 18,
    color: Colors.muted,
  },
  searchRow: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },
  inputShell: {
    flex: 1,
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: Colors.slate200,
    borderRadius: 14,
    backgroundColor: Colors.white,
  },
  input: {
    minWidth: 0,
    flex: 1,
    fontFamily: Fonts.body,
    fontSize: 13,
    color: Colors.ink,
    paddingVertical: 0,
  },
  searchButton: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.primary700,
  },
  disabled: {
    opacity: 0.55,
  },
  results: {
    gap: 10,
  },
  card: {
    flexDirection: "row",
    gap: 10,
    padding: 13,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.slate200,
    backgroundColor: Colors.white,
  },
  cardIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.primary50,
  },
  cardBody: {
    flex: 1,
    gap: 4,
  },
  cardTitleRow: {
    flexDirection: "row",
    gap: 8,
    alignItems: "flex-start",
  },
  cardTitle: {
    flex: 1,
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 13,
    color: Colors.ink,
    fontWeight: "800",
  },
  statusBadge: {
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: Colors.slate100,
  },
  statusBadgeText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 9,
    color: Colors.slate600,
  },
  meta: {
    fontFamily: Fonts.body,
    fontSize: 10,
    color: Colors.muted,
  },
  descriptionText: {
    marginTop: 3,
    fontFamily: Fonts.body,
    fontSize: 11,
    lineHeight: 16,
    color: Colors.slate600,
  },
  areas: {
    marginTop: 2,
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10,
    color: Colors.primary700,
  },
  requestButton: {
    marginTop: 8,
    minHeight: 40,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    backgroundColor: Colors.primary700,
    paddingHorizontal: 12,
  },
  requestButtonDisabled: {
    backgroundColor: Colors.slate300,
  },
  requestButtonText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 11,
    color: Colors.white,
  },
  empty: {
    alignItems: "center",
    gap: 6,
    paddingVertical: 28,
    paddingHorizontal: 18,
    borderRadius: 16,
    backgroundColor: Colors.appSurfaceSubtle,
  },
  emptyTitle: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 13,
    color: Colors.ink,
    fontWeight: "800",
  },
  emptyText: {
    fontFamily: Fonts.body,
    fontSize: 11,
    lineHeight: 16,
    textAlign: "center",
    color: Colors.muted,
  },
});
