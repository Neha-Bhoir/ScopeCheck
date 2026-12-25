import { AuthPage } from "../../components/auth-page";
import { getAccount } from "../../lib/server/session";
import { redirect } from "next/navigation";

export default async function Signup({ searchParams }: { searchParams: Promise<{ plan?: string }> }) {
  const proIntent = (await searchParams).plan === "pro";
  if (proIntent) {
    const account = await getAccount();
    if (account && !account.demo) redirect("/settings?upgrade=1");
  }
  return <AuthPage mode="signup" proIntent={proIntent} />;
}
