import type { ScrollViewInstance, TextInputInstance, ViewInstance } from "react-native";
import { useKeyboardScroll } from "@/hooks/useKeyboardScroll";
import { Colors } from "@/constants/Colors";
import { Fonts } from "@/constants/Fonts";
import { useAuthentication } from "@/hooks/useAuthentication";
import { ApiError } from "@/services/api";
import { analysePasswordStrength, MIN_PASSWORD_LENGTH } from "@/utils/passwordSecurity";
import MaterialIcons from "@/components/ui/CongIcon";
import { router } from "expo-router";
import { useMemo, useRef, useState, type ComponentProps } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type RegisterStep = 1 | 2 | 3;
type ModalKind = "passwordHelp" | "conduct" | "privacy" | null;

type RegisterFormData = {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  conductAccepted: boolean;
  privacyAccepted: boolean;
};

type RegisterErrors = Partial<Record<keyof RegisterFormData, string>>;

const initialFormData: RegisterFormData = {
  fullName: "",
  email: "",
  password: "",
  confirmPassword: "",
  conductAccepted: false,
  privacyAccepted: false,
};

const STEP_TITLES: Record<RegisterStep, string> = {
  1: "Comece por aqui",
  2: "Proteja sua conta",
  3: "Só falta isso",
};

const STEP_DESCRIPTIONS: Record<RegisterStep, string> = {
  1: "Informe seus dados básicos para começar.",
  2: "Use pelo menos 10 caracteres. A CONG também avisa quando a combinação está previsível.",
  3: "Leia os documentos e confirme que está de acordo.",
};

