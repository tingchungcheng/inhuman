/** Moving stickers for the red (mythic) powers, from Tenor (see CREDITS.md). To swap one, replace src/assets/red/<redId>.webp. */
const files = import.meta.glob("../assets/red/*.{webp,svg}", { eager: true, query: "?url", import: "default" }) as Record<string, string>;

export function RedSticker({ id }: { id: string }) {
  return <img className="red-sticker" src={files[`../assets/red/${id}.webp`] ?? files[`../assets/red/${id}.svg`]} alt="" draggable={false} />;
}
