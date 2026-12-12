import { useMemo } from "react";

import { DESIGNS, layOut, type DocumentValues, type FontKey, type Item, type Page } from "./layout";

const FONTS: Record<FontKey, { family: string; weight: number }> = {
  sans: { family: "var(--font-sans)", weight: 400 },
  sans_semibold: { family: "var(--font-sans)", weight: 600 },
  serif: { family: "var(--font-serif)", weight: 400 },
  mono: { family: "var(--font-mono)", weight: 400 },
  mono_medium: { family: "var(--font-mono)", weight: 500 },
};

const { width: PAGE_WIDTH, height: PAGE_HEIGHT } = DESIGNS.page;

function Drawn({ item, logoUrl }: { item: Item; logoUrl: string | null }) {
  if (item.kind === "block") {
    return <rect x={item.x} y={item.y} width={item.width} height={item.height} rx={item.radius} fill={item.color} />;
  }
  if (item.kind === "logo") {
    if (logoUrl === null) return null;
    return <image href={logoUrl} x={item.x} y={item.y} width={item.width} height={item.height} />;
  }
  const font = FONTS[item.font];
  const turned = item.angle ? `rotate(${-item.angle} ${item.x} ${item.y})` : undefined;
  return (
    <text
      x={item.x}
      y={item.y}
      fill={item.color}
      fillOpacity={item.opacity}
      fontSize={item.size}
      textAnchor={item.anchor}
      transform={turned}
      xmlSpace="preserve"
      aria-hidden={item.angle ? true : undefined}
      style={{
        fontFamily: font.family,
        fontWeight: font.weight,
        whiteSpace: "pre",
        fontKerning: "none",
        fontVariantLigatures: "none",
      }}
    >
      {item.text}
    </text>
  );
}

function PageDrawn({
  items,
  title,
  number,
  of,
  logoUrl,
}: {
  items: Page;
  title: string;
  number: number;
  of: number;
  logoUrl: string | null;
}) {
  return (
    <div className="overflow-hidden rounded-[4px]">
      <svg
        viewBox={`0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}`}
        width="100%"
        role="img"
        aria-label={`${title} preview, page ${number} of ${of}`}
        className="block"
      >
        <rect width={PAGE_WIDTH} height={PAGE_HEIGHT} fill={DESIGNS.colors.paper} />
        {items.map((item, index) => (
          <Drawn key={index} item={item} logoUrl={logoUrl} />
        ))}
      </svg>
    </div>
  );
}

type Props = {
  values: DocumentValues;
  logoUrl: string | null;
  pages?: number;
};

export function DocumentDrawing({ values, logoUrl, pages }: Props) {
  const laidOut = useMemo(() => layOut(values), [values]);
  const shown = pages === undefined ? laidOut : laidOut.slice(0, pages);
  const title = DESIGNS.kinds[values.kind].words.title;
  return (
    <div className="flex flex-col gap-6">
      {shown.map((items, index) => (
        <PageDrawn key={index} items={items} title={title} number={index + 1} of={laidOut.length} logoUrl={logoUrl} />
      ))}
    </div>
  );
}
