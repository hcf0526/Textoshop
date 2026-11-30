import { useStudyStore } from "../../../study/StudyModel";
import { useModelStore } from "../../Model";
import { PromptParserUtils } from "../../utils/PromptParserUtils";
import { TextUtils } from "../../utils/TextUtils";
import { PromptTool } from "./PromptTool";

// 前后文各取的字符数，文档较长时也只发送选中文字附近的内容
const CONTEXT_CHARS = 500;

export class TextPrompter extends PromptTool<string, string, string> {
    previousText: string;
    followingText: string;

    constructor(originalText: string, previousText: string, followingText: string) {
        super(originalText);
        this.previousText = previousText.slice(-CONTEXT_CHARS);
        this.followingText = followingText.slice(0, CONTEXT_CHARS);
    }

    execute(action : string): Promise<string> {
        useStudyStore.getState().logEvent("PROMPT_TOOL_EXECUTED", { className: this.constructor.name, input: this.input, parameters: action });

        const prompt = `Text before:
"""${this.previousText}"""

Text after:
"""${this.followingText}"""

Selected text:
"""${this.input}"""

Instruction:
"""${action}"""

Rewrite the selected text following the instruction so that it fits between the text before and the text after.
Keep the same language as the original text unless the instruction says otherwise.
Respond with a JSON object with the property 'text' containing only the rewritten selected text.`;

        return useModelStore.getState().executePrompt({ prompt: prompt, json: true }).then(result => {
            // 格式异常时报错，任务记为失败，避免把多余内容写进正文，按指令删除时允许返回空文字
            const textObject = PromptParserUtils.parseJSON(result.result);
            const text = textObject?.text;
            if (typeof text !== "string") {
                throw new Error("Prompt result must contain a text property");
            }
            return TextUtils.getFittingString(text, this.input);
        });
    }
}