// Cadastro em etapas com validação dos dados.
export default function Register() {
  const { signUp } = useAuthentication();
  const [step, setStep] = useState<RegisterStep>(1);
  const [formData, setFormData] = useState(initialFormData);
  const [errors, setErrors] = useState<RegisterErrors>({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [activeModal, setActiveModal] = useState<ModalKind>(null);
  const [conductOpened, setConductOpened] = useState(false);
  const [privacyOpened, setPrivacyOpened] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState("");
  const fullNameRef = useRef<TextInputInstance>(null);
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const confirmPasswordRef = useRef<TextInputInstance>(null);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const { onInputFocus, onScroll } = useKeyboardScroll(scrollRef);

  const passwordAnalysis = useMemo(
    () =>
      analysePasswordStrength(formData.password, {
        fullName: formData.fullName,
        email: formData.email,
      }),
    [formData.email, formData.fullName, formData.password],
  );

  const passwordIsValid = passwordAnalysis.isAcceptable;

  function updateField<K extends keyof RegisterFormData>(
    field: K,
    value: RegisterFormData[K],
  ) {
    setFormData((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setSubmissionError("");
  }

  // Confere os campos exigidos em cada etapa.
  function validateStep(target: RegisterStep) {
    const next: RegisterErrors = {};

    if (target === 1) {
      const name = formData.fullName.trim();
      if (name.length < 2) next.fullName = "Informe seu nome completo.";
      if (name.length > 100) next.fullName = "O nome deve ter no máximo 100 caracteres.";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
        next.email = "Digite um e-mail válido.";
      }
    }

    if (target === 2) {
      if (formData.password.length < MIN_PASSWORD_LENGTH) {
        next.password = `A senha deve ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`;
      } else if (passwordAnalysis.personalInfoDetected) {
        next.password = "Evite usar seu nome, sobrenome, usuário ou e-mail na senha.";
      } else if (!passwordIsValid) {
        next.password = "Essa senha ainda está muito fraca. Escolha uma combinação menos previsível.";
      }
      if (!formData.confirmPassword) {
        next.confirmPassword = "Confirme sua senha.";
      } else if (formData.confirmPassword !== formData.password) {
        next.confirmPassword = "As senhas precisam ser iguais.";
      }
    }

    if (target === 3) {
      if (!formData.conductAccepted) {
        next.conductAccepted = "Leia e aceite o Código de Conduta para continuar.";
      }
      if (!formData.privacyAccepted) {
        next.privacyAccepted = "Leia e aceite as informações de privacidade para continuar.";
      }
    }

    setErrors(next);
    const firstError = Object.keys(next)[0];
    const refs: Record<string, typeof fullNameRef> = {
      fullName: fullNameRef,
      email: emailRef,
      password: passwordRef,
      confirmPassword: confirmPasswordRef,
    };
    if (firstError) {
      if (refs[firstError]) {
        setTimeout(() => refs[firstError]?.current?.focus(), 80);
      } else {
        scrollRef.current?.scrollToEnd({ animated: true });
      }
    }
    return !firstError;
  }

  function openModal(kind: Exclude<ModalKind, null>) {
    if (kind === "conduct") setConductOpened(true);
    if (kind === "privacy") setPrivacyOpened(true);
    setActiveModal(kind);
  }

  // Registra a aceitação dos documentos.
  function acceptModal() {
    if (activeModal === "conduct") updateField("conductAccepted", true);
    if (activeModal === "privacy") updateField("privacyAccepted", true);
    setActiveModal(null);
  }

  // Avança ou envia o cadastro após a validação.
  async function handleContinue() {
    setSubmissionError("");

    if (step < 3) {
      if (validateStep(step)) setStep((step + 1) as RegisterStep);
      return;
    }

    if (!validateStep(3)) return;

    try {
      setIsSubmitting(true);
      const normalizedEmail = formData.email.trim().toLowerCase();

      await signUp({
        name: formData.fullName.trim(),
        email: normalizedEmail,
        password: formData.password,
      });

      router.replace({
        pathname: "/emailverification/EmailVerification",
        params: { email: normalizedEmail },
      });
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 409) {
          setSubmissionError("Já existe uma conta usando este e-mail.");
        } else if (error.status === 0) {
          setSubmissionError("Não foi possível conectar ao servidor da CONG.");
        } else if (error.status === 400) {
          setSubmissionError("Revise os dados informados e tente novamente.");
        } else {
          setSubmissionError(error.message || "Não foi possível concluir o cadastro.");
        }
      } else {
        setSubmissionError("Não foi possível criar sua conta.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  function goBack() {
    if (step > 1) {
      setErrors({});
      setSubmissionError("");
      setStep((step - 1) as RegisterStep);
      return;
    }

    if (router.canGoBack()) router.back();
    else router.replace("/login/Login");
  }

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          ref={scrollRef}
          onScroll={onScroll}
          scrollEventThrottle={16}
          automaticallyAdjustKeyboardInsets={Platform.OS === "ios"}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.topbar}>
            <Pressable onPress={goBack} style={styles.backButton} accessibilityLabel="Voltar">
              <MaterialIcons name="arrow-back" size={20} color={Colors.ink} />
              <Text style={styles.backText}>Voltar</Text>
            </Pressable>

            <Pressable onPress={() => router.replace("/login/Login")}>
              <Text style={styles.loginPrompt}>
                Já tem uma conta? <Text style={styles.loginLink}>Entrar</Text>
              </Text>
            </Pressable>
          </View>

          <View style={styles.visual}>
            <View style={styles.mascotStage}>
              <View style={styles.mascotHalo} />
              <Image
                source={require("../../../assets/images/Cong.png")}
                style={styles.mascot}
                resizeMode="contain"
              />
            </View>
            <Text style={styles.visualEyebrow}>CRIE SUA CONTA</Text>
            <Text style={styles.visualTitle}>Faça parte do bando!</Text>
            <Text style={styles.visualText}>
              Um passo de cada vez para entrar na CONG e começar a construir seu impacto.
            </Text>
          </View>

          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardBrand}>CONG</Text>
              <View style={styles.cardTitleRow}>
                <View style={styles.flex}>
                  <Text style={styles.cardEyebrow}>Cadastro</Text>
                  <Text style={styles.cardTitle}>{STEP_TITLES[step]}</Text>
                  <Text style={styles.cardDescription}>{STEP_DESCRIPTIONS[step]}</Text>
                </View>
                <View style={styles.stepCount}>
                  <Text style={styles.stepCountText}>{step} de 3</Text>
                </View>
              </View>

              <View style={styles.stepIndicator}>
                {[1, 2, 3].map((item) => (
                  <View
                    key={item}
                    style={[styles.stepLine, item <= step && styles.stepLineActive]}
                  />
                ))}
              </View>
            </View>

            {step === 1 && (
              <View style={styles.stepContent}>
                <Field
                  onFocus={onInputFocus}
                  label="Nome completo"
                  inputRef={fullNameRef}
                  icon="person-outline"
                  value={formData.fullName}
                  onChangeText={(value) => updateField("fullName", value)}
                  placeholder="Seu nome completo"
                  error={errors.fullName}
                  autoCapitalize="words"
                  autoComplete="name"
                />
                <Field
                  onFocus={onInputFocus}
                  label="E-mail"
                  inputRef={emailRef}
                  icon="mail-outline"
                  value={formData.email}
                  onChangeText={(value) => updateField("email", value)}
                  placeholder="nome@exemplo.com"
                  error={errors.email}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                />
              </View>
            )}

            {step === 2 && (
              <View style={styles.stepContent}>
                <PasswordField
                  onFocus={onInputFocus}
                  label="Senha"
                  inputRef={passwordRef}
                  value={formData.password}
                  onChangeText={(value) => updateField("password", value)}
                  visible={showPassword}
                  onToggle={() => setShowPassword((value) => !value)}
                  placeholder="Crie uma senha segura"
                  error={errors.password}
                />

                <Pressable onPress={() => openModal("passwordHelp")} style={styles.helpButton}>
                  <MaterialIcons name="help-outline" size={18} color={Colors.primary} />
                  <Text style={styles.helpButtonText}>Como criar uma senha resistente?</Text>
                </Pressable>

                <View style={styles.passwordRules}>
                  <Text style={styles.passwordRulesTitle}>Regra obrigatória</Text>
                  <PasswordRule
                    valid={formData.password.length >= MIN_PASSWORD_LENGTH}
                    label={`Pelo menos ${MIN_PASSWORD_LENGTH} caracteres`}
                  />

                  <View style={styles.strengthHeader}>
                    <Text style={styles.strengthLabel}>Resistência</Text>
                    <Text
                      style={[
                        styles.strengthValue,
                        passwordAnalysis.tier >= 2
                          ? styles.strengthValueGood
                          : styles.strengthValueWeak,
                      ]}
                    >
                      {passwordAnalysis.label}
                    </Text>
                  </View>

                  <View style={styles.strengthBars}>
                    {[1, 2, 3, 4].map((level) => (
                      <View
                        key={level}
                        style={[
                          styles.strengthBar,
                          passwordAnalysis.tier >= level &&
                          (passwordAnalysis.tier >= 2
                            ? styles.strengthBarGood
                            : styles.strengthBarWeak),
                        ]}
                      />
                    ))}
                  </View>

                  <Text
                    style={[
                      styles.strengthMessage,
                      passwordAnalysis.personalInfoDetected &&
                      styles.strengthMessageDanger,
                    ]}
                  >
                    {passwordAnalysis.message}
                  </Text>
                </View>

                <PasswordField
                  onFocus={onInputFocus}
                  label="Confirmar senha"
                  inputRef={confirmPasswordRef}
                  value={formData.confirmPassword}
                  onChangeText={(value) => updateField("confirmPassword", value)}
                  visible={showConfirmPassword}
                  onToggle={() => setShowConfirmPassword((value) => !value)}
                  placeholder="Digite a senha novamente"
                  error={errors.confirmPassword}
                />
              </View>
            )}

            {step === 3 && (
              <View style={styles.stepContent}>
                <View style={styles.acceptanceIntro}>
                  <View style={styles.acceptanceIntroIcon}>
                    <MaterialIcons name="verified-user" size={23} color={Colors.primaryDark} />
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.acceptanceIntroTitle}>Antes de criar sua conta</Text>
                    <Text style={styles.acceptanceIntroText}>
                      Leia os dois documentos. Depois de abrir cada um, você poderá confirmar que está de acordo.
                    </Text>
                  </View>
                </View>

                <DocumentAcceptance
                  label="Li e aceito o Código de Conduta."
                  opened={conductOpened}
                  accepted={formData.conductAccepted}
                  error={errors.conductAccepted}
                  onOpen={() => openModal("conduct")}
                  onToggle={() => {
                    if (!conductOpened) return openModal("conduct");
                    updateField("conductAccepted", !formData.conductAccepted);
                  }}
                />

                <DocumentAcceptance
                  label="Li e aceito as informações de privacidade."
                  opened={privacyOpened}
                  accepted={formData.privacyAccepted}
                  error={errors.privacyAccepted}
                  onOpen={() => openModal("privacy")}
                  onToggle={() => {
                    if (!privacyOpened) return openModal("privacy");
                    updateField("privacyAccepted", !formData.privacyAccepted);
                  }}
                />
              </View>
            )}

            {!!submissionError && (
              <View style={styles.submitError}>
                <MaterialIcons name="error-outline" size={19} color={Colors.error} />
                <Text style={styles.submitErrorText}>{submissionError}</Text>
              </View>
            )}

            <View style={styles.actions}>
              {step > 1 && (
                <Pressable
                  onPress={goBack}
                  disabled={isSubmitting}
                  style={[styles.secondaryButton, isSubmitting && styles.disabled]}
                >
                  <MaterialIcons name="arrow-back" size={19} color={Colors.ink} />
                  <Text style={styles.secondaryButtonText}>Voltar</Text>
                </Pressable>
              )}

              <Pressable
                onPress={() => void handleContinue()}
                disabled={isSubmitting}
                style={[styles.primaryButton, isSubmitting && styles.disabled]}
              >
                {isSubmitting ? (
                  <ActivityIndicator color={Colors.white} />
                ) : (
                  <>
                    <Text style={styles.primaryButtonText}>
                      {step < 3 ? "Continuar" : "Criar minha conta"}
                    </Text>
                    <MaterialIcons
                      name={step < 3 ? "arrow-forward" : "check"}
                      size={20}
                      color={Colors.white}
                    />
                  </>
                )}
              </Pressable>
            </View>

            <Text style={styles.bottomLogin}>
              Já tem uma conta?{" "}
              <Text style={styles.loginLink} onPress={() => router.replace("/login/Login")}>
                Entrar
              </Text>
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <InfoModal kind={activeModal} onClose={() => setActiveModal(null)} onAccept={acceptModal} />
    </SafeAreaView>
  );
}

