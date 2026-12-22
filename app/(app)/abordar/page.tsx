import { redirect } from "next/navigation";

/** Abordar virou a primeira aba de Leads. */
export default function AbordarPage() {
  redirect("/leads");
}
