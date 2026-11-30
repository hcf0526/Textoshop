import { useStudyStore } from "../../../study/StudyModel";
import { cachedRequest } from "../../PromptCache";
import { ToneLevel, useModelStore } from "../../Model";
import { PromptParserUtils } from "../../utils/PromptParserUtils";
import { TextUtils } from "../../utils/TextUtils";
import { PromptTool } from "./PromptTool";

export class TextToneChanger extends PromptTool<string, ToneLevel[], string> {
    initialTone: ToneLevel[];

    constructor(originalText: string, initialTone: ToneLevel[]) {
        super(originalText);
        this.initialTone = initialTone;
        this.cache.set(JSON.stringify(initialTone), originalText);
    }

    override cachedExecute(newTone: ToneLevel[]): Promise<string> {
        const cacheKey = JSON.stringify(["tone-change", this.input, this.initialTone, newTone]);
        return cachedRequest(cacheKey, () => this.execute(newTone)).then((result) => {
            this.cache.set(JSON.stringify(newTone), result);
            return result;
        });
    }

    execute(newTone: ToneLevel[]): Promise<string> {
        useStudyStore.getState().logEvent("PROMPT_TOOL_EXECUTED", { className: this.constructor.name, input: this.input, parameters: newTone });

        const text = this.input;

        let prompt = `${text}\n\nRewrite the sentence with the following tones:`;
        let isDifferent = false;

        for (const tone of newTone) {
            // Find the initial value if there is one
            const initialTone = this.initialTone.find(t => t.lowAdjective === tone.lowAdjective && t.highAdjective === tone.highAdjective);
            const initialValue = initialTone ? initialTone.value : 5;

            if (tone.value !== initialValue) {
                prompt += `\n- On a scale from 0 being ${tone.lowAdjective} and 10 being ${tone.highAdjective}, this is currently a ${initialValue} => change it to a ${tone.value} by making it more ${tone.value > 5 ? tone.highAdjective : tone.lowAdjective}\n`;
                isDifferent = true;
            }
        }

        if (!isDifferent) {
            // Seems like all the values are identical to the initial ones, we do not do anything
            return new Promise<string>((resolve, reject) => {
                resolve(text);
            });
        }

        return useModelStore.getState().executePrompt({ prompt: prompt + "\nKeep the same language as the original text.\nRespond with a JSON object with the property 'sentence'", json: true }).then(result => {
            //const newText = TextUtils.getFittingString(result.result, text);
            // 格式异常时报错，任务记为失败，避免把原文当作改写结果
            const sentenceObject = PromptParserUtils.parseJSON(result.result);
            const sentence = sentenceObject?.sentence;
            if (typeof sentence !== "string" || sentence.trim().length === 0) {
                throw new Error("Tone change result must contain a non-empty sentence");
            }
            return TextUtils.getFittingString(sentence, text);
        });
    }
}