function Field({
  label,
  icon,
  error,
  inputRef,
  ...props
}: ComponentProps<typeof TextInput> & {
  label: string;
  icon: string;
  error?: string;
  inputRef?: React.Ref<TextInputInstance>;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputWrap, !!error && styles.inputError]}>
        <MaterialIcons name={icon} size={20} color={Colors.primary} />
        <TextInput
          multiline={false}
          textAlignVertical="center"
          maxFontSizeMultiplier={1.25}
          ref={inputRef}
          {...props}
          style={styles.input}
          placeholderTextColor={Colors.slate400}
        />
      </View>
      {!!error && <Text style={styles.fieldError}>{error}</Text>}
    </View>
  );
}

// Campo de senha com opção de mostrar o texto.
function PasswordField({
  label,
  value,
  onChangeText,
  visible,
  onToggle,
  placeholder,
  error,
  inputRef,
  onFocus,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  visible: boolean;
  onToggle: () => void;
  placeholder: string;
  error?: string;
  inputRef?: React.Ref<TextInputInstance>;
  onFocus?: () => void;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputWrap, !!error && styles.inputError]}>
        <MaterialIcons name="lock-outline" size={20} color={Colors.primary} />
        <TextInput
          multiline={false}
          textAlignVertical="center"
          maxFontSizeMultiplier={1.25}
          ref={inputRef}
          onFocus={onFocus}
          style={styles.input}
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={!visible}
          placeholder={placeholder}
          placeholderTextColor={Colors.slate400}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="new-password"
        />
        <Pressable onPress={onToggle} style={styles.trailingIcon} accessibilityLabel="Mostrar ou ocultar senha">
          <MaterialIcons
            name={visible ? "visibility-off" : "visibility"}
            size={20}
            color={Colors.gray500}
          />
        </Pressable>
      </View>
      {!!error && <Text style={styles.fieldError}>{error}</Text>}
    </View>
  );
}

