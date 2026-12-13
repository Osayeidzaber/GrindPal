import Image from "next/image";
import Link from "next/link";

type BrandLogoProps = {
  href: string;
  className?: string;
  size?: number;
  transitionTypes?: string[];
};

/** Shared GrindPal icon + wordmark ("Grind" in white, "Pal" in hot pink). */
export function BrandLogo({ href, className, size = 36, transitionTypes }: BrandLogoProps) {
  return (
    <Link
      href={href}
      className={className ? `gp-logo ${className}` : "gp-logo"}
      transitionTypes={transitionTypes}
      aria-label="GrindPal home"
    >
      <Image
        src="/pal/png/grind-256.png"
        alt=""
        width={size}
        height={size}
        className="gp-logo-img"
      />
      <span>
        Grind<b className="gp-logo-pal">Pal</b>
      </span>
    </Link>
  );
}
