import type { PulseLang } from "../i18n/lang";
import { CRITERION_IMPORTANCE } from "./criterionImportance";
import { CRITERION_IMPORTANCE_ES } from "./criterionImportanceEs";
import { CRITERION_IMPORTANCE_PT } from "./criterionImportancePt";

/** Why a criterion matters, in the reader's language (English when a translation is missing). */
export const importanceOf = (id: string, lang: PulseLang): string | undefined =>
  (lang === "pt" ? CRITERION_IMPORTANCE_PT[id] : lang === "es" ? CRITERION_IMPORTANCE_ES[id] : undefined) ?? CRITERION_IMPORTANCE[id];
