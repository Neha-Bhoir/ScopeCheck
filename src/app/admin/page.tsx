import { AdminConsole } from "../../components/admin-console";
import "./admin.css";

export const metadata = { title:"Administration · ScopeCheck", robots:{index:false,follow:false} };
export default function Admin() {
  return <main className="pro owner"><AdminConsole /></main>;
}