function PasswordRule({ valid, label }: { valid: boolean; label: string }) {
  return (
    <View style={styles.passwordRule}>
      <MaterialIcons
        name={valid ? "check-circle" : "radio-button-unchecked"}
        size={16}
        color={valid ? Colors.successStrong : Colors.gray400}
      />
      <Text style={[styles.passwordRuleText, valid && styles.passwordRuleTextValid]}>{label}</Text>
    </View>
  );
}

function DocumentAcceptance({
  label,
  opened,
  accepted,
  error,
  onOpen,
  onToggle,
}: {
  label: string;
  opened: boolean;
  accepted: boolean;
  error?: string;
  onOpen: () => void;
  onToggle: () => void;
}) {
  return (
    <View style={styles.acceptanceItem}>
      <Pressable
        style={[styles.acceptanceLabel, !opened && styles.acceptanceLocked]}
        onPress={onToggle}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: accepted, disabled: !opened }}
      >
        <View style={[styles.checkbox, accepted && styles.checkboxSelected]}>
          {accepted && <MaterialIcons name="check" size={16} color={Colors.white} />}
        </View>
        <Text style={styles.acceptanceText}>{label}</Text>
      </Pressable>

      <Pressable style={styles.documentButton} onPress={onOpen}>
        <MaterialIcons name={opened ? "check-circle" : "article"} size={17} color={opened ? Colors.successStrong : Colors.primary} />
        <Text style={styles.documentButtonText}>
          {opened ? "Reabrir documento" : "Ler documento"}
        </Text>
      </Pressable>
      {!!error && <Text style={styles.fieldError}>{error}</Text>}
    </View>
  );
}

