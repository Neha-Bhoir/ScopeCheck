import { AuthPage } from "../../components/auth-page";

export default async function Login({ searchParams }: { searchParams: Promise<{ plan?: string }> }) {
  return <AuthPage mode="login" proIntent={(await searchParams).plan === "pro"} />;
}
