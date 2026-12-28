import { cookies } from "next/headers";
import { session } from "./store";
import Client from "./client";
export default async function Home() {
  const user = session((await cookies()).get("sid")?.value || "");
  return <Client initial={user?.role} />;
}
