import Link from "next/link";
import { InfoPage } from "../../components/public-shell";

export const metadata = { title: "Terms & Conditions | ScopeCheck" };

export default function Terms() {
  return <InfoPage title="Terms & Conditions">
    <p>These terms cover your use of ScopeCheck, including the browser app and demo.</p>
    <section><h2>Your account</h2><p>Use an email you control. Keep your password and recovery codes private. ScopeCheck stores a password hash. The administrator cannot view your password. Contact us if you suspect someone else has accessed your account.</p></section>
    <section><h2>Acceptable use</h2><p>Only submit material you have permission to process. Do not disrupt the service, bypass usage limits or try to access other accounts. Use fictional data in the demo.</p></section>
    <section><h2>Project records</h2><p>You retain ownership of your content. Registered projects sync to your account and are cached in your browser. Demo projects stay on this device. Wait for Saved before clearing device data. Export important work before clearing site data, changing devices or deleting your account. A locked checklist records your baseline. Confirm agreements directly with your client.</p></section>
    <section><h2>AI and uploads</h2><p>Remove confidential details before using hosted tools. Check generated wording, priorities and omissions before locking a baseline. See our <Link href="/privacy">privacy policy</Link> for details about processing.</p></section>
    <section><h2>Plans and access</h2><p>Free accounts have project and AI limits. The demo lets you explore Pro features separately. The demo allows three personal projects. Registered accounts can start one seven-day Pro trial. Paid access costs ₹99 for 30 days from payment approval, with no automatic renewal. Request Pro sends a request to the owner, who will contact you to arrange payment. We email the outcome and show it in your notification bell. Requests expire after 24 hours. If you have already paid, contact us before paying again. Pending requests do not grant Pro access.</p></section>
    <section><h2>Leaving ScopeCheck</h2><p>You can permanently delete your account in Settings. For help with these terms or your account, <Link href="/contact">contact us</Link>.</p></section>
  </InfoPage>;
}
