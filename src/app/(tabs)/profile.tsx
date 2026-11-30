import type { ScrollViewInstance, TextInputInstance, ViewInstance } from "react-native";
import { useKeyboardScroll } from "@/hooks/useKeyboardScroll";
import AccountRepresentationsPanel from "@/components/profileForms/AccountRepresentationsPanel";
import CongHeroCard from "@/components/ui/CongHeroCard";
import { Colors } from "@/constants/Colors";
import { Fonts } from "@/constants/Fonts";
import { useAuthentication } from "@/hooks/useAuthentication";
import { buildDefaultAvatarUrl } from "@/utils/avatar";
import {
  checkUsernameAvailability,
  updateAccount,
} from "@/services/accountService";
import { ApiError } from "@/services/api";
import {
  listCollaborationProfiles,
  type CollaborationProfile,
} from "@/services/collaborationProfileService";
import * as SecureStore from "expo-secure-store";
import MaterialIcons from "@/components/ui/CongIcon";
import { router } from "expo-router";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  StyleSheet,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const PRONOUN_OPTIONS = [
  "ele/dele",
  "ela/dela",
  "elu/delu",
] as const;

const USERNAME_PATTERN = /^[A-Za-z0-9._]+$/;

type PronounPreset = (typeof PRONOUN_OPTIONS)[number];
type PronounSelection = PronounPreset | "custom" | "skip";

type UsernameState =
  | "idle"
  | "checking"
  | "available"
  | "unavailable"
  | "error";

interface ProfileDraft {
  name: string;
  displayName: string;
  username: string;
  bio: string;
  pronounSelection: PronounSelection;
  customPronouns: string;
}

const ROLE_LABELS: Record<string, string> = {
  developer: "Desenvolvimento",
  designer: "Design",
  translator: "Tradução e acessibilidade",
  volunteer: "Voluntariado",
};

const REPRESENTATION_LABELS: Record<string, string> = {
  ngo: "Representa ONG",
  company: "Representa empresa",
};


type AvatarPreference = {
  mode: "account" | "photo" | "generated" | "initials";
  uri?: string;
  seed?: string;
};

type DetailRow = {
  label: string;
  value: string;
};

const EXPERIENCE_LABELS: Record<string, string> = {
  beginner: "Iniciante",
  intermediate: "Intermediário",
  advanced: "Avançado",
};

const FREQUENCY_LABELS: Record<string, string> = {
  punctual: "Pontual",
  monthly: "Mensal",
  weekly: "Semanal",
  flexible: "Flexível",
};

const OPPORTUNITY_LABELS: Record<string, string> = {
  recurring: "Oportunidades recorrentes",
  punctual: "Oportunidades pontuais",
  both: "Pontuais e recorrentes",
};

function formatList(value: unknown): string {
  if (!Array.isArray(value) || value.length === 0) return "Não informado";
  return value.map(String).join(", ");
}

function profileDetails(profile: CollaborationProfile): DetailRow[] {
  const data = profile.profileData as Record<string, any>;

  if (profile.role === "developer") {
    return [
      { label: "Tecnologias", value: formatList(data.technologies) },
      { label: "Nível de experiência", value: EXPERIENCE_LABELS[data.experienceLevel] ?? data.experienceLevel ?? "Não informado" },
      { label: "Portfólio", value: data.portfolioUrl || "Não informado" },
    ];
  }

  if (profile.role === "designer") {
    return [
      { label: "Especialidades", value: formatList(data.specialties) },
      { label: "Ferramentas", value: formatList(data.tools) },
      { label: "Portfólio", value: data.portfolioUrl || "Não informado" },
    ];
  }

  if (profile.role === "translator") {
    return [
      { label: "Idiomas", value: formatList(data.languages) },
      { label: "Acessibilidade", value: formatList(data.accessibilitySkills) },
      { label: "Observações", value: data.notes || "Não informado" },
    ];
  }

  return [
    { label: "Áreas de interesse", value: formatList(data.interestAreas) },
    { label: "Causas", value: formatList(data.causes) },
    { label: "Disponibilidade", value: data.availability || "Não informado" },
    {
      label: "Localização",
      value: data.location
        ? `${data.location.city || "Cidade não informada"}/${data.location.state || "--"} · raio de ${data.location.radiusKm ?? 0} km${data.location.remote ? " · aceita remoto" : ""}`
        : "Não informado",
    },
    { label: "Dias disponíveis", value: formatList(data.availabilityDetails?.days) },
    { label: "Períodos", value: formatList(data.availabilityDetails?.periods) },
    { label: "Frequência", value: FREQUENCY_LABELS[data.availabilityDetails?.frequency] ?? data.availabilityDetails?.frequency ?? "Não informado" },
    { label: "Preferência de oportunidade", value: OPPORTUNITY_LABELS[data.opportunityPreference] ?? data.opportunityPreference ?? "Não informado" },
  ];
}

async function readAvatarPreference(key: string): Promise<AvatarPreference | null> {
  const raw = Platform.OS === "web"
    ? localStorage.getItem(key)
    : await SecureStore.getItemAsync(key);

  if (!raw) return null;

  try {
    return JSON.parse(raw) as AvatarPreference;
  } catch {
    return null;
  }
}

