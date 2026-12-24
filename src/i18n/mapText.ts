import { tr } from "./lang";

/**
 * Everything written on the city itself. Signs in the world, mission text and
 * the big map all read from here, so a place has one name per language.
 */

/** Names by building theme. */
const BUILDINGS = {
  tower: ["科技大厦", "Tech Tower"],
  datacentre: ["数据中心", "Data Centre"],
  condo: ["公寓", "Condo"],
  mall: ["购物中心", "Mall"],
  shoplot: ["店屋", "Shop Lots"],
  mamak: ["嘛嘛档", "Mamak Stall"],
  store: ["便利店", "Mini Mart"],
  kopitiam: ["茶室", "Kopitiam"],
  university: ["大学", "University"],
  construction: ["工地", "Construction"],
  temple: ["庙", "Temple"],
  fountain: ["中央广场", "Central Plaza"],
  // stage 1
  twintowers: ["双子塔", "Twin Towers"],
  skytower: ["高塔", "Sky Tower"],
  lrt: ["轻快铁站", "LRT Station"],
  // stage 2
  ranger: ["护林站", "Ranger Station"],
  watchtower: ["瞭望塔", "Lookout Tower"],
  stilthouse: ["高脚木屋", "Stilt House"],
  canopy: ["树冠吊桥", "Canopy Walk"],
  batcave: ["蝙蝠洞", "Bat Cave"],
  pinnacles: ["石林尖峰", "The Pinnacles"],
  rafflesia: ["大王花", "Rafflesia"],
  gianttree: ["千年巨树", "Ancient Giant Tree"],
  boathouse: ["河边船屋", "River Boathouse"],
  treehouse: ["猩猩树屋", "Orangutan Treehouse"],
  townkopitiam: ["老街茶室", "Old Street Kopitiam"],
  woodshops: ["木板店屋", "Wooden Shophouses"],
  tamu: ["早市", "Morning Market"],
  // stage 4
  cubicles: ["格子间", "Cubicles"],
  meetingroom: ["会议室", "Meeting Room"],
  pantry: ["茶水间", "Pantry"],
  copier: ["复印机山", "Mount Photocopier"],
  servers: ["服务器机房", "Server Room"],
  ceo: ["老板办公室", "Boss's Office"],
  punchclock: ["打卡机", "Punch Clock"],
  vending: ["自动贩卖机", "Vending Machines"],
  lift: ["电梯间", "Lift Lobby"],
  kpiboard: ["KPI 看板", "KPI Board"],
} satisfies Record<string, [string, string]>;

/** Names of raised and sunken areas. */
const AREAS = {
  parking: ["停车场", "Car Park"],
  campus: ["大学平台", "University Terrace"],
  riverside: ["河畔公园", "Riverside Park"],
  site: ["工地", "Construction Site"],
  station: ["轻快铁站台", "LRT Platform"],
  skybridge: ["天桥平台", "Skybridge"],
  rooftop: ["商场裙楼顶", "Mall Rooftop"],
  karst: ["石灰岩山", "Limestone Hill"],
  ridge: ["密林山脊", "Jungle Ridge"],
  swamp: ["红树林沼泽", "Mangrove Swamp"],
  hillock: ["小山丘", "Hillock"],
  execdeck: ["高层楼层", "Executive Deck"],
  mezzanine: ["会议夹层", "Meeting Mezzanine"],
  serverpit: ["地下机房", "Server Pit"],
  lounge: ["休闲区", "Break Lounge"],
} satisfies Record<string, [string, string]>;

/** Sign boards that are not on a building. */
const SIGNS = {
  parking: ["P 停车场", "P Car Park"],
  exit: ["B  下一区 →", "B  Next Area →"],
  entrance: ["A  城市入口", "A  City Entrance"],
  street: ["大学路", "University Road"],
  coffee: ["咖啡 →", "Coffee →"],
} satisfies Record<string, [string, string]>;

/** Words on the props of map events. */
const PROPS = {
  deal: ["成交", "DEAL"],
  free: ["免费", "FREE"],
} satisfies Record<string, [string, string]>;

export type BuildingId = keyof typeof BUILDINGS;
export type AreaId = keyof typeof AREAS;

export const buildingName = (id: BuildingId): string => tr(...BUILDINGS[id]);
export const areaName = (id: AreaId): string => tr(...AREAS[id]);
export const signText = (id: keyof typeof SIGNS): string => tr(...SIGNS[id]);
export const propText = (id: keyof typeof PROPS): string => tr(...PROPS[id]);
