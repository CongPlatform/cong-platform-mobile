import InstitutionRepresentationForm, {
  type RepresentationDraft,
} from "@/components/profileForms/InstitutionRepresentationForm";
import OrganizationRepresentationSearch from "@/components/profileForms/OrganizationRepresentationSearch";
import { Colors } from "@/constants/Colors";
import { Fonts } from "@/constants/Fonts";
import type { OnboardingRepresentation } from "@/services/onboardingService";
import {
  cancelMyRepresentationRequest,
  createMyRepresentation,
  getMyRepresentations,
  type MyRepresentation,
} from "@/services/representationService";
import MaterialIcons from "@/components/ui/CongIcon";
import { useCallback, useMemo, useState } from "react";
import { useFocusEffect } from "expo-router";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

type AddMode = "choose" | "search" | "create";

const TYPE_META: Record<
  OnboardingRepresentation,
  { label: string; description: string; icon: string }
> = {
  ngo: {
    label: "ONG ou projeto social",
    description: "Organizações sociais, coletivos e iniciativas de impacto.",
    icon: "business",
  },
  company: {
    label: "Empresa apoiadora",
    description: "Empresas que apoiam, patrocinam ou colaboram com iniciativas.",
    icon: "business-center",
  },
};

function emptyDraft(): RepresentationDraft {
  return {
    name: "",
    legalName: "",
    cnpj: "",
    email: "",
    phone: "",
    description: "",
    cep: "",
    street: "",
    district: "",
    number: "",
    complement: "",
    city: "",
    state: "",
    initiativeKind: "formal",
    areas: [],
    supportTypes: [],
  };
}

function statusLabel(status: MyRepresentation["status"]) {
  if (status === "active") return "Vínculo ativo";
  if (status === "pending") return "Solicitação pendente";
  return "Vínculo suspenso";
}

function statusTone(status: MyRepresentation["status"]) {
  if (status === "active") {
    return {
      backgroundColor: Colors.secondary50,
      borderColor: Colors.secondary200,
      color: Colors.secondary600,
    };
  }
  if (status === "pending") {
    return {
      backgroundColor: Colors.primary50,
      borderColor: Colors.primary200,
      color: Colors.primary700,
    };
  }
  return {
    backgroundColor: Colors.slate100,
    borderColor: Colors.slate200,
    color: Colors.slate600,
  };
}

