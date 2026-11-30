import { Colors } from "@/constants/Colors";
import { Fonts } from "@/constants/Fonts";
import MaterialIcons from "@/components/ui/CongIcon";
import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";

export interface CongHeroStat {
  value: string | number;
  label: string;
}

// Cartão de destaque utilizado em diferentes telas.
export default function CongHeroCard({
  eyebrow,
  title,
  highlight,
  description,
  icon = "auto-awesome",
  accessory,
  stats,
  compact = false,
  showYellowAccent = false,
}: {
  eyebrow: string;
  title: string;
  highlight?: string;
  description?: string;
  icon?: string;
  accessory?: ReactNode;
  stats?: CongHeroStat[];
  compact?: boolean;
  showYellowAccent?: boolean;
}) {
  return (
    <View style={[styles.hero, compact && styles.heroCompact]}>
      <View style={styles.topRow}>
        <View style={styles.badge}>
          <MaterialIcons name={icon} size={14} color={Colors.primary700} />
          <Text style={styles.badgeText} maxFontSizeMultiplier={1.2}>{eyebrow}</Text>
        </View>
        {accessory ? <View>{accessory}</View> : null}
      </View>

      {highlight && showYellowAccent ? (
        <View style={styles.titleBlock}>
          <Text style={[styles.title, compact && styles.titleCompact]} maxFontSizeMultiplier={1.25}>{title}</Text>
          <View style={styles.highlightWrap}>
            <View pointerEvents="none" style={styles.highlightMark} />
            <Text style={[styles.title, compact && styles.titleCompact, styles.highlightText]} maxFontSizeMultiplier={1.25}>{highlight}</Text>
          </View>
        </View>
      ) : (
        <Text style={[styles.title, compact && styles.titleCompact]} maxFontSizeMultiplier={1.25}>
          {title}{highlight ? ` ${highlight}` : ""}
        </Text>
      )}

      {description ? <Text style={styles.description}>{description}</Text> : null}
      {showYellowAccent ? <View style={styles.accentLine} /> : null}

      {stats?.length ? (
        <View style={styles.statsRow}>
          {stats.map((stat) => (
            <View key={`${stat.label}-${stat.value}`} style={styles.statCard}>
              <Text style={styles.statValue}>{stat.value}</Text>
              <Text style={styles.statLabel}>{stat.label}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    gap: 10,
    padding: 18,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
  },
  heroCompact: {
    padding: 15,
    borderRadius: 19,
  },
  topRow: {
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  badge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.primary200,
    backgroundColor: Colors.primary50,
  },
  badgeText: {
    flexShrink: 1,
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 8,
    letterSpacing: 0.9,
    color: Colors.primary700,
    fontWeight: "800",
  },
  titleBlock: {
    minWidth: 0,
    alignItems: "flex-start",
    gap: 0,
  },
  title: {
    flexShrink: 1,
    fontFamily: Fonts.brand,
    fontSize: 29,
    lineHeight: 35,
    color: Colors.ink,
  },
  titleCompact: {
    fontSize: 24,
    lineHeight: 30,
  },
  highlightWrap: {
    maxWidth: "100%",
    alignSelf: "flex-start",
    position: "relative",
    marginTop: -1,
  },
  highlightMark: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 5,
    height: 9,
    borderRadius: 2,
    backgroundColor: Colors.accent100,
  },
  highlightText: {
    position: "relative",
  },
  description: {
    fontFamily: Fonts.body,
    fontSize: 11,
    lineHeight: 17,
    color: Colors.slate600,
  },
  accentLine: {
    height: 3,
    width: 68,
    borderRadius: 999,
    backgroundColor: Colors.accent,
  },
  statsRow: {
    flexDirection: "row",
    gap: 7,
  },
  statCard: {
    flex: 1,
    minWidth: 0,
    padding: 9,
    borderRadius: 12,
    backgroundColor: Colors.appSurfaceSubtle,
  },
  statValue: {
    fontFamily: Fonts.bodyExtraBold,
    fontSize: 17,
    color: Colors.ink,
    fontWeight: "900",
  },
  statLabel: {
    flexShrink: 1,
    marginTop: 2,
    fontFamily: Fonts.bodySemiBold,
    fontSize: 8,
    color: Colors.muted,
  },
});
