import { useStudyStore } from "../../../study/StudyModel";
import { useModelStore } from "../../Model";
import { PromptParserUtils } from "../../utils/PromptParserUtils";
import { TextUtils } from "../../utils/TextUtils";
import { PromptTool } from "./PromptTool";
import { CONTEXT_CHARS, smudgeTemperature } from "./TextSmudger";

// 具体化：把划过的文字改得更具体，强度越高补充的细节越多，适合扩写论述
const CONCRETIZE_LEVELS: { max: number, instruction: string }[] = [
    { max: 20, instruction: "Add one small clarifying detail." },
    { max: 40, instruction: "Add a concrete example or qualifier." },
    { max: 60, instruction: "Add examples, numbers and specifics to most claims." },
    { max: 80, instruction: "Expand with several concrete details and examples." },
    { max: 100, instruction: "Fully expand into a detailed, vivid passage." },
];

export class TextConcretizer extends PromptTool<string, void, string> {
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
        const instruction = (CONCRETIZE_LEVELS.find(level => this.strength <= level.max) ?? CONCRETIZE_LEVELS[CONCRETIZE_LEVELS.length - 1]).instruction;
        const prompt = `Text before:
"""${this.precedingText}"""

Text after:
"""${this.followingText}"""

Text to rewrite:
"""${text}"""

Rewrite only the text to rewrite to be more concrete and detailed, so that it reads naturally between the text before and the text after.
Concretization strength: ${this.strength} out of 100. ${instruction}
Keep the core meaning and the same language as the original text. The result may be longer than the original.
Any number, date, name or fact you invent that is not present in the original text must be wrapped in square brackets, for example [3 days] or [2024], so the author knows to verify it.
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
                throw new Error("Concretize result must contain a non-empty sentence");
            }
            return TextUtils.getFittingString(sentence, text);
        });
    }
}