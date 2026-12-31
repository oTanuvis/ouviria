import logo from "@/assets/ouviria-logo-branco.png.asset.json";
import lightLogo from "@/assets/ouviria-logo-preto.png.asset.json";

/** Official logos follow the page theme before hydration. */
export function Brand({ small = false }: { small?: boolean }) {
  const size = small ? "h-8 w-auto" : "h-11 w-auto";
  return <span className="inline-flex shrink-0"><img src={logo.url} alt="Ouviria" width={900} height={296} decoding="async" className={`theme-dark-logo ${size}`} /><img src={lightLogo.url} alt="Ouviria" width={900} height={296} decoding="async" className={`theme-light-logo ${size}`} /></span>;
}
