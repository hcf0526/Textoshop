import { useStudyStore } from "../../../study/StudyModel";
import { ToneLevel, useModelStore } from "../../Model";
import { PromptParserUtils } from "../../utils/PromptParserUtils";
import { PromptTool } from "./PromptTool";

export class TextTonePicker extends PromptTool<string, ToneLevel[], ToneLevel[]> {

    execute(currentTone: ToneLevel[]): Promise<ToneLevel[]> {
        useStudyStore.getState().logEvent("PROMPT_TOOL_EXECUTED", { className: this.constructor.name, input: this.input, parameters: currentTone });

        const text = this.input;

        let prompt = `${text}\n\nRate this sentence on ${currentTone.length} scales. Respond using JSON like`;

        const letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K'];
        prompt += "{" + currentTone.map((tone, index) => {
            return `${letters[index]}: /* rating on scale from 0 being ${tone.lowAdjective} to 10 being ${tone.highAdjective}*/`;
        }).join(",\n")+"}";

        return useModelStore.getState().executePrompt({ prompt: prompt, json: true }).then(result => {
            try {
                const pickedTone = PromptParserUtils.parseJSON(result.result);
                if (!pickedTone || typeof pickedTone !== "object" || Array.isArray(pickedTone)) {
                    throw new Error("Tone rating must be a JSON object");
                }

                const newTone = currentTone.map((tone) => ({ ...tone }));
                for (let index = 0; index < newTone.length; index++) {
                    const value = (pickedTone as Record<string, unknown>)[letters[index]];
                    if (typeof value !== "number" || !Number.isFinite(value)) {
                        throw new Error(`Tone rating ${letters[index]} must be a finite number`);
                    }
                    if (value < 0 || value > 10) {
                        throw new Error(`Tone rating ${letters[index]} must be between 0 and 10`);
                    }
                    newTone[index].value = Math.round(value);
                }
                return newTone;
            } catch (e) {
                console.error("Error while parsing JSON", e);
                throw e;
            }
        });
    }
}
