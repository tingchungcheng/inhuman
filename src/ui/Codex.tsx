import { useMemo, useState } from "react";
import { ENEMIES } from "../game/content/enemies";
import { ITEMS } from "../game/content/items";
import { RARITY_COLOR, REDS, byRarity, itemRarity, weaponRarity } from "../game/content/rarity";
import { STAGES, STAGE_BY_ID, stageEnemies, type StageId } from "../game/content/stages";
import type { EnemyDef } from "../game/content/types";
import { WEAPONS } from "../game/content/weapons";
import { weaponGif } from "../game/render/weaponSprites";
import { redDesc, redName } from "../game/simulation/progression";
import { enemyColor, enemyName, itemDesc, itemName, weaponColor, weaponDesc, weaponGlyph, weaponName } from "../i18n/content";
import { tr } from "../i18n/lang";
import { buildingName, type BuildingId } from "../i18n/mapText";
import { Btn, Seg } from "./Button";
import { buildingPortraits } from "./buildingPortrait";
import { enemyPortraits } from "./enemyPortrait";
import { RarityTag } from "./RarityTag";
import { RedSticker } from "./RedSticker";
import { comingSoon } from "./stageArt";
import { forTouch } from "./touch";

type Tab = "weapons" | "items" | "enemies" | "buildings";

/** Enemies of a stage. The ones only met in events or on roofs are listed under the first stage. */
export function codexEnemies(stage: StageId): EnemyDef[] {
  const ids = stageEnemies(stage);
  if (stage === 1) {
    const known = new Set(STAGES.flatMap((s) => stageEnemies(s.id)));
    const bosses = ids.filter((id) => ENEMIES.find((e) => e.id === id)?.behavior === "boss");
    const rest = ENEMIES.filter((e) => !known.has(e.id)).map((e) => e.id);
    ids.splice(ids.length - bosses.length, bosses.length, ...rest, ...bosses);
  }
  return ids.map((id) => ENEMIES.find((e) => e.id === id)!);
}

export function Codex() {
  const [tab, setTab] = useState<Tab>("weapons");
  const [stage, setStage] = useState<StageId>(1);
  const staged = tab === "enemies" || tab === "buildings";
  return (
    <div className="codex">
      <Seg
        value={tab}
        options={[
          { v: "weapons", label: tr("武器", "Weapons") },
          { v: "items", label: tr("道具", "Items") },
          { v: "enemies", label: tr("敌人", "Enemies") },
          { v: "buildings", label: tr("建筑", "Buildings") },
        ]}
        onChange={setTab}
      />
      {staged && (
        <div className="cstages" role="radiogroup" aria-label={tr("大关", "Stage")}>
          {STAGES.map((s) => (
            <Btn key={s.id} size="sm" role="radio" aria-checked={stage === s.id} on={stage === s.id} onClick={() => setStage(s.id)}>
              <b>{s.id}</b>
              <span>{tr(s.name.zh, s.name.en)}</span>
            </Btn>
          ))}
        </div>
      )}
      {staged && !STAGE_BY_ID[stage].build ? (
        <div className="csoon info">
          <span>?</span>
          <b>{comingSoon()}</b>
        </div>
      ) : (
        <div className="cgrid" key={`${tab}${staged ? stage : ""}`}>
          {tab === "weapons" && <h4 className="chead">{tr("红色武器：大关 Boss 随机掉落，一局只能带一个", "Red ultimates: dropped at random by each stage's last boss, one per run")}</h4>}
          {tab === "weapons" &&
            REDS.map((r, i) => (
              <div key={r.id} className="ccard info isred" style={{ borderLeftColor: RARITY_COLOR.red, animationDelay: `${i * 0.025}s` }}>
                <RedSticker id={r.id} />
                <RarityTag r="red" />
                <b>{redName(r.id)}</b>
                <small>{forTouch(redDesc(r.id))}</small>
              </div>
            ))}
          {tab === "weapons" && <h4 className="chead">{tr("普通武器", "Regular weapons")}</h4>}
          {tab === "weapons" &&
            byRarity(WEAPONS, (w) => weaponRarity(w.id)).map((w, i) => (
              <div key={w.id} className="ccard info" style={{ borderLeftColor: RARITY_COLOR[weaponRarity(w.id)], animationDelay: `${i * 0.025}s` }}>
                {weaponGif(w.id) ? <img className="cgif" src={weaponGif(w.id)} alt="" /> : <span className="cglyph" style={{ color: weaponColor(w) }}>{weaponGlyph(w)}</span>}
                <RarityTag r={weaponRarity(w.id)} />
                <b>{weaponName(w)}</b>
                <small>{weaponDesc(w)}</small>
              </div>
            ))}
          {tab === "items" &&
            byRarity(ITEMS, (it) => itemRarity(it.id)).map((it, i) => (
              <div key={it.id} className={`ccard info ${it.cursed ? "cursed" : ""}`} style={{ borderLeftColor: RARITY_COLOR[itemRarity(it.id)], animationDelay: `${i * 0.025}s` }}>
                <RarityTag r={itemRarity(it.id)} />
                <b>{itemName(it)}</b>
                <small>{itemDesc(it)}</small>
              </div>
            ))}
          {tab === "enemies" && <EnemyCards stage={stage} />}
          {tab === "buildings" && <BuildingCards ids={STAGE_BY_ID[stage].build?.buildings ?? []} />}
        </div>
      )}
    </div>
  );
}

function EnemyCards({ stage }: { stage: StageId }) {
  const list = useMemo(() => codexEnemies(stage), [stage]);
  const pics = useMemo(() => enemyPortraits(list.map((e) => e.id)), [list]);
  return list.map((e, i) => (
    <div key={e.id} className={`ccard info ${e.behavior === "boss" ? "isboss" : ""}`} style={{ borderLeftColor: enemyColor(e), animationDelay: `${i * 0.025}s` }}>
      {pics[e.id] ? <img className="cpic" src={pics[e.id]} alt="" /> : <span className="cdot" style={{ background: enemyColor(e) }} />}
      <b>{enemyName(e)}</b>
      <small>
        {e.behavior === "boss" ? "BOSS" : `HP ${e.hp}`} · {tr("速度", "Speed")} {e.speed}
        {e.hover !== undefined && ` · ${tr("会飞", "flies")}`}
      </small>
    </div>
  ));
}

function BuildingCards({ ids }: { ids: BuildingId[] }) {
  const pics = useMemo(() => buildingPortraits(ids), [ids]);
  return ids.map((id, i) => (
    <div key={id} className="ccard info cbuild" style={{ animationDelay: `${i * 0.025}s` }}>
      {pics[id] && <img className="cpic" src={pics[id]} alt="" />}
      <b>{buildingName(id)}</b>
    </div>
  ));
}
