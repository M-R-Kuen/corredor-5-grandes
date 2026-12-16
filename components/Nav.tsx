import Link from "next/link";

// Navegación compartida (hero y páginas internas)
export default function Nav({ active }: { active?: "recorrido" }) {
  return (
    <nav className="nav">
      <Link href="/" className="logo" aria-label="Corredor de los 5 Grandes — inicio">
        <span className="mark" aria-hidden />
      </Link>
      <ul>
        <li><Link href="/#corredor">El corredor</Link></li>
        <li><Link href="/">Los 5 grandes</Link></li>
        <li><Link href="/recorrido" aria-current={active === "recorrido" ? "page" : undefined}>Recorrido 360°</Link></li>
        <li><Link href="/#visitar">Visitar</Link></li>
      </ul>
      <span className="mono">ES / EN</span>
    </nav>
  );
}
