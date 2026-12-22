import { redirect } from "next/navigation";
import { currentUser } from "@/lib/server/auth.ts";
import { Login } from "@/components/Login.tsx";

export default async function Page() {
  if (await currentUser()) redirect("/");
  return <Login />;
}