// Vínculos institucionais associados à conta.
export default function AccountRepresentationsPanel() {
  const [representations, setRepresentations] = useState<MyRepresentation[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [selectedType, setSelectedType] = useState<OnboardingRepresentation | null>(null);
  const [mode, setMode] = useState<AddMode>("choose");
  const [draft, setDraft] = useState<RepresentationDraft>(() => emptyDraft());
  const [saving, setSaving] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Consulta os vínculos da conta.
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setRepresentations(await getMyRepresentations());
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível carregar seus vínculos institucionais.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void load();
  }, [load]));

  const activeCount = useMemo(
    () => representations.filter((item) => item.status === "active").length,
    [representations],
  );

  function resetAddFlow() {
    setSelectedType(null);
    setMode("choose");
    setDraft(emptyDraft());
    setError("");
  }

  function closeAddFlow() {
    setAddOpen(false);
    resetAddFlow();
  }

  function chooseType(type: OnboardingRepresentation) {
    setSelectedType(type);
    setMode("choose");
    setDraft(emptyDraft());
    setError("");
    setMessage("");
  }

  async function handleCreated() {
    if (!selectedType || saving) return;
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const representation = await createMyRepresentation({
        organizationType: selectedType,
        name: draft.name.trim(),
        legalName: draft.legalName.trim() || undefined,
        cnpj: draft.cnpj.trim() || undefined,
        email: draft.email.trim(),
        phone: draft.phone.trim(),
        description: draft.description.trim(),
        cep: draft.cep.trim(),
        street: draft.street.trim(),
        district: draft.district.trim(),
        number: draft.number.trim(),
        complement: draft.complement.trim() || undefined,
        city: draft.city.trim(),
        state: draft.state.trim(),
        initiativeKind: selectedType === "company" ? "formal" : draft.initiativeKind,
        areas: draft.areas,
        supportTypes: selectedType === "company" ? draft.supportTypes : [],
      });
      setRepresentations((current) => [
        ...current.filter((item) => item.id !== representation.id),
        representation,
      ]);
      setMessage(`${representation.organizationName} foi vinculada à sua conta.`);
      closeAddFlow();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível cadastrar esta instituição.",
      );
    } finally {
      setSaving(false);
    }
  }

  // Cancela uma solicitação ainda pendente.
  async function handleCancel(item: MyRepresentation) {
    if (item.status !== "pending" || cancellingId) return;

    Alert.alert(
      "Cancelar solicitação?",
      `A solicitação de vínculo com ${item.organizationName} será removida.`,
      [
        { text: "Manter", style: "cancel" },
        {
          text: "Cancelar solicitação",
          style: "destructive",
          onPress: () => {
            void (async () => {
              setCancellingId(item.id);
              setError("");
              setMessage("");
              try {
                await cancelMyRepresentationRequest(item.id);
                setRepresentations((current) =>
                  current.filter((representation) => representation.id !== item.id),
                );
                setExpandedId(null);
                setMessage("Solicitação de vínculo cancelada.");
              } catch (cause) {
                setError(
                  cause instanceof Error
                    ? cause.message
                    : "Não foi possível cancelar a solicitação.",
                );
              } finally {
                setCancellingId(null);
              }
            })();
          },
        },
      ],
    );
  }

  function handleRequested(representation: MyRepresentation) {
    setRepresentations((current) => [
      ...current.filter((item) => item.id !== representation.id),
      representation,
    ]);
    setMessage(`Solicitação enviada para ${representation.organizationName}.`);
    closeAddFlow();
  }

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <View style={styles.flex}>
          <Text style={styles.title}>Representações institucionais</Text>
          <Text style={styles.description}>
            Vincule-se a uma ONG/empresa já cadastrada ou cadastre uma nova instituição, como no WEB.
          </Text>
        </View>
        <View style={styles.countBadge}>
          <Text style={styles.countValue}>{activeCount}</Text>
          <Text style={styles.countLabel}>ativos</Text>
        </View>
      </View>

      <Pressable
        onPress={() => {
          if (addOpen) closeAddFlow();
          else {
            setAddOpen(true);
            resetAddFlow();
          }
        }}
        style={styles.addButton}
      >
        <MaterialIcons name={addOpen ? "close" : "add-business"} size={18} color={Colors.white} />
        <Text style={styles.addButtonText}>
          {addOpen ? "Fechar" : "Adicionar representação"}
        </Text>
      </Pressable>

      {error ? (
        <View style={styles.feedbackError}>
          <MaterialIcons name="error-outline" size={18} color={Colors.danger} />
          <Text style={styles.feedbackErrorText}>{error}</Text>
        </View>
      ) : null}

      {message ? (
        <View style={styles.feedbackSuccess}>
          <MaterialIcons name="check-circle-outline" size={18} color={Colors.secondary600} />
          <Text style={styles.feedbackSuccessText}>{message}</Text>
        </View>
      ) : null}

      {addOpen ? (
        <View style={styles.addPanel}>
          {!selectedType ? (
            <>
              <Text style={styles.panelEyebrow}>NOVA REPRESENTAÇÃO</Text>
              <Text style={styles.panelTitle}>Que tipo de instituição você representa?</Text>
              {(Object.keys(TYPE_META) as OnboardingRepresentation[]).map((type) => {
                const meta = TYPE_META[type];
                return (
                  <Pressable
                    key={type}
                    onPress={() => chooseType(type)}
                    style={styles.typeOption}
                  >
                    <View style={styles.typeIcon}>
                      <MaterialIcons name={meta.icon} size={21} color={Colors.primary700} />
                    </View>
                    <View style={styles.flex}>
                      <Text style={styles.typeTitle}>{meta.label}</Text>
                      <Text style={styles.typeDescription}>{meta.description}</Text>
                    </View>
                    <MaterialIcons name="chevron-right" size={21} color={Colors.slate400} />
                  </Pressable>
                );
              })}
            </>
          ) : mode === "choose" ? (
            <>
              <Pressable onPress={() => setSelectedType(null)} style={styles.backLink}>
                <MaterialIcons name="arrow-back" size={16} color={Colors.primary700} />
                <Text style={styles.backLinkText}>Trocar tipo</Text>
              </Pressable>
              <Text style={styles.panelEyebrow}>NOVA REPRESENTAÇÃO</Text>
              <Text style={styles.panelTitle}>{TYPE_META[selectedType].label}</Text>

              <Pressable onPress={() => setMode("search")} style={styles.modeOption}>
                <View style={styles.modeIcon}>
                  <MaterialIcons name="search" size={21} color={Colors.primary700} />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.typeTitle}>Vincular instituição existente</Text>
                  <Text style={styles.typeDescription}>
                    Procure pelo nome e envie uma solicitação para a organização aprovar.
                  </Text>
                </View>
                <MaterialIcons name="chevron-right" size={21} color={Colors.slate400} />
              </Pressable>

              <Pressable onPress={() => setMode("create")} style={styles.modeOption}>
                <View style={styles.modeIcon}>
                  <MaterialIcons name="add-business" size={21} color={Colors.primary700} />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.typeTitle}>Cadastrar nova instituição</Text>
                  <Text style={styles.typeDescription}>
                    Use somente quando a ONG/empresa ainda não estiver cadastrada na CONG.
                  </Text>
                </View>
                <MaterialIcons name="chevron-right" size={21} color={Colors.slate400} />
              </Pressable>
            </>
          ) : mode === "search" ? (
            <OrganizationRepresentationSearch
              type={selectedType}
              saving={saving}
              onBack={() => setMode("choose")}
              onRequested={handleRequested}
              onError={setError}
            />
          ) : (
            <InstitutionRepresentationForm
              type={selectedType}
              draft={draft}
              saving={saving}
              submitLabel="Cadastrar instituição"
              onBack={() => setMode("choose")}
              onChange={(field, value) => {
                setDraft((current) => ({ ...current, [field]: value }));
                setError("");
              }}
              onSubmit={handleCreated}
            />
          )}
        </View>
      ) : null}

      {loading ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator color={Colors.primary700} />
          <Text style={styles.loadingText}>Carregando vínculos...</Text>
        </View>
      ) : representations.length === 0 ? (
        <View style={styles.empty}>
          <MaterialIcons name="domain-disabled" size={28} color={Colors.primary700} />
          <Text style={styles.emptyTitle}>Nenhum vínculo institucional</Text>
          <Text style={styles.emptyText}>
            Solicitações, ONGs representadas e empresas apoiadoras aparecerão aqui.
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {representations.map((item) => {
            const expanded = expandedId === item.id;
            const tone = statusTone(item.status);
            return (
              <View key={item.id} style={styles.card}>
                <Pressable
                  onPress={() => setExpandedId(expanded ? null : item.id)}
                  style={styles.cardHeader}
                >
                  <View style={styles.cardIcon}>
                    <MaterialIcons
                      name={item.organizationType === "company" ? "business-center" : "business"}
                      size={20}
                      color={Colors.primary700}
                    />
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.cardEyebrow}>
                      {item.organizationType === "company" ? "EMPRESA APOIADORA" : "ONG / PROJETO SOCIAL"}
                    </Text>
                    <Text style={styles.cardTitle}>{item.organizationName}</Text>
                    <Text style={styles.cardRole}>{item.roleName}</Text>
                  </View>
                  <View
                    style={[
                      styles.status,
                      {
                        backgroundColor: tone.backgroundColor,
                        borderColor: tone.borderColor,
                      },
                    ]}
                  >
                    <Text style={[styles.statusText, { color: tone.color }]}>
                      {statusLabel(item.status)}
                    </Text>
                  </View>
                  <MaterialIcons
                    name={expanded ? "expand-less" : "expand-more"}
                    size={20}
                    color={Colors.slate500}
                  />
                </Pressable>

                {expanded ? (
                  <View style={styles.cardDetails}>
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Tipo de vínculo</Text>
                      <Text style={styles.detailValue}>{item.roleName}</Text>
                    </View>
                    {item.roleCode ? (
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Código</Text>
                        <Text style={styles.detailValue}>{item.roleCode}</Text>
                      </View>
                    ) : null}
                    {item.status === "pending" ? (
                      <>
                        <View style={styles.pendingInfo}>
                          <MaterialIcons name="schedule" size={18} color={Colors.primary700} />
                          <Text style={styles.pendingText}>
                            A organização ainda precisa aprovar sua solicitação. O administrador verá este pedido em Rotina → Gestão da instituição → Solicitações e membros.
                          </Text>
                        </View>
                        <Pressable
                          disabled={Boolean(cancellingId)}
                          onPress={() => void handleCancel(item)}
                          style={styles.cancelButton}
                        >
                          {cancellingId === item.id ? (
                            <ActivityIndicator size="small" color={Colors.danger} />
                          ) : (
                            <MaterialIcons name="link-off" size={16} color={Colors.danger} />
                          )}
                          <Text style={styles.cancelText}>Cancelar solicitação</Text>
                        </Pressable>
                      </>
                    ) : null}
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 11,
  },
  flex: {
    flex: 1,
    minWidth: 0,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  title: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 16,
    color: Colors.ink,
    fontWeight: "800",
  },
  description: {
    marginTop: 3,
    fontFamily: Fonts.body,
    fontSize: 10,
    lineHeight: 15,
    color: Colors.muted,
  },
  countBadge: {
    minWidth: 48,
    alignItems: "center",
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: Colors.primary50,
  },
  countValue: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 14,
    color: Colors.primary700,
    fontWeight: "900",
  },
  countLabel: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 7,
    color: Colors.primary700,
  },
  addButton: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: Colors.primary700,
  },
  addButtonText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 10,
    color: Colors.white,
  },
  feedbackError: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 7,
    padding: 10,
    borderRadius: 12,
    backgroundColor: Colors.dangerSoft,
  },
  feedbackErrorText: {
    flex: 1,
    fontFamily: Fonts.body,
    fontSize: 10,
    lineHeight: 15,
    color: Colors.danger,
  },
  feedbackSuccess: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 7,
    padding: 10,
    borderRadius: 12,
    backgroundColor: Colors.secondary50,
  },
  feedbackSuccessText: {
    flex: 1,
    fontFamily: Fonts.body,
    fontSize: 10,
    lineHeight: 15,
    color: Colors.secondary700 ?? Colors.secondary600,
  },
  addPanel: {
    gap: 10,
    padding: 13,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.appSurfaceSubtle,
  },
  panelEyebrow: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 8,
    letterSpacing: 0.9,
    color: Colors.primary700,
    fontWeight: "800",
  },
  panelTitle: {
    fontFamily: Fonts.brand,
    fontSize: 20,
    color: Colors.ink,
  },
  typeOption: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  modeOption: {
    minHeight: 78,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  typeIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.primary50,
  },
  modeIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.primary50,
  },
  typeTitle: {
    fontFamily: Fonts.bodyBold,
    fontSize: 11,
    color: Colors.ink,
  },
  typeDescription: {
    marginTop: 2,
    fontFamily: Fonts.body,
    fontSize: 9,
    lineHeight: 14,
    color: Colors.muted,
  },
  backLink: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    minHeight: 34,
  },
  backLinkText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 9,
    color: Colors.primary700,
  },
  loadingRow: {
    minHeight: 70,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  loadingText: {
    fontFamily: Fonts.body,
    fontSize: 10,
    color: Colors.muted,
  },
  empty: {
    alignItems: "center",
    gap: 5,
    padding: 18,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  emptyTitle: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 12,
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
  list: {
    gap: 8,
  },
  card: {
    borderRadius: 15,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    overflow: "hidden",
  },
  cardHeader: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 11,
  },
  cardIcon: {
    width: 39,
    height: 39,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.primary50,
  },
  cardEyebrow: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 7,
    letterSpacing: 0.7,
    color: Colors.primary700,
    fontWeight: "800",
  },
  cardTitle: {
    marginTop: 2,
    fontFamily: Fonts.bodyBold,
    fontSize: 11,
    color: Colors.ink,
  },
  cardRole: {
    marginTop: 2,
    fontFamily: Fonts.body,
    fontSize: 9,
    color: Colors.muted,
  },
  status: {
    maxWidth: 92,
    paddingHorizontal: 7,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 7,
    textAlign: "center",
  },
  cardDetails: {
    gap: 8,
    paddingHorizontal: 12,
    paddingBottom: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  detailRow: {
    paddingTop: 9,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  detailLabel: {
    fontFamily: Fonts.body,
    fontSize: 9,
    color: Colors.muted,
  },
  detailValue: {
    fontFamily: Fonts.bodyBold,
    fontSize: 9,
    color: Colors.ink,
  },
  pendingInfo: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 7,
    padding: 9,
    borderRadius: 11,
    backgroundColor: Colors.primary50,
  },
  pendingText: {
    flex: 1,
    fontFamily: Fonts.body,
    fontSize: 9,
    lineHeight: 14,
    color: Colors.slate600,
  },
  cancelButton: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    minHeight: 35,
  },
  cancelText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 9,
    color: Colors.danger,
  },
});
