import { runQueue } from "../../src/lib/server/admin-mail";

export default async function handler() {
  if (process.env.DATABASE_URL) await runQueue();
}
export const config = { schedule: "* * * * *" };
