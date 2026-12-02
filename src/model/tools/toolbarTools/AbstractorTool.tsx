import React from "react";
import { MdBlurOn, MdChangeHistory } from "react-icons/md";
import { TextAbstractor } from "../promptTools/TextAbstractor";
import { TextConcretizer } from "../promptTools/TextConcretizer";
import { SmudgeTool } from "./SmudgeTool";

// 概括：涂抹组变体，对应 PS 模糊，把划过的文字改得更笼统简洁
// 划选、强度与写回逻辑继承涂抹，只替换提示词
export class AbstractorTool extends SmudgeTool {
    constructor() {
        super(AbstractorTool.getToolName());
    }

    getIcon(): React.ReactElement {
        return <MdBlurOn />;
    }

    getIconHotspot(): { x: number; y: number } {
        return { x: 8, y: 8 };
    }

    static getToolName(): string {
        return "Abstract";
    }

    protected executeModification(text: string, precedingText: string, followingText: string, strength: number): Promise<string> {
        return new TextAbstractor(text, precedingText, followingText, strength).execute();
    }
}

// 具体化：涂抹组变体，对应 PS 锐化，补充例子与细节，新增事实以 [ ] 括起提醒核对
export class ConcretizerTool extends SmudgeTool {
    constructor() {
        super(ConcretizerTool.getToolName());
    }

    getIcon(): React.ReactElement {
        return <MdChangeHistory />;
    }

    getIconHotspot(): { x: number; y: number } {
        return { x: 8, y: 8 };
    }

    static getToolName(): string {
        return "Concretize";
    }

    protected executeModification(text: string, precedingText: string, followingText: string, strength: number): Promise<string> {
        return new TextConcretizer(text, precedingText, followingText, strength).execute();
    }
}