import { useStudyStore } from "../../../study/StudyModel";
import { useModelStore } from "../../Model";
import { PromptParserUtils } from "../../utils/PromptParserUtils";
import { TextUtils } from "../../utils/TextUtils";
import { PromptTool } from "./PromptTool";

// 前后文各取的字符数，供模型判断改写结果能否与原文连贯
export const CONTEXT_CHARS = 300;

// 强度 0 到 100，按区间给出改写幅度说明
const STRENGTH_LEVELS: { max: number, instruction: string }[] = [
    { max: 20, instruction: "Make a minimal change. Replace only one or two words and keep everything else identical." },
    { max: 40, instruction: "Make a light change. Replace a few words or short phrases and keep the sentence structure." },
    { max: 60, instruction: "Make a moderate change. Rephrase parts of the text and you may reorder clauses." },
    { max: 80, instruction: "Make a strong change. Rephrase most of the text with different wording and sentence structure." },
    { max: 100, instruction: "Rewrite the text completely with new wording and structure." },
];

export function smudgeInstruction(strength: number): string {
    return (STRENGTH_LEVELS.find(level => strength <= level.max) ?? STRENGTH_LEVELS[STRENGTH_LEVELS.length - 1]).instruction;
}

// 涂抹每次都给出新版本，因此请求跳过缓存，强度越高随机性越大
export function smudgeTemperature(strength: number): number {
    return Math.round((0.3 + 0.7 * strength / 100) * 100) / 100;
}

export class TextSmudger extends PromptTool<string, void, string> {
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
        const prompt = `Text before:
"""${this.precedingText}"""

Text after:
"""${this.followingText}"""

Text to rewrite:
"""${text}"""

Rewrite only the text to rewrite so that it reads naturally between the text before and the text after.
Rewrite strength: ${this.strength} out of 100. ${smudgeInstruction(this.strength)}
Keep the meaning, the same language as the original text and a similar length.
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
                throw new Error("Smudge result must contain a non-empty sentence");
            }
            return TextUtils.getFittingString(sentence, text);
        });
    }
}
