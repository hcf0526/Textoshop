import { useStudyStore } from "../../../study/StudyModel";
import { useModelStore } from "../../Model";
import { NotApplicableError } from "../../PendingEdits";
import { TextUtils } from "../../utils/TextUtils";
import { PromptTool } from "./PromptTool";

export type TextTenseChangerType = "PAST" | "PRESENT" | "FUTURE";

export class TextTenseChanger extends PromptTool<{start: string, text: string, end: string}, TextTenseChangerType, string> {
    execute(type : TextTenseChangerType): Promise<string> {
        useStudyStore.getState().logEvent("PROMPT_TOOL_EXECUTED", { className: this.constructor.name, input: this.input , parameters: type});

        const tense = type.toString().toLowerCase();
        const label = "PART_TO_" + tense.toUpperCase();
        let prompt = `${this.input.start.trim()} ${label} ${this.input.end.trim()}\n\n` + `${label}: ${this.input.text.trim()}\n\nRewrite this text by changing ${label} to the ${tense} tense. Keep the same language as the original text. Judge ${label} itself, not the surrounding text: if it is Chinese, or its language has no tense inflection (Chinese verbs do not change form for tense), reply with exactly NOT_APPLICABLE and nothing else.`;

        return useModelStore.getState().executePrompt({ prompt: prompt }).then(result => {
            // 模型判定中文等语言没有时态变化，提示中文不适用而不改动文字
            if (result.result.trim().toUpperCase() === 'NOT_APPLICABLE') throw new NotApplicableError();
            const newText = TextUtils.getFittingString(result.result, this.input.start + this.input.text + this.input.end);
            return newText;
        });
    }
}