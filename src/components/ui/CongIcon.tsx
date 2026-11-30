import MaterialIcons from "@react-native-vector-icons/material-icons";
import glyphMap from "@react-native-vector-icons/material-icons/glyphmaps/MaterialIcons.json";
import type { ComponentProps } from "react";
import type { ColorValue, StyleProp, TextStyle } from "react-native";

type IconName = ComponentProps<typeof MaterialIcons>["name"];

export interface CongIconProps {
  name: string;
  size?: number;
  color?: ColorValue;
  style?: StyleProp<TextStyle>;
  strokeWidth?: number;
  fill?: string;
}

const aliases: Record<string, IconName> = {
  activity: "insights",
  announcement: "campaign",
  community: "groups",
  company: "business",
  designer: "palette",
  developer: "code",
  hybrid: "hub",
  moderation: "admin-panel-settings",
  organization: "business",
  question: "help-outline",
  research: "science",
  resource: "inventory-2",
  update: "trending-up",
  volunteer: "volunteer-activism",
  translator: "translate",
  "application/pdf": "picture-as-pdf",
  "changes_requested": "edit",
  online: "wifi",
};

export function resolveCongIconName(name: string): IconName {
  if (Object.prototype.hasOwnProperty.call(glyphMap, name)) {
    return name as IconName;
  }

  return aliases[name] ?? "help-outline";
}

export default function CongIcon({
  name,
  size,
  color,
  style,
}: CongIconProps) {
  return (
    <MaterialIcons
      name={resolveCongIconName(name)}
      size={size}
      color={color as string | undefined}
      style={style}
    />
  );
}
