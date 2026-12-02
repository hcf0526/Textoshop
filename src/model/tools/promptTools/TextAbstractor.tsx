import { useStudyStore } from "../../../study/StudyModel";
import { useModelStore } from "../../Model";
import { PromptParserUtils } from "../../utils/PromptParserUtils";
import { TextUtils } from "../../utils/TextUtils";
import { PromptTool } from "./PromptTool";
import { CONTEXT_CHARS, smudgeTemperature } from "./TextSmudger";

// 概括：把划过的文字改得更笼统简洁，强度越高收起的细节越多，适合摘要与开场
const ABSTRACT_LEVELS: { max: number, instruction: string }[] = [
    { max: 20, instruction: "Tighten the wording slightly but keep nearly all details." },
    { max: 40, instruction: "Drop minor details and examples, keep the main points." },
    { max: 60, instruction: "Summarize into a concise general statement, dropping most specifics." },
    { max: 80, instruction: "Compress into one or two general sentences." },
    { max: 100, instruction: "Reduce to the bare gist in a single short sentence." },
];

export class TextAbstractor extends PromptTool<string, void, string> {
    precedingText: string;
    followingText: string;
    strength: number;

    constructor(originalText: string, precedingText: string, followingText: string, strength: number) {
        super(originalText);
        this.precedingText = precedingText.slice(-CONTEXT_CHARS);
        this.followingText = followingText.slice(0, CONTEXT_CHARS);
        this.strength = Math.min(100, Math.max(0, strength));
    }

    execute(): Promise<string> {
        useStudyStore.getState().logEvent("PROMPT_TOOL_EXECUTED", { className: this.constructor.name, input: this.input, parameters: this.strength });

        const text = this.input;
        const instruction = (ABSTRACT_LEVELS.find(level => this.strength <= level.max) ?? ABSTRACT_LEVELS[ABSTRACT_LEVELS.length - 1]).instruction;
        const prompt = `Text before:
"""${this.precedingText}"""

Text after:
"""${this.followingText}"""

Text to rewrite:
"""${text}"""

Rewrite only the text to rewrite to be more general and concise, so that it reads naturally between the text before and the text after.
Abstraction strength: ${this.strength} out of 100. ${instruction}
Keep the core meaning and the same language as the original text. The result may be shorter than the original.
Respond with a JSON object with the property 'sentence' containing only the rewritten text.`;

        return useModelStore.getState().executePrompt({
            prompt: prompt,
            json: true,
            temperature: smudgeTemperature(this.strength),
            skipCache: true,
        }).then(result => {
            // 格式异常时报错，任务记为失败，避免把多余内容写进正文
            const sentenceObject = PromptParserUtils.parseJSON(result.result);
            const sentence = sentenceObject?.sentence;
            if (typeof sentence !== "string" || sentence.trim().length === 0) {
                throw new Error("Abstract result must contain a non-empty sentence");
            }
            return TextUtils.getFittingString(sentence, text);
        });
    }
}