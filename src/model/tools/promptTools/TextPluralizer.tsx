import { useStudyStore } from "../../../study/StudyModel";
import { useModelStore } from "../../Model";
import { NotApplicableError } from "../../PendingEdits";
import { TextUtils } from "../../utils/TextUtils";
import { PromptTool } from "./PromptTool";

export enum TextPluralizerType {
    SINGULARIZE,
    PLURALIZE
}

export class TextPluralizer extends PromptTool<{start: string, text: string, end: string}, TextPluralizerType, string> {
    execute(type : TextPluralizerType): Promise<string> {
        useStudyStore.getState().logEvent("PROMPT_TOOL_EXECUTED", { className: this.constructor.name, input: this.input, parameters: type });

        const label = type === TextPluralizerType.SINGULARIZE ? "PART_TO_SINGULAR" : "PART_TO_PLURAL";
        let prompt = `${this.input.start.trim()} ${label} ${this.input.end.trim()}\n\n` + `${label}: ${this.input.text.trim()}\n\nRewrite this text by ${type === TextPluralizerType.PLURALIZE ? "pluralizing" : "singularizing"} ${label}. Keep the same language as the original text. Judge ${label} itself, not the surrounding text: if it is Chinese, or its language has no number inflection (Chinese nouns do not change form for singular or plural), reply with exactly NOT_APPLICABLE and nothing else.`;

        return useModelStore.getState().executePrompt({ prompt: prompt }).then(result => {
            // 模型判定中文等语言没有单复数变化，提示中文不适用而不改动文字
            if (result.result.trim().toUpperCase() === 'NOT_APPLICABLE') throw new NotApplicableError();
            const newText = TextUtils.getFittingString(result.result, this.input.start + this.input.text + this.input.end);
            return newText;
        });
    }
}