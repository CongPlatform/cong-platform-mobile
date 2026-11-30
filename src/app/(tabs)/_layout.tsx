import { Colors } from "@/constants/Colors";
import { Fonts } from "@/constants/Fonts";
import { ComponentSize, Spacing } from "@/constants/Layout";
import MaterialIcons from "@/components/ui/CongIcon";
import { Tabs } from "expo-router";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { StyleSheet } from "react-native";

// Navegação entre as abas principais.
export default function TabsLayout() {
  const insets = useSafeAreaInsets();

  return (
    <SafeAreaView edges={["top"]} style={styles.safeArea}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarShowLabel: true,
          tabBarActiveTintColor: Colors.appNavigationActive,
          tabBarInactiveTintColor: Colors.muted,
          tabBarLabelStyle: {
            fontFamily: Fonts.bodySemiBold,
            fontSize: 10,
            lineHeight: 14,
            marginTop: 2,
          },
          tabBarStyle: {
            backgroundColor: Colors.appSurface,
            paddingBottom: insets.bottom || Spacing.md,
            height: ComponentSize.bottomTabBaseHeight + (insets.bottom || 0),
            borderTopWidth: 1,
            borderTopColor: Colors.border,
            paddingTop: 7,
          },
        }}
      >
        <Tabs.Screen
          name="home"
          options={{
            title: "Chat",
            tabBarIcon: ({ color }) => (
              <MaterialIcons name="chat-bubble-outline" size={Fonts["2xl"]} color={color} />
            ),
          }}
        />

        <Tabs.Screen
          name="activities"
          options={{
            title: "Rotina",
            tabBarIcon: ({ color }) => (
              <MaterialIcons name="event-note" size={Fonts["2xl"]} color={color} />
            ),
          }}
        />

        <Tabs.Screen
          name="community"
          options={{
            title: "Comunidade",
            tabBarIcon: ({ color }) => (
              <MaterialIcons name="groups" size={Fonts["2xl"]} color={color} />
            ),
          }}
        />

        <Tabs.Screen
          name="profile"
          options={{
            title: "Perfil",
            tabBarIcon: ({ color }) => (
              <MaterialIcons name="person" size={Fonts["2xl"]} color={color} />
            ),
          }}
        />

        <Tabs.Screen
          name="about"
          options={{
            title: "Sobre",
            tabBarIcon: ({ color }) => (
              <MaterialIcons name="info-outline" size={Fonts["2xl"]} color={color} />
            ),
          }}
        />

        <Tabs.Screen
          name="inbox"
          options={{ href: null }}
        />
      </Tabs>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.appSurface,
  },
});
