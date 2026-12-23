import { ArrowUpRight } from "lucide-react";
import { InfoPage, source } from "../../components/public-shell";
import { CopyEmail } from "../../components/copy-email";

export const metadata = { title: "Contact us | ScopeCheck" };
const email = "nbhoir565@gmail.com";

export default function Contact() {
  return <InfoPage title="Get in touch.">
    <p>Questions, feedback or a bug report? Email us directly.</p>
    <section className="sc-contact"><a href={"mailto:"+email}>{email}</a><CopyEmail email={email}/></section>
    <section><h2>Choose a subject</h2>
      {["General enquiry","Feedback","Report a bug"].map(topic=><a className="sc-topic" key={topic} href={"mailto:"+email+"?subject="+encodeURIComponent("ScopeCheck — "+topic)}>{topic}<ArrowUpRight/></a>)}
      <p>For bugs, include your browser and the steps you took. Leave out passwords, recovery codes and private project details.</p>
    </section>
    <section><a className="sc-topic" href={source}>View source on GitHub <ArrowUpRight/></a></section>
  </InfoPage>;
}
