import MessagesScreen from "@/app/messages/index";

// As conversas ocupam toda a página Início.
export default function HomeScreen() {
  return <MessagesScreen showBack={false} />;
}
