import Image from "next/image";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-6 py-24 text-center">
      <Image src="/pal/grind.svg" alt="Pal, the GrindPal mascot" width={160} height={160} priority />
      <h1 className="font-brand text-6xl tracking-tight text-ink sm:text-7xl">
        grind<span className="text-primary">pal</span>
      </h1>
      <p className="max-w-md text-lg text-muted">
        Your smart study space, with an AI pal for the grind.
      </p>
    </main>
  );
}
