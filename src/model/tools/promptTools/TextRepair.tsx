import { useStudyStore } from "../../../study/StudyModel";
import { useModelStore } from "../../Model";
import { PromptParserUtils } from "../../utils/PromptParserUtils";
import { TextUtils } from "../../utils/TextUtils";
import { PromptTool } from "./PromptTool";

export class TextRepair extends PromptTool<string, void, string> {
    execute(): Promise<string> {
        useStudyStore.getState().logEvent("PROMPT_TOOL_EXECUTED", { className: this.constructor.name, input: this.input });

        const text = this.input;
        const prompt = `Text:
"""${text}"""

Correct only grammar, spelling and punctuation errors in the text.
Make the smallest possible changes. Keep the wording, style, tone and meaning unchanged.
If the text has no errors, return it exactly as it is.
Keep the same language as the original text.
Respond with a JSON object with the property 'sentence' containing only the corrected text.`;

        return useModelStore.getState().executePrompt({ prompt: prompt, json: true }).then(result => {
            // 格式异常时报错，任务记为失败，避免把多余内容写进正文
            const sentenceObject = PromptParserUtils.parseJSON(result.result);
            const sentence = sentenceObject?.sentence;
            if (typeof sentence !== "string" || sentence.trim().length === 0) {
                throw new Error("Repair result must contain a non-empty sentence");
            }
            return TextUtils.getFittingString(sentence, text);
        });
    }
}