async function writeAvatarPreference(key: string, value: AvatarPreference): Promise<void> {
  const raw = JSON.stringify(value);

  if (Platform.OS === "web") {
    localStorage.setItem(key, raw);
    return;
  }

  await SecureStore.setItemAsync(key, raw);
}


function normalizeUsername(value: string): string {
  return value
    .trim()
    .replace(/^@+/, "")
    .toLowerCase();
}

function isPresetPronoun(value: string | null): value is PronounPreset {
  return PRONOUN_OPTIONS.some((option) => option === value);
}

function initials(value: string): string {
  return value
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "C";
}

// Dados da conta, perfis de colaboração e foto de perfil.
export default function Profile() {
  const scrollRef = useRef<ScrollViewInstance>(null);
  const { onInputFocus, onScroll } = useKeyboardScroll(scrollRef);
  const {
    account,
    user,
    restore,
    signOut,
  } = useAuthentication();

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<ProfileDraft | null>(null);
  const [usernameState, setUsernameState] =
    useState<UsernameState>("idle");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [collaborationProfiles, setCollaborationProfiles] = useState<CollaborationProfile[]>([]);
  const [profilesLoading, setProfilesLoading] = useState(false);
  const [profilesError, setProfilesError] = useState("");
  const [avatarPreference, setAvatarPreference] = useState<AvatarPreference>({ mode: "account" });
  const [avatarMenuOpen, setAvatarMenuOpen] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);

  const persistedUsername = normalizeUsername(
    account?.username ?? "",
  );
  const currentUsername = normalizeUsername(
    draft?.username ?? "",
  );

  const usernameChanged =
    editing && currentUsername !== persistedUsername;

  const usernameFormatValid =
    currentUsername.length >= 3 &&
    currentUsername.length <= 30 &&
    USERNAME_PATTERN.test(currentUsername);

  useEffect(() => {
    if (!account?.id) {
      setCollaborationProfiles([]);
      setAvatarPreference({ mode: "account" });
      return;
    }

    let active = true;
    const avatarKey = `cong.profile.avatar.${account.id}.v1`;

    setProfilesLoading(true);
    setProfilesError("");

    void Promise.all([
      listCollaborationProfiles(),
      readAvatarPreference(avatarKey),
    ])
      .then(([profiles, avatar]) => {
        if (!active) return;
        setCollaborationProfiles(profiles);
        setAvatarPreference(avatar ?? { mode: "account" });
      })
      .catch(() => {
        if (!active) return;
        setProfilesError("Não foi possível carregar todos os perfis de participação.");
      })
      .finally(() => {
        if (active) setProfilesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [account?.id]);

  useEffect(() => {
    if (
      !editing ||
      !usernameChanged ||
      !usernameFormatValid
    ) {
      setUsernameState("idle");
      return;
    }

    let active = true;

    setUsernameState("checking");

    const timeout = setTimeout(async () => {
      try {
        const available = await checkUsernameAvailability(
          currentUsername,
        );

        if (!active) {
          return;
        }

        setUsernameState(
          available ? "available" : "unavailable",
        );
      } catch {
        if (active) {
          setUsernameState("error");
        }
      }
    }, 450);

    return () => {
      active = false;
      clearTimeout(timeout);
    };
  }, [
    currentUsername,
    editing,
    usernameChanged,
    usernameFormatValid,
  ]);

  const participation = useMemo(() => {
    if (!account) {
      return [];
    }

    return [
      ...account.onboardingRoles.map(
        (role) => ROLE_LABELS[role] ?? role,
      ),
      ...account.onboardingRepresentations.map(
        (representation) =>
          REPRESENTATION_LABELS[representation] ?? representation,
      ),
    ];
  }, [account]);

  if (!account) {
    return (
      <SafeAreaView style={styles.page}>
        <View style={styles.centerState}>
          <MaterialIcons
            name="person-outline"
            size={42}
            color={Colors.primary}
          />
          <Text style={styles.centerTitle}>
            Carregando seu perfil...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const displayedName =
    account.displayName || account.name;

  const email =
    account.authentication?.email || user?.email || "";

  const memberSince = new Date(
    account.createdAt,
  ).toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
  });

  // Prepara os dados para edição.
  function startEditing() {
    if (!account) {
      return;
    }

    const currentPronouns = account.pronouns;
    const preset = isPresetPronoun(currentPronouns);

    const pronounSelection: PronounSelection = !currentPronouns
      ? "skip"
      : preset
        ? currentPronouns
        : "custom";

    setDraft({
      name: account.name,
      displayName: account.displayName || account.name,
      username: account.username || "",
      bio: account.bio || "",
      pronounSelection,
      customPronouns:
        currentPronouns && !preset
          ? currentPronouns
          : "",
    });

    setUsernameState("idle");
    setMessage("");
    setErrorMessage("");
    setEditing(true);
  }

  function cancelEditing() {
    setDraft(null);
    setUsernameState("idle");
    setErrorMessage("");
    setEditing(false);
  }

  function updateDraft<K extends keyof ProfileDraft>(
    field: K,
    value: ProfileDraft[K],
  ) {
    setDraft((current) =>
      current
        ? {
          ...current,
          [field]: value,
        }
        : current,
    );

    setMessage("");
    setErrorMessage("");
  }

  // Salva as alterações do perfil.
  async function handleSave() {
    if (!draft || saving) {
      return;
    }

    const name = draft.name.trim();
    const displayName = draft.displayName.trim();
    const username = normalizeUsername(draft.username);
    const bio = draft.bio.trim();

    const pronouns =
      draft.pronounSelection === "skip"
        ? null
        : draft.pronounSelection === "custom"
          ? draft.customPronouns.trim()
          : draft.pronounSelection;

    if (name.length < 2 || name.length > 100) {
      setErrorMessage(
        "O nome completo precisa ter entre 2 e 100 caracteres.",
      );
      return;
    }

    if (!displayName || displayName.length > 60) {
      setErrorMessage(
        "O nome de exibição precisa ter entre 1 e 60 caracteres.",
      );
      return;
    }

    if (!usernameFormatValid) {
      setErrorMessage(
        "O @ precisa ter de 3 a 30 caracteres e usar apenas letras, números, ponto ou underline.",
      );
      return;
    }

    if (
      draft.pronounSelection === "custom" &&
      (!pronouns || pronouns.length > 60)
    ) {
      setErrorMessage(
        "Informe seus pronomes usando no máximo 60 caracteres.",
      );
      return;
    }

    if (bio.length > 300) {
      setErrorMessage(
        "A bio pode ter no máximo 300 caracteres.",
      );
      return;
    }

    if (usernameChanged) {
      if (usernameState === "checking") {
        setErrorMessage(
          "Aguarde a verificação do novo @.",
        );
        return;
      }

      if (usernameState === "unavailable") {
        setErrorMessage(
          "Esse @ já está sendo usado.",
        );
        return;
      }

      if (usernameState !== "available") {
        setErrorMessage(
          "Não foi possível confirmar a disponibilidade do @.",
        );
        return;
      }
    }

    setSaving(true);
    setErrorMessage("");
    setMessage("");

    try {
      await updateAccount({
        name,
        displayName,
        username,
        pronouns,
        bio: bio || null,
      });

      await restore(false);

      setDraft(null);
      setEditing(false);
      setUsernameState("idle");
      setMessage("Perfil atualizado com sucesso.");
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 409) {
          setErrorMessage(
            "Esse @ já está sendo usado. Escolha outro.",
          );
        } else if (error.status === 0) {
          setErrorMessage(
            "Não foi possível conectar ao servidor.",
          );
        } else {
          setErrorMessage(
            error.message ||
            "Não foi possível atualizar seu perfil.",
          );
        }
      } else {
        setErrorMessage(
          "Não foi possível atualizar seu perfil.",
        );
      }
    } finally {
      setSaving(false);
    }
  }

  const avatarUri = (() => {
    if (avatarPreference.mode === "photo" && avatarPreference.uri) {
      return avatarPreference.uri;
    }

    if (avatarPreference.mode === "generated") {
      return buildDefaultAvatarUrl(account);
    }

    if (avatarPreference.mode === "initials") {
      return null;
    }

    return account.avatarPath || buildDefaultAvatarUrl(account);
  })();

  async function saveAvatarPreference(value: AvatarPreference) {
    if (!account) return;

    setAvatarPreference(value);
    await writeAvatarPreference(`cong.profile.avatar.${account.id}.v1`, value);
  }

  // Escolhe uma imagem da galeria ou câmera.
  async function chooseAvatarPhoto(source: "library" | "camera") {
    if (!account || avatarBusy) return;

    setAvatarBusy(true);

    try {
      const ImagePicker = await import("expo-image-picker");

      const permission = source === "camera"
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "Permissão necessária",
          source === "camera"
            ? "Autorize a câmera para tirar uma foto de perfil."
            : "Autorize o acesso às fotos para escolher uma imagem de perfil.",
        );
        return;
      }

      const result = source === "camera"
        ? await ImagePicker.launchCameraAsync({
          mediaTypes: ["images"],
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.85,
        })
        : await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.85,
        });

      if (result.canceled || !result.assets?.[0]?.uri) return;

      let uri = result.assets[0].uri;

      if (Platform.OS !== "web") {
        const { File, Paths } = await import("expo-file-system");
        const sourceFile = new File(uri);
        const extension = sourceFile.extension || ".jpg";
        const destination = new File(
          Paths.document,
          `cong-avatar-${account.id}-${Date.now()}${extension}`,
        );
        await sourceFile.copy(destination, { overwrite: true });
        uri = destination.uri;
      }

      await saveAvatarPreference({ mode: "photo", uri });
      setAvatarMenuOpen(false);
      setMessage("Foto de perfil atualizada neste dispositivo.");
    } catch {
      Alert.alert("Não foi possível alterar a foto", "Tente novamente ou use um avatar gerado.");
    } finally {
      setAvatarBusy(false);
    }
  }

  // Gera um avatar a partir dos dados do perfil.
  async function generateAvatar() {
    if (!account || avatarBusy) return;

    setAvatarBusy(true);

    try {
      const seed = account.username?.trim() || account.name.trim() || account.id;
      await saveAvatarPreference({ mode: "generated", seed });
      setAvatarMenuOpen(false);
      setMessage("Avatar padrão da CONG aplicado ao seu perfil.");
    } finally {
      setAvatarBusy(false);
    }
  }

  async function useInitialsAvatar() {
    await saveAvatarPreference({ mode: "initials" });
    setAvatarMenuOpen(false);
    setMessage("O perfil agora usa suas iniciais.");
  }

  async function restoreAccountAvatar() {
    await saveAvatarPreference({ mode: "account" });
    setAvatarMenuOpen(false);
    setMessage("Avatar restaurado para o padrão da conta.");
  }

  function confirmSignOut() {
    Alert.alert(
      "Sair da CONG",
      "Deseja encerrar sua sessão neste dispositivo?",
      [
        {
          text: "Cancelar",
          style: "cancel",
        },
        {
          text: "Sair",
          style: "destructive",
          onPress: () => {
            void handleSignOut();
          },
        },
      ],
    );
  }

  // Encerra a sessão atual.
  async function handleSignOut() {
    await signOut();
    router.replace("/login/Login");
  }

  return (
    <SafeAreaView style={styles.page}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          ref={scrollRef}
          onScroll={onScroll}
          scrollEventThrottle={16}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <CongHeroCard
            eyebrow="SUA CONTA NA CONG"
            title="Seu perfil conta"
            highlight="a sua história."
            description="Atualize sua identidade, perfis de colaboração e a forma como você aparece para a comunidade."
            icon="person"
            compact
            accessory={
              <Pressable
                style={({ pressed }) => [styles.editButton, pressed && styles.pressed]}
                onPress={editing ? cancelEditing : startEditing}
                accessibilityRole="button"
              >
                <MaterialIcons name={editing ? "close" : "edit"} size={18} color={Colors.primaryDark} />
                <Text style={styles.editButtonText}>{editing ? "Cancelar" : "Editar"}</Text>
              </Pressable>
            }
          />

          <View style={styles.identityCard}>
            <Pressable
              style={styles.avatarButton}
              onPress={() => setAvatarMenuOpen((current) => !current)}
              accessibilityRole="button"
              accessibilityLabel="Alterar foto ou avatar"
            >
              <View style={styles.avatar}>
                {avatarUri ? (
                  <Image
                    source={{ uri: avatarUri }}
                    style={styles.avatarImage}
                    resizeMode="cover"
                  />
                ) : (
                  <Text style={styles.avatarInitials}>
                    {initials(displayedName)}
                  </Text>
                )}
              </View>
              <View style={styles.avatarEditBadge}>
                <MaterialIcons name="photo-camera" size={14} color={Colors.white} />
              </View>
            </Pressable>

            <View style={styles.identityText}>
              <Text style={styles.displayName}>
                {displayedName}
              </Text>

              <Text style={styles.username}>
                {account.username
                  ? `@${account.username}`
                  : "Sem nome de usuário"}
              </Text>

              <Text style={styles.pronouns}>
                {account.pronouns ||
                  "Pronomes não informados"}
              </Text>
            </View>
          </View>

          {avatarMenuOpen && (
            <View style={styles.avatarMenu}>
              <View style={styles.avatarMenuHeader}>
                <View>
                  <Text style={styles.sectionTitle}>Foto e avatar</Text>
                  <Text style={styles.avatarMenuSubtitle}>Escolha como quer aparecer na CONG.</Text>
                </View>
                {avatarBusy ? <ActivityIndicator color={Colors.primary} /> : null}
              </View>

              <View style={styles.avatarActions}>
                <AvatarAction
                  icon="photo-library"
                  label="Escolher foto"
                  helper="Galeria do aparelho"
                  onPress={() => void chooseAvatarPhoto("library")}
                  disabled={avatarBusy}
                />
                <AvatarAction
                  icon="photo-camera"
                  label="Tirar foto"
                  helper="Usar a câmera"
                  onPress={() => void chooseAvatarPhoto("camera")}
                  disabled={avatarBusy}
                />
                <AvatarAction
                  icon="auto-awesome"
                  label="Usar avatar padrão"
                  helper="Mesmo avatar gerado usado no WEB"
                  onPress={() => void generateAvatar()}
                  disabled={avatarBusy}
                />
                <AvatarAction
                  icon="badge"
                  label="Usar iniciais"
                  helper={initials(displayedName)}
                  onPress={() => void useInitialsAvatar()}
                  disabled={avatarBusy}
                />
              </View>

              <Pressable
                onPress={() => void restoreAccountAvatar()}
                style={styles.avatarRestoreButton}
                disabled={avatarBusy}
              >
                <MaterialIcons name="restart-alt" size={18} color={Colors.primaryDark} />
                <Text style={styles.avatarRestoreText}>Restaurar padrão da conta</Text>
              </Pressable>
            </View>
          )}

          {!!message && (
            <View style={styles.successBox}>
              <MaterialIcons
                name="check-circle"
                size={19}
                color={Colors.successStrong}
              />
              <Text style={styles.successText}>
                {message}
              </Text>
            </View>
          )}

          {!!errorMessage && (
            <View style={styles.errorBox}>
              <MaterialIcons
                name="error-outline"
                size={19}
                color={Colors.error}
              />
              <Text style={styles.errorText}>
                {errorMessage}
              </Text>
            </View>
          )}

          {editing && draft ? (
            <View style={styles.formCard}>
              <Text style={styles.sectionTitle}>
                Editar informações
              </Text>

              <ProfileField
                onInputFocus={onInputFocus}
                label="Nome completo"
                value={draft.name}
                onChangeText={(value) =>
                  updateDraft("name", value)
                }
                placeholder="Seu nome completo"
                icon="badge"
              />

              <ProfileField
                onInputFocus={onInputFocus}
                label="Nome de exibição"
                value={draft.displayName}
                onChangeText={(value) =>
                  updateDraft("displayName", value)
                }
                placeholder="Como você quer aparecer"
                icon="person-outline"
              />

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>
                  Nome de usuário
                </Text>

                <View style={styles.inputShell}>
                  <MaterialIcons
                    name="alternate-email"
                    size={19}
                    color={Colors.primary}
                  />
                  <TextInput
                    onFocus={onInputFocus}
                    multiline={false}
                    textAlignVertical="center"
                    style={styles.input}
                    value={draft.username}
                    onChangeText={(value) =>
                      updateDraft("username", value)
                    }
                    placeholder="seu.usuario"
                    placeholderTextColor={Colors.slate500}
                    autoCapitalize="none"
                    autoCorrect={false}
                    maxLength={31}
                  />
                </View>

                {usernameChanged && usernameFormatValid && (
                  <Text
                    style={[
                      styles.helper,
                      usernameState === "available" &&
                      styles.helperSuccess,
                      usernameState === "unavailable" &&
                      styles.helperError,
                    ]}
                  >
                    {usernameState === "checking"
                      ? "Verificando disponibilidade..."
                      : usernameState === "available"
                        ? "Esse @ está disponível."
                        : usernameState === "unavailable"
                          ? "Esse @ já está em uso."
                          : usernameState === "error"
                            ? "Não foi possível verificar o @."
                            : ""}
                  </Text>
                )}
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>
                  Pronomes
                </Text>

                <View style={styles.chipsWrap}>
                  {PRONOUN_OPTIONS.map((option) => (
                    <ChoiceChip
                      key={option}
                      label={
                        option === "ele/dele"
                          ? "Ele/dele"
                          : option === "ela/dela"
                            ? "Ela/dela"
                            : "Elu/delu"
                      }
                      selected={
                        draft.pronounSelection === option
                      }
                      onPress={() =>
                        updateDraft(
                          "pronounSelection",
                          option,
                        )
                      }
                    />
                  ))}

                  <ChoiceChip
                    label="Outro"
                    selected={
                      draft.pronounSelection === "custom"
                    }
                    onPress={() =>
                      updateDraft(
                        "pronounSelection",
                        "custom",
                      )
                    }
                  />

                  <ChoiceChip
                    label="Prefiro não informar"
                    selected={
                      draft.pronounSelection === "skip"
                    }
                    onPress={() =>
                      updateDraft(
                        "pronounSelection",
                        "skip",
                      )
                    }
                  />
                </View>

                {draft.pronounSelection === "custom" && (
                  <View style={styles.inputShell}>
                    <MaterialIcons
                      name="chat-bubble-outline"
                      size={19}
                      color={Colors.primary}
                    />
                    <TextInput
                      onFocus={onInputFocus}
                      multiline={false}
                      textAlignVertical="center"
                      style={styles.input}
                      value={draft.customPronouns}
                      onChangeText={(value) =>
                        updateDraft("customPronouns", value)
                      }
                      placeholder="Informe seus pronomes"
                      placeholderTextColor={Colors.slate500}
                      maxLength={60}
                    />
                  </View>
                )}
              </View>

              <View style={styles.fieldGroup}>
                <View style={styles.labelRow}>
                  <Text style={styles.label}>
                    Bio
                  </Text>
                  <Text style={styles.counter}>
                    {draft.bio.length}/300
                  </Text>
                </View>

                <TextInput
                  onFocus={onInputFocus}
                  style={styles.bioInput}
                  value={draft.bio}
                  onChangeText={(value) =>
                    updateDraft("bio", value)
                  }
                  placeholder="Conte um pouco sobre você e como quer colaborar."
                  placeholderTextColor={Colors.slate500}
                  multiline
                  textAlignVertical="top"
                  maxLength={300}
                />
              </View>

              <View style={styles.readOnlyBox}>
                <MaterialIcons
                  name="mail-outline"
                  size={20}
                  color={Colors.primary}
                />
                <View style={styles.readOnlyText}>
                  <Text style={styles.readOnlyLabel}>
                    E-mail da conta
                  </Text>
                  <Text style={styles.readOnlyValue}>
                    {email}
                  </Text>
                </View>
                <MaterialIcons
                  name="lock-outline"
                  size={18}
                  color={Colors.slate500}
                />
              </View>

              <Pressable
                style={({ pressed }) => [
                  styles.saveButton,
                  pressed && styles.pressed,
                  saving && styles.disabled,
                ]}
                onPress={() => void handleSave()}
                disabled={saving}
                accessibilityRole="button"
              >
                <MaterialIcons
                  name="save"
                  size={20}
                  color={Colors.white}
                />
                <Text style={styles.saveButtonText}>
                  {saving
                    ? "Salvando..."
                    : "Salvar alterações"}
                </Text>
              </Pressable>
            </View>
          ) : (
            <>
              <View style={styles.infoCard}>
                <Text style={styles.sectionTitle}>
                  Sobre você
                </Text>
                <Text
                  style={
                    account.bio
                      ? styles.bio
                      : styles.emptyText
                  }
                >
                  {account.bio ||
                    "Você ainda não adicionou uma bio. Toque em Editar para completar seu perfil."}
                </Text>
              </View>

              <View style={styles.infoCard}>
                <Text style={styles.sectionTitle}>
                  Sua participação
                </Text>

                {participation.length > 0 ? (
                  <View style={styles.chipsWrap}>
                    {participation.map((item) => (
                      <View
                        key={item}
                        style={styles.infoChip}
                      >
                        <Text style={styles.infoChipText}>
                          {item}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : (
                  <Text style={styles.emptyText}>
                    Nenhuma forma de participação configurada.
                  </Text>
                )}
              </View>

              <View style={styles.infoCard}>
                <AccountRepresentationsPanel />
              </View>

              <View style={styles.infoCard}>
                <View style={styles.sectionHeaderRow}>
                  <View style={styles.flex}>
                    <Text style={styles.sectionTitle}>Perfis de participação</Text>
                    <Text style={styles.sectionDescription}>
                      Todos os detalhes configurados para cada função aparecem com nomes legíveis.
                    </Text>
                  </View>
                  {profilesLoading ? <ActivityIndicator size="small" color={Colors.primary} /> : null}
                </View>

                {!!profilesError && <Text style={styles.profileErrorText}>{profilesError}</Text>}

                {!profilesLoading && !profilesError && collaborationProfiles.length === 0 ? (
                  <Text style={styles.emptyText}>Nenhum perfil detalhado foi encontrado.</Text>
                ) : null}

                {collaborationProfiles.map((profile) => (
                  <View key={profile.id} style={styles.collaborationCard}>
                    <View style={styles.collaborationHeader}>
                      <View style={styles.collaborationIcon}>
                        <MaterialIcons
                          name={
                            profile.role === "developer"
                              ? "code"
                              : profile.role === "designer"
                                ? "palette"
                                : profile.role === "translator"
                                  ? "translate"
                                  : "volunteer-activism"
                          }
                          size={20}
                          color={Colors.primaryDark}
                        />
                      </View>
                      <View style={styles.flex}>
                        <Text style={styles.collaborationTitle}>
                          {ROLE_LABELS[profile.role] ?? profile.role}
                        </Text>
                        <Text style={styles.collaborationSubtitle}>Perfil de colaboração</Text>
                      </View>
                      <View style={[styles.statusBadge, profile.isActive && styles.statusBadgeActive]}>
                        <Text style={[styles.statusBadgeText, profile.isActive && styles.statusBadgeTextActive]}>
                          {profile.isActive ? "Ativo" : "Disponível"}
                        </Text>
                      </View>
                    </View>

                    {profileDetails(profile).map((detail) => (
                      <View key={`${profile.id}-${detail.label}`} style={styles.detailRow}>
                        <Text style={styles.detailLabel}>{detail.label}</Text>
                        <Text style={styles.detailValue}>{detail.value}</Text>
                      </View>
                    ))}
                  </View>
                ))}
              </View>

              <View style={styles.infoCard}>
                <Text style={styles.sectionTitle}>
                  Conta
                </Text>

                <FactRow
                  icon="mail-outline"
                  label="E-mail"
                  value={email}
                />
                <FactRow
                  icon="verified-user"
                  label="Verificação"
                  value={
                    account.authentication?.emailVerified
                      ? "E-mail confirmado"
                      : "Confirmação pendente"
                  }
                />
                <FactRow
                  icon="calendar-today"
                  label="Membro desde"
                  value={memberSince}
                />
              </View>
            </>
          )}

          <Pressable
            style={({ pressed }) => [
              styles.logoutButton,
              pressed && styles.pressed,
            ]}
            onPress={confirmSignOut}
            accessibilityRole="button"
          >
            <MaterialIcons
              name="logout"
              size={20}
              color={Colors.error}
            />
            <Text style={styles.logoutText}>
              Sair da conta
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function ProfileField({
  label,
  value,
  onChangeText,
  placeholder,
  icon,
  onInputFocus,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  icon: "badge" | "person-outline";
  onInputFocus?: () => void;
}) {
  return (
    <View style={styles.fieldGroup}>
      <Text style={styles.label}>
        {label}
      </Text>
      <View style={styles.inputShell}>
        <MaterialIcons
          name={icon}
          size={19}
          color={Colors.primary}
        />
        <TextInput
          onFocus={onInputFocus}
          multiline={false}
          textAlignVertical="center"
          style={styles.input}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={Colors.slate500}
          maxFontSizeMultiplier={1.25}
          autoCorrect={false}
        />
      </View>
    </View>
  );
}

function ChoiceChip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.choiceChip,
        selected && styles.choiceChipSelected,
        pressed && styles.pressed,
      ]}
      onPress={onPress}
      accessibilityRole="button"
    >
      <Text
        style={[
          styles.choiceChipText,
          selected && styles.choiceChipTextSelected,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function AvatarAction({
  icon,
  label,
  helper,
  onPress,
  disabled,
}: {
  icon: string;
  label: string;
  helper: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.avatarAction,
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <View style={styles.avatarActionIcon}>
        <MaterialIcons name={icon} size={19} color={Colors.primaryDark} />
      </View>
      <View style={styles.flex}>
        <Text style={styles.avatarActionLabel}>{label}</Text>
        <Text style={styles.avatarActionHelper}>{helper}</Text>
      </View>
      <MaterialIcons name="chevron-right" size={20} color={Colors.slate400} />
    </Pressable>
  );
}

function FactRow({
  icon,
  label,
  value,
}: {
  icon: "mail-outline" | "verified-user" | "calendar-today";
  label: string;
  value: string;
}) {
  return (
    <View style={styles.factRow}>
      <View style={styles.factIcon}>
        <MaterialIcons
          name={icon}
          size={19}
          color={Colors.primary}
        />
      </View>
      <View style={styles.factText}>
        <Text style={styles.factLabel}>
          {label}
        </Text>
        <Text style={styles.factValue}>
          {value}
        </Text>
      </View>
    </View>
  );
}


const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  page: {
    flex: 1,
    backgroundColor: Colors.appCanvas,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 42,
    gap: 16,
  },
  centerState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    padding: 24,
  },
  centerTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: Fonts.md,
    color: Colors.ink,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
  },
  eyebrow: {
    fontFamily: Fonts.bodyBold,
    fontSize: Fonts.xs,
    letterSpacing: 1.2,
    color: Colors.secondary600,
  },
  title: {
    marginTop: 3,
    fontFamily: Fonts.brand,
    fontSize: Fonts["3xl"],
    color: Colors.ink,
  },
  editButton: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.secondary200,
    backgroundColor: Colors.secondary50,
  },
  editButtonText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: Fonts.sm,
    color: Colors.secondary700,
  },
  identityCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 15,
    padding: 18,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    ...Colors.shadow.xs,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    backgroundColor: Colors.teal100,
    borderWidth: 2,
    borderColor: Colors.white,
  },
  avatarImage: {
    width: "100%",
    height: "100%",
  },
  avatarInitials: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: Fonts.xl,
    color: Colors.teal800,
  },
  avatarButton: {
    position: "relative",
  },
  avatarEditBadge: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: Colors.accent,
    borderWidth: 2,
    borderColor: Colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarMenu: {
    gap: 12,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.teal200,
    backgroundColor: Colors.teal50,
  },
  avatarMenuHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  avatarMenuSubtitle: {
    marginTop: 3,
    fontFamily: Fonts.body,
    fontSize: Fonts.xs,
    color: Colors.muted,
  },
  avatarActions: {
    gap: 8,
  },
  avatarAction: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  avatarActionIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.accent50,
  },
  avatarActionLabel: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: Fonts.sm,
    color: Colors.ink,
  },
  avatarActionHelper: {
    marginTop: 2,
    fontFamily: Fonts.body,
    fontSize: Fonts.xs,
    color: Colors.muted,
  },
  avatarRestoreButton: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  avatarRestoreText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: Fonts.xs,
    color: Colors.teal800,
  },
  identityText: {
    flex: 1,
    minWidth: 0,
  },
  displayName: {
    fontFamily: Fonts.bodyBold,
    fontSize: Fonts.xl,
    color: Colors.ink,
  },
  username: {
    marginTop: 3,
    fontFamily: Fonts.bodySemiBold,
    fontSize: Fonts.sm,
    color: Colors.purple600,
  },
  pronouns: {
    marginTop: 4,
    fontFamily: Fonts.body,
    fontSize: Fonts.sm,
    color: Colors.muted,
  },
  successBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
    padding: 13,
    borderRadius: 13,
    backgroundColor: Colors.successSoft,
  },
  successText: {
    flex: 1,
    fontFamily: Fonts.bodyMedium,
    fontSize: Fonts.sm,
    lineHeight: 20,
    color: Colors.successStrong,
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
    padding: 13,
    borderRadius: 13,
    backgroundColor: Colors.errorSoft,
  },
  errorText: {
    flex: 1,
    fontFamily: Fonts.bodyMedium,
    fontSize: Fonts.sm,
    lineHeight: 20,
    color: Colors.errorStrong,
  },
  formCard: {
    gap: 15,
    padding: 18,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  infoCard: {
    gap: 12,
    padding: 18,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  sectionTitle: {
    fontFamily: Fonts.bodyBold,
    fontSize: Fonts.lg,
    color: Colors.ink,
  },
  bio: {
    fontFamily: Fonts.body,
    fontSize: Fonts.md,
    lineHeight: 23,
    color: Colors.ink,
  },
  emptyText: {
    fontFamily: Fonts.body,
    fontSize: Fonts.sm,
    lineHeight: 21,
    color: Colors.muted,
  },
  fieldGroup: {
    gap: 7,
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  label: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: Fonts.sm,
    color: Colors.ink,
  },
  counter: {
    fontFamily: Fonts.body,
    fontSize: Fonts.xs,
    color: Colors.slate500,
  },
  inputShell: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    paddingHorizontal: 13,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: Colors.borderMedium,
    backgroundColor: Colors.paperWarm,
  },
  input: {
    minWidth: 0,
    flex: 1,
    paddingVertical: 0,
    fontFamily: Fonts.body,
    fontSize: Fonts.md,
    color: Colors.ink,
  },
  bioInput: {
    minHeight: 108,
    paddingHorizontal: 13,
    paddingVertical: 12,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: Colors.borderMedium,
    backgroundColor: Colors.paperWarm,
    fontFamily: Fonts.body,
    fontSize: Fonts.md,
    lineHeight: 22,
    color: Colors.ink,
  },
  helper: {
    fontFamily: Fonts.body,
    fontSize: Fonts.xs,
    color: Colors.muted,
  },
  helperSuccess: {
    color: Colors.successStrong,
  },
  helperError: {
    color: Colors.error,
  },
  chipsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  choiceChip: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.borderMedium,
    backgroundColor: Colors.white,
  },
  choiceChipSelected: {
    borderColor: Colors.purple300,
    backgroundColor: Colors.purple100,
  },
  choiceChipText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: Fonts.sm,
    color: Colors.muted,
  },
  choiceChipTextSelected: {
    fontFamily: Fonts.bodySemiBold,
    color: Colors.purple700,
  },
  infoChip: {
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: Colors.accent50,
  },
  infoChipText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: Fonts.xs,
    color: Colors.accent800,
  },
  readOnlyBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 13,
    borderRadius: 13,
    backgroundColor: Colors.surfaceMuted,
  },
  readOnlyText: {
    flex: 1,
  },
  readOnlyLabel: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: Fonts.xs,
    color: Colors.muted,
  },
  readOnlyValue: {
    marginTop: 2,
    fontFamily: Fonts.body,
    fontSize: Fonts.sm,
    color: Colors.ink,
  },
  saveButton: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 18,
    borderRadius: 14,
    backgroundColor: Colors.accent,
    ...Colors.shadow.accent,
  },
  saveButtonText: {
    fontFamily: Fonts.bodyBold,
    fontSize: Fonts.md,
    color: Colors.navy900,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  sectionDescription: {
    marginTop: 4,
    fontFamily: Fonts.body,
    fontSize: Fonts.xs,
    lineHeight: 18,
    color: Colors.muted,
  },
  profileErrorText: {
    fontFamily: Fonts.bodyMedium,
    fontSize: Fonts.sm,
    color: Colors.errorStrong,
  },
  collaborationCard: {
    marginTop: 12,
    padding: 14,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.slate50,
  },
  collaborationHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 10,
  },
  collaborationIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.secondary50,
  },
  collaborationTitle: {
    fontFamily: Fonts.bodyBold,
    fontSize: Fonts.md,
    color: Colors.ink,
  },
  collaborationSubtitle: {
    marginTop: 1,
    fontFamily: Fonts.body,
    fontSize: Fonts.xs,
    color: Colors.muted,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: Colors.slate100,
  },
  statusBadgeActive: {
    backgroundColor: Colors.successSoft,
  },
  statusBadgeText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10,
    color: Colors.slate600,
  },
  statusBadgeTextActive: {
    color: Colors.successStrong,
  },
  detailRow: {
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.slate200,
  },
  detailLabel: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: Fonts.xs,
    color: Colors.slate600,
  },
  detailValue: {
    marginTop: 3,
    fontFamily: Fonts.body,
    fontSize: Fonts.sm,
    lineHeight: 19,
    color: Colors.ink,
  },
  factRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  factIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.purple100,
  },
  factText: {
    flex: 1,
  },
  factLabel: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: Fonts.xs,
    color: Colors.muted,
  },
  factValue: {
    marginTop: 2,
    fontFamily: Fonts.bodyMedium,
    fontSize: Fonts.sm,
    color: Colors.ink,
  },
  logoutButton: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.errorSoft,
    backgroundColor: Colors.white,
  },
  logoutText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: Fonts.md,
    color: Colors.error,
  },
  pressed: {
    opacity: 0.76,
  },
  disabled: {
    opacity: 0.55,
  },
});
