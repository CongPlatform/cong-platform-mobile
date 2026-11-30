import { Colors } from "@/constants/Colors";
import { Fonts } from "@/constants/Fonts";
import MaterialIcons from "@/components/ui/CongIcon";
import { requestPasswordRecovery } from "@/services/passwordRecoveryService";
import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function Recoverpassword() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  async function submit() {
    const normalized = email.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
      setError("Informe um e-mail válido.");
      setMessage("");
      return;
    }

    if (sending) return;
    setError("");
    setMessage("");
    setSending(true);
    try {
      await requestPasswordRecovery(normalized);
      setSubmitted(true);
      setMessage("Se houver uma conta com esse e-mail, você receberá um link para redefinir a senha no site da CONG. Confira também o spam.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível solicitar a recuperação.");
    } finally {
      setSending(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={styles.page}>
          <Pressable style={styles.back} onPress={() => router.back()}>
            <MaterialIcons name="arrow-back" size={22} color={Colors.ink} />
          </Pressable>

          <View style={styles.iconBox}>
            <MaterialIcons name="lock-reset" size={34} color={Colors.primary} />
          </View>

          <Text style={styles.title}>Recuperar senha</Text>
          <Text style={styles.description}>
            Informe o e-mail da sua conta para receber um link de redefinição de senha.
          </Text>

          <Text style={styles.label}>E-mail</Text>
          <TextInput
            multiline={false}
            textAlignVertical="center"
            maxFontSizeMultiplier={1.25}
            value={email}
            onChangeText={(value) => {
              setEmail(value);
              setError("");
              setMessage("");
              setSubmitted(false);
            }}
            placeholder="voce@exemplo.com"
            placeholderTextColor={Colors.muted}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.input}
          />

          {error ? <Text style={styles.error}>{error}</Text> : null}
          {message ? <Text style={styles.info}>{message}</Text> : null}

          <Pressable style={[styles.button, sending && styles.buttonDisabled]} disabled={sending} onPress={() => void submit()}>
            {sending ? <ActivityIndicator color={Colors.white} />
              : <Text style={styles.buttonText}>{submitted ? "Reenviar link" : "Enviar link de recuperação"}</Text>}
          </Pressable>

          <Pressable onPress={() => router.replace("/login/Login")}>
            <Text style={styles.loginLink}>Voltar para o login</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.paper,
  },
  flex: {
    flex: 1,
  },
  page: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 18,
  },
  back: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 42,
  },
  iconBox: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: Colors.primary50,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
  title: {
    fontFamily: Fonts.bodyBold,
    fontSize: 28,
    color: Colors.ink,
  },
  description: {
    fontFamily: Fonts.body,
    fontSize: 14,
    lineHeight: 21,
    color: Colors.muted,
    marginTop: 10,
    marginBottom: 28,
  },
  label: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Colors.ink,
    marginBottom: 8,
  },
  input: {
    minWidth: 0,
    paddingVertical: 0,
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    paddingHorizontal: 14,
    fontFamily: Fonts.body,
    color: Colors.ink,
  },
  error: {
    color: Colors.danger,
    fontFamily: Fonts.body,
    fontSize: 12,
    marginTop: 9,
  },
  info: {
    color: Colors.muted,
    fontFamily: Fonts.body,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 9,
  },
  button: {
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: Colors.primary,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 22,
  },
  buttonDisabled: { opacity: 0.6 },
  buttonText: {
    color: Colors.white,
    fontFamily: Fonts.bodySemiBold,
    fontSize: 15,
  },
  loginLink: {
    textAlign: "center",
    color: Colors.primary,
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    marginTop: 20,
  },
});
