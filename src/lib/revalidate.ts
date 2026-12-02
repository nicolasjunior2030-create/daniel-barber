import "server-only";
import { revalidatePath } from "next/cache";

/** Atualiza as páginas públicas após alterações feitas no painel. */
export function revalidateSite() {
  try {
    revalidatePath("/", "layout");
  } catch (err) {
    console.error("[revalidate]", err);
  }
}
