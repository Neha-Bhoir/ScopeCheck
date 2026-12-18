import { AuthPage } from "../../components/auth-page";

export default async function Login({ searchParams }: { searchParams: Promise<{ plan?: string; deleted?: string; storage?: string; reset?: string }> }) {
  const params = await searchParams;
  return <AuthPage mode="login" proIntent={params.plan === "pro"} accountDeleted={params.deleted === "1"} storageUnavailable={params.storage === "unavailable"} passwordReset={params.reset === "1"} />;
}
