import { useStudyStore } from "../../../study/StudyModel";
import { useModelStore } from "../../Model";
import { PromptParserUtils } from "../../utils/PromptParserUtils";
import { TextUtils } from "../../utils/TextUtils";
import { PromptTool } from "./PromptTool";

const GAP = "<gap>";

// 输入为删除后句子的前后两段，GAP 标出删除位置，模型只调整删除处附近的字让句子通顺
export class TextEraser extends PromptTool<{start: string, end: string}, void, string> {
    execute(): Promise<string> {
        useStudyStore.getState().logEvent("PROMPT_TOOL_EXECUTED", { className: this.constructor.name, input: this.input });

        const remaining = this.input.start + this.input.end;
        const prompt = `Sentence:
"""${this.input.start}${GAP}${this.input.end}"""

Some words were deleted from the sentence at ${GAP}.
Remove the ${GAP} marker and make the sentence grammatical and natural.
Only adjust the words right next to ${GAP} and keep the rest of the sentence unchanged.
Do not add new content words and do not restore the deleted words.
Keep the same language as the original text.
Respond with a JSON object with the property 'sentence' containing only the fixed sentence.`;

        return useModelStore.getState().executePrompt({ prompt: prompt, json: true }).then(result => {
            // 格式异常时报错，任务记为失败，已删除的文字保持删除
            const sentenceObject = PromptParserUtils.parseJSON(result.result);
            const sentence = sentenceObject?.sentence;
            if (typeof sentence !== "string" || sentence.trim().length === 0) {
                throw new Error("Eraser result must contain a non-empty sentence");
            }
            return TextUtils.getFittingString(sentence.split(GAP).join(""), remaining);
        });
    }
}
