import Image from "next/image";

export default function Logo({ width = 104 }: { width?: number }) {
  // Both wordmark files include 14% transparent padding on either side.
  return (
    <span
      className="inline-block align-middle"
      style={{ marginInline: -Math.round(width * 0.14) }}
    >
      <Image
        src="/logo-dark.svg"
        width={width}
        height={Math.round((width * 232) / 716)}
        alt="Knowy"
        className="dark:hidden"
      />
      <Image
        src="/logo-light.svg"
        width={width}
        height={Math.round((width * 227) / 731)}
        alt="Knowy"
        className="hidden dark:block"
      />
    </span>
  );
}
