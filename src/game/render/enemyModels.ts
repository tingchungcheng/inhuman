import { CAT_MOB_MODELS } from "./catModels";
import type { Model } from "./characters";
import { STAGE_MODELS } from "./stageModels";

/** Every enemy of the cat game, by enemy id. */
export const CAT_ENEMY_MODELS: Record<string, Model> = { ...CAT_MOB_MODELS, ...STAGE_MODELS };
