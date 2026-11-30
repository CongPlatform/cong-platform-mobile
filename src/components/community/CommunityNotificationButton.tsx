import { Colors } from "@/constants/Colors";
import { Fonts } from "@/constants/Fonts";
import { useUnreadCommunityNotifications } from "@/hooks/useUnreadCommunityNotifications";
import MaterialIcons from "@/components/ui/CongIcon";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

// Atalho para notificações com contador de não lidas.
export default function CommunityNotificationButton() {
  const { count } = useUnreadCommunityNotifications();
  const visibleCount = count > 99 ? "99+" : String(count);
  const label = count === 1 ? "1 notificação não lida" : `${count} notificações não lidas`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={count > 0 ? label : "Notificações"}
      onPress={() => router.push("/notifications" as never)}
      style={styles.button}
    >
      <MaterialIcons
        name={count > 0 ? "notifications" : "notifications-none"}
        size={23}
        color={Colors.ink}
      />
      {count > 0 ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{visibleCount}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.slate200,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  badge: {
    position: "absolute",
    top: -5,
    right: -5,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: Colors.appCanvas,
    backgroundColor: Colors.danger,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: {
    fontFamily: Fonts.bodyBold,
    fontSize: 8,
    lineHeight: 10,
    color: Colors.white,
  },
});
