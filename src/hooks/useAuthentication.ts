// Acesso aos dados da sessão nos componentes.
import { useSession } from "@/context/SessionContext";

export function useAuthentication() {
  return useSession();
}
