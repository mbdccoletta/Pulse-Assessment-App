// ui/app/ai/smartReport.ts
//
// Smart Report — dynamic, intelligent reports generated from a free-text
// user request via Davis CoPilot (Dynatrace Assist).
//
// Two delivery paths, both fed by the SAME guardrail-safe prompt builder
// (../ai/reportPrompt.ts — question-form, plain check names, no internal
// codes):
//   1. Open in Assist  — native intent to the Dynatrace Assist app
//      (handled by ../ai/assistIntent.ts at the call site).
//   2. Generate PDF    — this module calls the Davis CoPilot SDK directly,
//      returns the markdown answer, and the caller renders it through
//      ../reports/aiNarrativePdf.ts into the app's PDF shell.
//
// The call only happens on explicit submit: nothing is sent to Davis CoPilot
// until the user asks for the report.

import { copilotClient } from "@dynatrace-sdk/client-davis-copilot";
import { buildReportPrompt, type ReportContext } from "./reportPrompt";
import { classifyError, type DavisError } from "./davisError";
import { ORIGIN_APP_ID } from "./assistIntent";

export type SmartReportResult =
  | { ok: true; markdown: string }
  | { ok: false; err: DavisError };

/** Question-form starters — imperative phrasing trips GUARDRAIL_CHECK. */
export const SMART_REPORT_SUGGESTIONS: { label: string; ask: string }[] = [
  {
    label: "Board briefing",
    ask: "What would a board-level briefing of our observability posture look like: where we are strong, where the exposure is according to the unmet criteria, and one clear ask at the end?",
  },
  {
    label: "Team plan",
    ask: "How should each team act on this assessment? Which capability does each stream of work belong to, in what order, and what does each change make visible or possible?",
  },
  {
    label: "Risk narrative",
    ask: "Which gaps in this assessment expose us to the most operational risk, and what is the story behind each one — what could go wrong, and how would we notice today?",
  },
  {
    label: "Value story",
    ask: "How do I present the value we already get from Dynatrace to leadership, using the strongest capabilities in this assessment as evidence?",
  },
];

const SUGGESTIONS_PT: { label: string; ask: string }[] = [
  { label: "Briefing para a diretoria", ask: "Como seria um briefing para a diretoria sobre a nossa postura de observabilidade: onde somos fortes, onde está a exposição segundo os critérios não atendidos, e um pedido claro no final?" },
  { label: "Plano por time", ask: "Como cada time deve agir sobre esta avaliação? A que capacidade pertence cada frente de trabalho, em que ordem, e o que cada mudança torna visível ou possível?" },
  { label: "Narrativa de risco", ask: "Quais lacunas desta avaliação nos expõem ao maior risco operacional, e qual é a história por trás de cada uma — o que pode dar errado e como perceberíamos hoje?" },
  { label: "História de valor", ask: "Como apresento à liderança o valor que já obtemos da Dynatrace, usando como evidência as capacidades mais fortes desta avaliação?" },
];

const SUGGESTIONS_ES: { label: string; ask: string }[] = [
  { label: "Resumen para el directorio", ask: "¿Cómo sería un resumen para el directorio sobre nuestra postura de observabilidad: dónde somos fuertes, dónde está la exposición según los criterios no cumplidos, y un pedido claro al final?" },
  { label: "Plan por equipo", ask: "¿Cómo debe actuar cada equipo sobre esta evaluación? ¿A qué capacidad pertenece cada frente de trabajo, en qué orden, y qué hace visible o posible cada cambio?" },
  { label: "Narrativa de riesgo", ask: "¿Qué brechas de esta evaluación nos exponen al mayor riesgo operativo, y cuál es la historia detrás de cada una — qué podría salir mal y cómo lo notaríamos hoy?" },
  { label: "Historia de valor", ask: "¿Cómo presento al liderazgo el valor que ya obtenemos de Dynatrace, usando como evidencia las capacidades más fuertes de esta evaluación?" },
];

/** The suggestions in the reader's language (the question is sent as written, so Davis CoPilot answers in it too). */
export const smartReportSuggestions = (lang: "en" | "pt" | "es"): { label: string; ask: string }[] =>
  lang === "pt" ? SUGGESTIONS_PT : lang === "es" ? SUGGESTIONS_ES : SMART_REPORT_SUGGESTIONS;

/**
 * Ask Davis CoPilot for a report-shaped markdown answer grounded in the
 * assessment. One call, no cache — smart reports are request-specific.
 */
export async function generateSmartReportText(
  ctx: ReportContext,
  userAsk: string,
): Promise<SmartReportResult> {
  const { text, instruction } = buildReportPrompt(ctx, userAsk);
  try {
    const resp = await copilotClient.recommenderConversation({
      body: {
        text,
        context: [
          { type: "instruction", value: instruction },
          { type: "document-retrieval", value: "dynatrace" },
        ],
        annotations: {
          origin_app: ORIGIN_APP_ID,
          prompt_version: "smart-report-v2",
        },
      },
    });

    if (Array.isArray(resp)) {
      return { ok: false, err: { status: 0, message: "Unexpected event-stream response", hint: "Davis returned a streaming response when JSON was expected." } };
    }
    if (!resp || resp.status === "FAILED" || !resp.text) {
      const metaSummary = resp?.metadata ? ` Metadata: ${JSON.stringify(resp.metadata).slice(0, 200)}` : "";
      return {
        ok: false,
        err: {
          status: 0,
          message: `Response status: ${resp?.status ?? "empty"}.${metaSummary}`,
          hint: "Davis processed the request but produced no usable answer. Rephrase the request as a question (What/How/Which) and try again.",
        },
      };
    }
    return { ok: true, markdown: resp.text };
  } catch (err) {
    return { ok: false, err: classifyError(err) };
  }
}
