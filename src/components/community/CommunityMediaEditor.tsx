import { Colors } from "@/constants/Colors";
import { Fonts } from "@/constants/Fonts";
import {
  deleteCommunityMediaApi,
  getCommunityLinkPreview,
  uploadCommunityMedia,
} from "@/services/communityApiService";
import type {
  CommunityLinkPreview,
  CommunityMedia,
} from "@/services/communityService";
import MaterialIcons from "@/components/ui/CongIcon";
import * as DocumentPicker from "expo-document-picker";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

interface Props {
  media: CommunityMedia[];
  link: CommunityLinkPreview | null;
  pendingMediaIds: Set<string>;
  disabled?: boolean;
  text?: string;
  onMedia: (media: CommunityMedia[]) => void;
  onLink: (link: CommunityLinkPreview | null) => void;
  onPendingMediaIds: (ids: Set<string>) => void;
  onBusy?: (busy: boolean) => void;
}

const MAX_MEDIA = 4;
const MAX_BYTES = 4 * 1024 * 1024;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

function formatBytes(value: number) {
  if (value < 1024 * 1024) return `${Math.max(1, Math.round(value / 1024))} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

function firstUrl(value: string) {
  const match = value.match(/https?:\/\/[^\s<>]+/i);
  return match?.[0]?.replace(/[),.;!?]+$/, "") ?? "";
}

function inferMimeType(name: string) {
  const lower = name.toLowerCase();
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".pdf")) return "application/pdf";
  return "application/octet-stream";
}

// Seleção e prévia dos anexos da publicação.
export default function CommunityMediaEditor({
  media,
  link,
  pendingMediaIds,
  disabled,
  text = "",
  onMedia,
  onLink,
  onPendingMediaIds,
  onBusy,
}: Props) {
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState(link?.url ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dismissedUrl, setDismissedUrl] = useState("");
  const detectedUrl = firstUrl(text);

  useEffect(() => {
    if (
      disabled ||
      !detectedUrl ||
      detectedUrl === link?.url ||
      detectedUrl === dismissedUrl
    ) {
      return;
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      setError(null);
      void getCommunityLinkPreview(detectedUrl)
        .then((preview) => {
          if (!cancelled) {
            onLink(preview);
            setLinkUrl(preview.url);
          }
        })
        .catch((cause) => {
          if (!cancelled) {
            setError(cause instanceof Error ? cause.message : "Prévia do link indisponível.");
          }
        })
        .finally(() => undefined);
    }, 650);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [detectedUrl, disabled, dismissedUrl, link?.url, onLink]);

  async function pickMedia() {
    if (disabled || busy) return;
    if (media.length >= MAX_MEDIA) {
      setError("Você pode anexar no máximo 4 arquivos por publicação.");
      return;
    }

    const result = await DocumentPicker.getDocumentAsync({
      type: ACCEPTED,
      multiple: false,
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets?.[0]) return;

    const asset = result.assets[0];
    const size = asset.size ?? 0;
    const mimeType = asset.mimeType || inferMimeType(asset.name || "");
    if (!ACCEPTED.includes(mimeType)) {
      setError("Use JPG, PNG, WebP ou PDF.");
      return;
    }
    if (size > MAX_BYTES) {
      setError("Cada anexo pode ter no máximo 4 MB.");
      return;
    }

    setBusy(true);
    onBusy?.(true);
    setError(null);
    try {
      const uploaded = await uploadCommunityMedia({
        uri: asset.uri,
        name: asset.name || `anexo-${Date.now()}`,
        mimeType,
        sizeBytes: size || null,
      });
      onMedia([...media, uploaded].slice(0, MAX_MEDIA));
      onPendingMediaIds(new Set([...pendingMediaIds, uploaded.id]));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível enviar o anexo.");
    } finally {
      setBusy(false);
      onBusy?.(false);
    }
  }

  async function removeMedia(item: CommunityMedia) {
    if (disabled || busy) return;
    setError(null);
    if (pendingMediaIds.has(item.id)) {
      setBusy(true);
      onBusy?.(true);
      try {
        await deleteCommunityMediaApi(item.id);
        const nextPending = new Set(pendingMediaIds);
        nextPending.delete(item.id);
        onPendingMediaIds(nextPending);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Não foi possível remover o anexo.");
        setBusy(false);
        onBusy?.(false);
        return;
      } finally {
        setBusy(false);
        onBusy?.(false);
      }
    }
    onMedia(media.filter((current) => current.id !== item.id));
  }

  async function previewLink(raw?: string) {
    const url = (raw ?? linkUrl).trim();
    setDismissedUrl("");
    if (!url) {
      setError("Cole um link para gerar a prévia.");
      return;
    }
    setBusy(true);
    onBusy?.(true);
    setError(null);
    try {
      const preview = await getCommunityLinkPreview(url);
      onLink(preview);
      setLinkUrl(preview.url);
      setLinkOpen(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível gerar a prévia do link.");
    } finally {
      setBusy(false);
      onBusy?.(false);
    }
  }

  return (
    <View style={styles.wrapper}>
      <View style={styles.actionsRow}>
        <Pressable
          disabled={disabled || busy || media.length >= MAX_MEDIA}
          onPress={() => void pickMedia()}
          style={({ pressed }) => [styles.actionButton, pressed && styles.pressed, (disabled || media.length >= MAX_MEDIA) && styles.disabled]}
        >
          {busy ? <ActivityIndicator size="small" color={Colors.primary700} /> : <MaterialIcons name="attach-file" size={19} color={Colors.primary700} />}
          <Text style={styles.actionText}>Imagem ou arquivo</Text>
        </Pressable>
        <Pressable
          disabled={disabled || busy}
          onPress={() => setLinkOpen((value) => !value)}
          style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}
        >
          <MaterialIcons name="link" size={19} color={Colors.primary700} />
          <Text style={styles.actionText}>Link</Text>
        </Pressable>
        <Text style={styles.counter}>{media.length}/4 anexos · até 4 MB cada</Text>
      </View>

      {media.length ? (
        <View style={styles.mediaList}>
          {media.map((item) => (
            <View key={item.id} style={styles.mediaItem}>
              <View style={styles.mediaIcon}>
                <MaterialIcons
                  name={item.mimeType === "application/pdf" ? "picture-as-pdf" : "image"}
                  size={20}
                  color={item.mimeType === "application/pdf" ? Colors.danger : Colors.primary700}
                />
              </View>
              <View style={styles.flex}>
                <Text numberOfLines={1} style={styles.mediaName}>{item.name}</Text>
                <Text style={styles.mediaMeta}>{formatBytes(item.sizeBytes)}{pendingMediaIds.has(item.id) ? " · novo" : ""}</Text>
              </View>
              {item.url ? (
                <Pressable onPress={() => void Linking.openURL(item.url!)} style={styles.iconButton}>
                  <MaterialIcons name="open-in-new" size={18} color={Colors.primary700} />
                </Pressable>
              ) : null}
              <Pressable onPress={() => void removeMedia(item)} style={styles.iconButton}>
                <MaterialIcons name="close" size={18} color={Colors.danger} />
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}

      {linkOpen ? (
        <View style={styles.linkEditor}>
          <TextInput
            multiline={false}
            textAlignVertical="center"
            value={linkUrl}
            onChangeText={setLinkUrl}
            editable={!disabled && !busy}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            placeholder="https://..."
            placeholderTextColor={Colors.slate400}
            style={styles.linkInput}
          />
          <Pressable disabled={busy} onPress={() => void previewLink()} style={styles.linkButton}>
            <Text style={styles.linkButtonText}>Gerar prévia</Text>
          </Pressable>
          {detectedUrl && detectedUrl !== linkUrl.trim() ? (
            <Pressable onPress={() => { setLinkUrl(detectedUrl); void previewLink(detectedUrl); }}>
              <Text style={styles.detectedLink}>Usar link encontrado no conteúdo</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {link ? (
        <View style={styles.previewCard}>
          <View style={styles.previewIcon}><MaterialIcons name="language" size={21} color={Colors.primary700} /></View>
          <View style={styles.flex}>
            <Text numberOfLines={1} style={styles.previewTitle}>{link.title || link.hostname}</Text>
            <Text numberOfLines={2} style={styles.previewDescription}>{link.description || link.url}</Text>
            <Text numberOfLines={1} style={styles.previewHost}>{link.hostname}</Text>
          </View>
          <Pressable
            onPress={() => {
              setDismissedUrl(link.url);
              onLink(null);
            }}
            style={styles.iconButton}
          >
            <MaterialIcons name="close" size={18} color={Colors.slate600} />
          </Pressable>
        </View>
      ) : null}

      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 10,
  },
  flex: {
    flex: 1,
    minWidth: 0,
  },
  actionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  actionButton: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: Colors.primary50,
  },
  actionText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 12,
    color: Colors.primary700,
  },
  pressed: {
    opacity: 0.72,
  },
  disabled: {
    opacity: 0.45,
  },
  counter: {
    marginLeft: "auto",
    fontFamily: Fonts.body,
    fontSize: 10,
    color: Colors.muted,
  },
  mediaList: {
    gap: 7,
  },
  mediaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    padding: 9,
    borderWidth: 1,
    borderColor: Colors.slate200,
    borderRadius: 12,
    backgroundColor: Colors.appSurfaceSubtle,
  },
  mediaIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.white,
  },
  mediaName: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11,
    color: Colors.ink,
  },
  mediaMeta: {
    marginTop: 2,
    fontFamily: Fonts.body,
    fontSize: 9,
    color: Colors.muted,
  },
  iconButton: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.white,
  },
  linkEditor: {
    gap: 8,
    padding: 10,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: Colors.slate200,
    backgroundColor: Colors.appSurfaceSubtle,
  },
  linkInput: {
    minWidth: 0,
    paddingVertical: 0,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: Colors.slate200,
    backgroundColor: Colors.white,
    fontFamily: Fonts.body,
    fontSize: 12,
    color: Colors.ink,
  },
  linkButton: {
    alignSelf: "flex-start",
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: Colors.primary700,
  },
  linkButtonText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 11,
    color: Colors.white,
  },
  detectedLink: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10,
    color: Colors.primary700,
  },
  previewCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    padding: 10,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: Colors.slate200,
    backgroundColor: Colors.white,
  },
  previewIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.primary50,
  },
  previewTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11,
    color: Colors.ink,
  },
  previewDescription: {
    marginTop: 2,
    fontFamily: Fonts.body,
    fontSize: 10,
    lineHeight: 14,
    color: Colors.muted,
  },
  previewHost: {
    marginTop: 3,
    fontFamily: Fonts.bodySemiBold,
    fontSize: 9,
    color: Colors.primary700,
  },
  error: {
    fontFamily: Fonts.body,
    fontSize: 10,
    lineHeight: 15,
    color: Colors.danger,
  },
});
