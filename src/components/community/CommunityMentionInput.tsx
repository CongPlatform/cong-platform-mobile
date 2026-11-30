import type { ScrollViewInstance, TextInputInstance, ViewInstance } from "react-native";
import { Colors } from "@/constants/Colors";
import { Fonts } from "@/constants/Fonts";
import {
  searchCommunityMentions,
} from "@/services/communityApiService";
import type { CommunityMention } from "@/services/communityService";
import MaterialIcons from "@/components/ui/CongIcon";
import { Image } from "expo-image";
import { useEffect, useMemo, useState, type RefObject } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

interface Props {
  value: string;
  mentions: CommunityMention[];
  disabled?: boolean;
  inputRef?: RefObject<TextInputInstance | null>;
  onChange: (value: string) => void;
  onMentionsChange: (mentions: CommunityMention[]) => void;
}

function initials(value: string) {
  const words = value.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "CO";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}

// Campo de texto com sugestões de menções.
export default function CommunityMentionInput({
  value,
  mentions,
  disabled,
  inputRef,
  onChange,
  onMentionsChange,
}: Props) {
  const [suggestions, setSuggestions] = useState<CommunityMention[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mentionQuery = useMemo(() => {
    const match = value.match(/(?:^|\s)@([\p{L}\p{N}._-]{1,80})$/u);
    return match?.[1] ?? "";
  }, [value]);

  useEffect(() => {
    if (!mentionQuery || disabled) {
      setSuggestions([]);
      setLoading(false);
      setError(null);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      setLoading(true);
      setError(null);
      void searchCommunityMentions(mentionQuery)
        .then((items) => {
          if (!cancelled) setSuggestions(items);
        })
        .catch((cause) => {
          if (!cancelled) {
            setSuggestions([]);
            setError(cause instanceof Error ? cause.message : "Não foi possível buscar menções.");
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 260);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [disabled, mentionQuery]);

  const visibleMentions = mentions.filter((mention) =>
    value.toLowerCase().includes(mention.token.toLowerCase()),
  );
  const visibleTags = Array.from(new Set(value.match(/#[\p{L}\p{N}_-]+/gu) ?? [])).slice(0, 12);

  function choose(mention: CommunityMention) {
    const replaced = value.replace(
      /(?:^|\s)@[\p{L}\p{N}._-]{1,80}$/u,
      (matched) => `${matched.startsWith(" ") ? " " : ""}${mention.token}`,
    );
    const next = `${replaced} `;
    if (next.length > 5000) return;
    onChange(next);
    onMentionsChange([
      ...mentions.filter(
        (item) => item.entityId !== mention.entityId && item.token.toLowerCase() !== mention.token.toLowerCase(),
      ),
      mention,
    ].slice(-20));
    setSuggestions([]);
  }

  return (
    <View style={styles.wrapper}>
      {visibleMentions.length || visibleTags.length ? (
        <View style={styles.tokens}>
          {visibleMentions.map((mention) => (
            <View key={`${mention.entityType}:${mention.entityId}`} style={styles.mentionChip}>
              <Text style={styles.mentionChipText}>{mention.token}</Text>
            </View>
          ))}
          {visibleTags.map((tag) => (
            <View key={tag} style={styles.tagChip}><Text style={styles.tagChipText}>{tag}</Text></View>
          ))}
        </View>
      ) : null}

      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={(next) => {
          onChange(next);
          onMentionsChange(
            mentions.filter((mention) => next.toLowerCase().includes(mention.token.toLowerCase())),
          );
        }}
        editable={!disabled}
        placeholder="Conte o contexto. Use @ para mencionar e # para marcar um assunto."
        placeholderTextColor={Colors.slate400}
        multiline
        maxLength={5000}
        textAlignVertical="top"
        style={styles.input}
      />

      {mentionQuery ? (
        <View style={styles.suggestions}>
          {loading ? <Text style={styles.status}>Buscando menções...</Text> : null}
          {!loading && error ? <Text style={styles.error}>{error}</Text> : null}
          {!loading && !error && suggestions.map((mention) => (
            <Pressable key={`${mention.entityType}:${mention.entityId}`} onPress={() => choose(mention)} style={styles.suggestion}>
              <View style={styles.avatar}>
                {mention.avatarUrl ? (
                  <Image source={{ uri: mention.avatarUrl }} style={styles.avatarImage} contentFit="cover" />
                ) : (
                  <Text style={styles.avatarText}>{initials(mention.displayName)}</Text>
                )}
              </View>
              <View style={styles.flex}>
                <Text style={styles.suggestionTitle}>{mention.displayName}</Text>
                <Text style={styles.suggestionMeta}>
                  {mention.token} · {mention.entityType === "organization" ? "Organização" : "Pessoa"}
                </Text>
              </View>
              <MaterialIcons name="add" size={19} color={Colors.primary700} />
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 7,
  },
  flex: {
    flex: 1,
  },
  input: {
    minHeight: 120,
    borderWidth: 1,
    borderColor: Colors.slate200,
    borderRadius: 13,
    backgroundColor: Colors.appSurfaceSubtle,
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontFamily: Fonts.body,
    fontSize: 14,
    lineHeight: 20,
    color: Colors.ink,
  },
  tokens: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  mentionChip: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: Colors.primary50,
  },
  mentionChipText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10,
    color: Colors.primary700,
  },
  tagChip: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: Colors.appSurfaceSubtle,
    borderWidth: 1,
    borderColor: Colors.slate200,
  },
  tagChipText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 10,
    color: Colors.slate600,
  },
  suggestions: {
    borderWidth: 1,
    borderColor: Colors.slate200,
    borderRadius: 13,
    overflow: "hidden",
    backgroundColor: Colors.white,
  },
  status: {
    padding: 10,
    fontFamily: Fonts.body,
    fontSize: 10,
    color: Colors.muted,
  },
  error: {
    padding: 10,
    fontFamily: Fonts.body,
    fontSize: 10,
    color: Colors.danger,
  },
  suggestion: {
    minHeight: 54,
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    borderBottomWidth: 1,
    borderBottomColor: Colors.slate100,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    overflow: "hidden",
    backgroundColor: Colors.primary50,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarImage: {
    width: 34,
    height: 34,
  },
  avatarText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 9,
    color: Colors.primary700,
  },
  suggestionTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 11,
    color: Colors.ink,
  },
  suggestionMeta: {
    marginTop: 2,
    fontFamily: Fonts.body,
    fontSize: 9,
    color: Colors.muted,
  },
});
