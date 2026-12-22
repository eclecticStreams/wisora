import Image from "next/image";
export function Logo({ size = 36, withName = true }: { size?: number; withName?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <Image src="/logo-mark.png" alt="" width={size} height={Math.round(size * 0.54)} priority style={{ height: "auto" }} />
      {withName && <span className="text-xl font-bold tracking-tight">Wisora</span>}
    </span>
  );
}
