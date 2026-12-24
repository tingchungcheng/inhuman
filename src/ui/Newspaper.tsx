import type { Bilingual, QuizItem } from "../game/content/types";
import { getLang, tr } from "../i18n/lang";

/** Quiz pictures: src/assets/quiz/<question id>.<any image type>. */
const FILES = import.meta.glob<string>("../assets/quiz/*.{webp,png,jpg,jpeg,gif}", { eager: true, query: "?url", import: "default" });
const PICTURES = Object.fromEntries(Object.entries(FILES).map(([path, url]) => [path.replace(/^.*\/|\.\w+$/g, ""), url]));

const say = (t: Bilingual) => tr(t.zh, t.en);

function formatDate(iso: string): string {
  const day = new Date(`${iso}T00:00:00Z`);
  return new Intl.DateTimeFormat(getLang() === "zh" ? "zh-CN" : "en-GB", { dateStyle: "long", timeZone: "UTC" }).format(day);
}

/** The fact check shown after a quiz answer, as a clipping from the cats' own newspaper. */
export function Newspaper({ item }: { item: QuizItem }) {
  const picture = PICTURES[item.id];
  return (
    <article className="news">
      <header>
        <b>{tr("猫猫日报", "The Daily Meow")}</b>
        <span>{tr("事实查核", "FACT CHECK")}</span>
      </header>
      <div className="news-line">
        <time dateTime={item.date}>{formatDate(item.date)}</time>
        <span>{say(item.place)}</span>
      </div>
      <h3>{say(item.headline)}</h3>
      <div className="news-cols">
        {picture && (
          <figure>
            <img src={picture} alt={item.caption ? say(item.caption) : say(item.headline)} />
            {item.caption && <figcaption>{say(item.caption)}</figcaption>}
          </figure>
        )}
        <div>
          <p className="news-answer">{tr("答案：", "Answer: ")}{say(item.answer)}</p>
          <p>{say(item.body)}</p>
        </div>
      </div>
      <footer>
        {tr("来源：", "Source: ")}
        <a href={item.source.url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>{item.source.name}</a>
      </footer>
    </article>
  );
}
