import logo from "@/assets/ouviria-logo-branco.png.asset.json";

/** Logo oficial da Ouviria (versão branca, para o tema escuro). */
export function Brand({ small = false }: { small?: boolean }) {
  return <img src={logo.url} alt="Ouviria" width={900} height={296} decoding="async" className={small ? "h-8 w-auto" : "h-11 w-auto"} />;
}
