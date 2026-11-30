import { Colors } from "@/constants/Colors";
import { Fonts } from "@/constants/Fonts";
import {
  reportCommunityContent,
  type CommunityReportReason,
  type CommunityReportTargetType,
} from "@/services/communityApiService";
import MaterialIcons from "@/components/ui/CongIcon";
import { useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

interface Props {
  visible: boolean;
  targetType: CommunityReportTargetType;
  targetId: string;
  onClose: () => void;
  onReported?: () => void;
}

const REASONS: Array<{ id: CommunityReportReason; label: string }> = [
  { id: "spam", label: "Spam ou conteúdo repetitivo" },
  { id: "harassment", label: "Assédio ou perseguição" },
  { id: "hate", label: "Discurso de ódio" },
  { id: "misinformation", label: "Informação enganosa" },
  { id: "privacy", label: "Privacidade / dados pessoais" },
  { id: "scam", label: "Golpe ou fraude" },
  { id: "other", label: "Outro motivo" },
];

// Registro de denúncia de conteúdo ou usuário.
export default function CommunityReportModal({
  visible,
  targetType,
  targetId,
  onClose,
  onReported,
}: Props) {
  const [reason, setReason] = useState<CommunityReportReason>("spam");
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Envia a denúncia para a API.
  async function submit() {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await reportCommunityContent({
        targetType,
        targetId,
        reason,
        details: details.trim() || undefined,
      });
      setDetails("");
      setReason("spam");
      onReported?.();
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível enviar a denúncia.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.modal}>
          <View style={styles.header}>
            <View style={styles.headerIcon}><MaterialIcons name="flag" size={20} color={Colors.danger} /></View>
            <View style={styles.flex}>
              <Text style={styles.title}>Denunciar conteúdo</Text>
              <Text style={styles.subtitle}>A denúncia será enviada para revisão na CONG.</Text>
            </View>
            <Pressable onPress={onClose} style={styles.close}><MaterialIcons name="close" size={20} color={Colors.slate600} /></Pressable>
          </View>

          <View style={styles.reasons}>
            {REASONS.map((item) => {
              const active = reason === item.id;
              return (
                <Pressable key={item.id} onPress={() => setReason(item.id)} style={[styles.reason, active && styles.reasonActive]}>
                  <View style={[styles.radio, active && styles.radioActive]}>{active ? <View style={styles.radioDot} /> : null}</View>
                  <Text style={[styles.reasonText, active && styles.reasonTextActive]}>{item.label}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.label}>Detalhes <Text style={styles.optional}>(opcional)</Text></Text>
          <TextInput
            value={details}
            onChangeText={setDetails}
            multiline
            maxLength={1000}
            textAlignVertical="top"
            placeholder="Explique o que aconteceu..."
            placeholderTextColor={Colors.slate400}
            style={styles.input}
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <View style={styles.footer}>
            <Pressable
              onPress={onClose}
              disabled={submitting}
              style={styles.secondaryButton}
            >
              <Text style={styles.secondaryText}>Cancelar</Text>
            </Pressable>
            <Pressable onPress={() => void submit()} disabled={submitting} style={[styles.dangerButton, submitting && styles.disabled]}>
              {submitting ? <ActivityIndicator size="small" color={Colors.white} /> : <MaterialIcons name="flag" size={17} color={Colors.white} />}
              <Text style={styles.dangerText}>{submitting ? "Enviando..." : "Enviar denúncia"}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "center",
    padding: 20,
    backgroundColor: "rgba(9, 28, 48, 0.45)",
  },
  modal: {
    maxHeight: "88%",
    borderRadius: 20,
    padding: 16,
    backgroundColor: Colors.white,
    gap: 13,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  headerIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.dangerSoft,
  },
  title: {
    fontFamily: Fonts.bodyBold,
    fontSize: 16,
    color: Colors.ink,
  },
  subtitle: {
    marginTop: 2,
    fontFamily: Fonts.body,
    fontSize: 10,
    lineHeight: 15,
    color: Colors.muted,
  },
  close: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.slate100,
  },
  reasons: {
    gap: 6,
  },
  reason: {
    minHeight: 42,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: Colors.slate200,
    paddingHorizontal: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  reasonActive: {
    borderColor: Colors.primary200,
    backgroundColor: Colors.primary50,
  },
  radio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: Colors.slate300,
    alignItems: "center",
    justifyContent: "center",
  },
  radioActive: {
    borderColor: Colors.primary700,
  },
  radioDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: Colors.primary700,
  },
  reasonText: {
    flex: 1,
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11,
    color: Colors.slate700,
  },
  reasonTextActive: {
    color: Colors.primary700,
  },
  label: {
    fontFamily: Fonts.bodyBold,
    fontSize: 11,
    color: Colors.ink,
  },
  optional: {
    fontFamily: Fonts.body,
    color: Colors.muted,
  },
  input: {
    minHeight: 92,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.slate200,
    backgroundColor: Colors.appSurfaceSubtle,
    padding: 11,
    fontFamily: Fonts.body,
    fontSize: 12,
    lineHeight: 18,
    color: Colors.ink,
  },
  error: {
    fontFamily: Fonts.body,
    fontSize: 10,
    lineHeight: 15,
    color: Colors.danger,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 8,
  },
  secondaryButton: {
    minHeight: 40,
    justifyContent: "center",
    paddingHorizontal: 13,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: Colors.slate200,
  },
  secondaryText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 11,
    color: Colors.slate700,
  },
  dangerButton: {
    minHeight: 40,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: 13,
    borderRadius: 11,
    backgroundColor: Colors.danger,
  },
  dangerText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 11,
    color: Colors.white,
  },
  disabled: {
    opacity: 0.6,
  },
});