// Exibe os textos de conduta e privacidade.
function InfoModal({
  kind,
  onClose,
  onAccept,
}: {
  kind: ModalKind;
  onClose: () => void;
  onAccept: () => void;
}) {
  if (!kind) return null;

  const title =
    kind === "passwordHelp"
      ? "Como criar uma senha resistente"
      : kind === "conduct"
        ? "Código de Conduta"
        : "Informações de privacidade";

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <View style={styles.modalHeader}>
            <View style={styles.flex}>
              <Text style={styles.modalEyebrow}>CONG</Text>
              <Text style={styles.modalTitle}>{title}</Text>
            </View>
            <Pressable style={styles.modalClose} onPress={onClose} accessibilityLabel="Fechar">
              <MaterialIcons name="close" size={21} color={Colors.ink} />
            </Pressable>
          </View>

          <ScrollView style={styles.modalScroll} contentContainerStyle={styles.modalBody} showsVerticalScrollIndicator={false}>
            {kind === "passwordHelp" && (
              <>
                <Text style={styles.modalLead}>
                  Prefira uma senha longa, exclusiva e pouco previsível. A única regra fixa é ter pelo menos 10 caracteres; não exigimos maiúscula, número ou símbolo.
                </Text>
                <View style={styles.passwordExample}>
                  <Text style={styles.passwordExampleLabel}>Uma ideia de estrutura</Text>
                  <Text style={styles.passwordExampleValue}>cachorro-verde-na-praia-2026</Text>
                  <Text style={styles.passwordExampleHint}>Não use este exemplo literalmente. Crie uma combinação própria.</Text>
                </View>
                <DocumentSection title="Alongue" text="Mais comprimento costuma ajudar mais do que substituições previsíveis como trocar letras por símbolos." />
                <DocumentSection title="Não reutilize" text="Uma senha boa perde o valor se já estiver sendo usada em outro serviço." />
                <DocumentSection title="Evite dados pessoais" text="Não use seu nome, sobrenome, usuário, e-mail, aniversário ou variações muito parecidas. A CONG verifica padrões desse tipo antes de continuar." />
              </>
            )}

            {kind === "conduct" && (
              <>
                <Text style={styles.modalLead}>
                  A CONG é um projeto colaborativo voltado a impacto social. Esperamos uma participação respeitosa, segura e construtiva.
                </Text>
                <DocumentSection title="Nosso compromisso" text="Manter um ambiente aberto e acolhedor para estudantes, desenvolvedores, designers, voluntários, ONGs e demais participantes." />
                <DocumentSection title="Comportamentos esperados" bullets={["Tratar outras pessoas com respeito.", "Ser paciente com iniciantes.", "Fazer críticas de forma construtiva.", "Aceitar opiniões diferentes e reconhecer contribuições."]} />
                <DocumentSection title="Não aceitamos" bullets={[
                  "Ataques pessoais, humilhações ou assédio.",
                  "Comentários discriminatórios.",
                  "Exposição indevida de dados pessoais.",
                  "Uso malicioso do projeto ou desrespeito aos públicos atendidos.",
                ]} />
              </>
            )}

            {kind === "privacy" && (
              <>
                <Text style={styles.modalLead}>
                  Neste cadastro inicial, a CONG utiliza somente os dados necessários para criar, identificar e proteger sua conta.
                </Text>
                <DocumentSection title="Nome" text="É usado como dado inicial da conta. No primeiro acesso, você poderá definir como prefere ser chamado na plataforma." />
                <DocumentSection title="E-mail" text="É usado para autenticação, confirmação da conta e comunicações essenciais relacionadas ao acesso." />
                <DocumentSection title="Senha" text="É encaminhada ao serviço de autenticação responsável pela proteção da conta. A aplicação não deve exibir sua senha em texto aberto." />
                <DocumentSection title="Próximas etapas" text="Dados de perfil, participação, causas, localização ou representação de organizações são solicitados apenas quando necessários para os recursos correspondentes." />
              </>
            )}
          </ScrollView>

          <View style={styles.modalFooter}>
            <Pressable style={styles.modalSecondary} onPress={onClose}>
              <Text style={styles.modalSecondaryText}>Fechar</Text>
            </Pressable>
            {kind !== "passwordHelp" && (
              <Pressable style={styles.modalAccept} onPress={onAccept}>
                <MaterialIcons name="check" size={18} color={Colors.white} />
                <Text style={styles.modalAcceptText}>Li e aceito</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

function DocumentSection({ title, text, bullets }: { title: string; text?: string; bullets?: string[] }) {
  return (
    <View style={styles.documentSection}>
      <Text style={styles.documentTitle}>{title}</Text>
      {!!text && <Text style={styles.documentText}>{text}</Text>}
      {bullets?.map((bullet) => (
        <View key={bullet} style={styles.documentBulletRow}>
          <View style={styles.documentBullet} />
          <Text style={styles.documentText}>{bullet}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    backgroundColor: Colors.paper,
  },
  content: {
    paddingHorizontal: 18,
    paddingBottom: 42,
  },
  topbar: {
    minHeight: 62,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 9,
    paddingRight: 10,
  },
  backText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: Fonts.sm,
    color: Colors.ink,
  },
  loginPrompt: {
    fontFamily: Fonts.body,
    fontSize: Fonts.xs,
    color: Colors.muted,
  },
  loginLink: {
    fontFamily: Fonts.bodyBold,
    color: Colors.primary,
  },
  visual: {
    alignItems: "center",
    paddingTop: 8,
    paddingBottom: 24,
  },
  mascotStage: {
    width: 150,
    height: 115,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  mascotHalo: {
    position: "absolute",
    width: 118,
    height: 72,
    borderRadius: 60,
    backgroundColor: Colors.accentPale,
  },
  mascot: {
    width: 118,
    height: 118,
  },
  visualEyebrow: {
    marginTop: 4,
    fontFamily: Fonts.bodyExtraBold,
    fontSize: Fonts.labelSmall,
    letterSpacing: 1.2,
    color: Colors.primary,
  },
  visualTitle: {
    marginTop: 6,
    fontFamily: Fonts.brand,
    fontSize: 31,
    lineHeight: 38,
    color: Colors.ink,
    textAlign: "center",
  },
  visualText: {
    marginTop: 9,
    maxWidth: 390,
    fontFamily: Fonts.body,
    fontSize: Fonts.sm,
    lineHeight: 20,
    color: Colors.muted,
    textAlign: "center",
  },
  card: {
    width: "100%",
    maxWidth: 540,
    alignSelf: "center",
    backgroundColor: Colors.white,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 18,
    ...Colors.shadow.sm,
  },
  cardHeader: {
    paddingBottom: 18,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    marginBottom: 20,
  },
  cardBrand: {
    fontFamily: Fonts.brand,
    fontSize: Fonts.lg,
    color: Colors.ink,
    marginBottom: 10,
  },
  cardTitleRow: {
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
  },
  cardEyebrow: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: Fonts["3xs"],
    letterSpacing: 1,
    color: Colors.primary,
    textTransform: "uppercase",
  },
  cardTitle: {
    marginTop: 3,
    fontFamily: Fonts.brand,
    fontSize: Fonts["2xl"],
    lineHeight: 31,
    color: Colors.ink,
  },
  cardDescription: {
    marginTop: 5,
    fontFamily: Fonts.body,
    fontSize: Fonts.xs,
    lineHeight: 18,
    color: Colors.muted,
  },
  stepCount: {
    backgroundColor: Colors.primary50,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  stepCountText: {
    fontFamily: Fonts.bodyBold,
    fontSize: Fonts["2xs"],
    color: Colors.primaryDark,
  },
  stepIndicator: {
    flexDirection: "row",
    gap: 7,
    marginTop: 16,
  },
  stepLine: {
    flex: 1,
    height: 5,
    borderRadius: 999,
    backgroundColor: Colors.gray200,
  },
  stepLineActive: {
    backgroundColor: Colors.primary,
  },
  stepContent: {
    gap: 4,
  },
  field: {
    marginBottom: 15,
  },
  label: {
    marginBottom: 7,
    fontFamily: Fonts.bodySemiBold,
    fontSize: Fonts.label,
    color: Colors.ink,
  },
  inputWrap: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingLeft: 14,
    backgroundColor: Colors.white,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: 14,
  },
  inputError: {
    borderColor: Colors.error,
  },
  input: {
    minWidth: 0,
    paddingVertical: 0,
    flex: 1,
    minHeight: 52,
    paddingRight: 12,
    color: Colors.ink,
    fontFamily: Fonts.body,
    fontSize: Fonts.sm,
  },
  trailingIcon: {
    width: 44,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
  },
  fieldError: {
    marginTop: 5,
    fontFamily: Fonts.bodySemiBold,
    fontSize: Fonts["2xs"],
    lineHeight: 15,
    color: Colors.error,
  },
  helpButton: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: -4,
    marginBottom: 12,
  },
  helpButtonText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: Fonts.xs,
    color: Colors.primary,
  },
  passwordRules: {
    padding: 13,
    borderRadius: 14,
    backgroundColor: Colors.paperSoft,
    marginBottom: 16,
    gap: 6,
  },
  passwordRulesTitle: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: Fonts["2xs"],
    color: Colors.ink,
    marginBottom: 2,
  },
  passwordRule: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  passwordRuleText: {
    fontFamily: Fonts.body,
    fontSize: Fonts["2xs"],
    color: Colors.muted,
  },
  passwordRuleTextValid: {
    fontFamily: Fonts.bodyBold,
    color: Colors.successStrong,
  },
  strengthHeader: {
    marginTop: 7,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  strengthLabel: {
    fontFamily: Fonts.bodyBold,
    fontSize: Fonts["2xs"],
    color: Colors.ink,
  },
  strengthValue: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: Fonts["2xs"],
  },
  strengthValueGood: {
    color: Colors.successStrong,
  },
  strengthValueWeak: {
    color: Colors.errorStrong,
  },
  strengthBars: {
    flexDirection: "row",
    gap: 5,
  },
  strengthBar: {
    flex: 1,
    height: 5,
    borderRadius: 999,
    backgroundColor: Colors.gray200,
  },
  strengthBarGood: {
    backgroundColor: Colors.successStrong,
  },
  strengthBarWeak: {
    backgroundColor: Colors.error,
  },
  strengthMessage: {
    fontFamily: Fonts.body,
    fontSize: Fonts["2xs"],
    lineHeight: 16,
    color: Colors.muted,
  },
  strengthMessageDanger: {
    color: Colors.errorStrong,
  },
  acceptanceIntro: {
    flexDirection: "row",
    gap: 11,
    padding: 13,
    borderRadius: 14,
    backgroundColor: Colors.primary50,
    marginBottom: 12,
  },
  acceptanceIntroIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: Colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  acceptanceIntroTitle: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: Fonts.sm,
    color: Colors.ink,
  },
  acceptanceIntroText: {
    marginTop: 3,
    fontFamily: Fonts.body,
    fontSize: Fonts.xs,
    lineHeight: 17,
    color: Colors.muted,
  },
  acceptanceItem: {
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 15,
    marginBottom: 12,
    backgroundColor: Colors.white,
  },
  acceptanceLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  acceptanceLocked: {
    opacity: 0.62,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: Colors.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  acceptanceText: {
    flex: 1,
    fontFamily: Fonts.bodySemiBold,
    fontSize: Fonts.xs,
    lineHeight: 18,
    color: Colors.ink,
  },
  documentButton: {
    marginTop: 11,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 4,
  },
  documentButtonText: {
    fontFamily: Fonts.bodyBold,
    fontSize: Fonts.xs,
    color: Colors.primary,
  },
  submitError: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    padding: 12,
    backgroundColor: Colors.errorSoft,
    borderRadius: 12,
    marginBottom: 14,
  },
  submitErrorText: {
    flex: 1,
    fontFamily: Fonts.bodySemiBold,
    fontSize: Fonts.xs,
    lineHeight: 17,
    color: Colors.errorStrong,
  },
  actions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 2,
  },
  secondaryButton: {
    minHeight: 52,
    paddingHorizontal: 15,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    borderWidth: 1,
    borderColor: Colors.borderMedium,
    borderRadius: 14,
    backgroundColor: Colors.white,
  },
  secondaryButtonText: {
    fontFamily: Fonts.bodyBold,
    fontSize: Fonts.sm,
    color: Colors.ink,
  },
  primaryButton: {
    flex: 1,
    minHeight: 52,
    paddingHorizontal: 15,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    borderRadius: 14,
    backgroundColor: Colors.primary,
  },
  primaryButtonText: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: Fonts.sm,
    color: Colors.white,
  },
  disabled: {
    opacity: 0.55,
  },
  bottomLogin: {
    marginTop: 16,
    textAlign: "center",
    fontFamily: Fonts.body,
    fontSize: Fonts.xs,
    color: Colors.muted,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(9,28,48,0.52)",
    justifyContent: "center",
    padding: 18,
  },
  modalCard: {
    maxHeight: "88%",
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    backgroundColor: Colors.white,
    borderRadius: 22,
    overflow: "hidden",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 18,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  modalEyebrow: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: Fonts["3xs"],
    letterSpacing: 1,
    color: Colors.primary,
  },
  modalTitle: {
    marginTop: 3,
    fontFamily: Fonts.brand,
    fontSize: Fonts.xl,
    color: Colors.ink,
  },
  modalClose: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  modalScroll: {
    flexShrink: 1,
  },
  modalBody: {
    padding: 18,
    gap: 15,
  },
  modalLead: {
    fontFamily: Fonts.body,
    fontSize: Fonts.sm,
    lineHeight: 21,
    color: Colors.muted,
  },
  passwordExample: {
    padding: 14,
    borderRadius: 14,
    backgroundColor: Colors.paperSoft,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  passwordExampleLabel: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: Fonts["2xs"],
    color: Colors.primary,
    textTransform: "uppercase",
  },
  passwordExampleValue: {
    marginTop: 7,
    fontFamily: Fonts.bodyBold,
    fontSize: Fonts.sm,
    color: Colors.ink,
  },
  passwordExampleHint: {
    marginTop: 6,
    fontFamily: Fonts.body,
    fontSize: Fonts["2xs"],
    lineHeight: 16,
    color: Colors.muted,
  },
  documentSection: {
    gap: 7,
  },
  documentTitle: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: Fonts.sm,
    color: Colors.ink,
  },
  documentText: {
    flex: 1,
    fontFamily: Fonts.body,
    fontSize: Fonts.xs,
    lineHeight: 19,
    color: Colors.muted,
  },
  documentBulletRow: {
    flexDirection: "row",
    gap: 8,
    alignItems: "flex-start",
  },
  documentBullet: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.primary,
    marginTop: 7,
  },
  modalFooter: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  modalSecondary: {
    minHeight: 45,
    paddingHorizontal: 15,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.borderMedium,
    alignItems: "center",
    justifyContent: "center",
  },
  modalSecondaryText: {
    fontFamily: Fonts.bodyBold,
    fontSize: Fonts.xs,
    color: Colors.ink,
  },
  modalAccept: {
    minHeight: 45,
    paddingHorizontal: 15,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: Colors.primary,
  },
  modalAcceptText: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: Fonts.xs,
    color: Colors.white,
  },
});
