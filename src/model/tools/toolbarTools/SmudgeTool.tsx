import { ToolTextSelectionEvent, ToolbarTool } from "./ToolbarTool";
import { runJob, startJob } from "../../PendingEdits";
import { BsFillHandIndexThumbFill } from "react-icons/bs";
import React from "react";
import { TextSmudger } from "../promptTools/TextSmudger";
import { useToolSettingsStore } from "../../ToolSettingsModel";

// 涂抹强度在右侧的涂抹强度窗口调整，0 为微调用词，100 为整体重写
export class SmudgeTool extends ToolbarTool {
    constructor(name: string = SmudgeTool.getToolName()) {
        super(name);
    }

    getMarksClassname() : string {
        return "smudge" // Marks will use this class
    }

    getIcon() : React.ReactElement {
        return <BsFillHandIndexThumbFill />
    }

    getIconHotspot(): { x: number; y: number; } {
        return { x: 6, y: 0 };
    }

    isSelectionOpaque(): boolean {
        return true;
    }

    // 组内变体工具（概括、具体化）替换此方法即可换提示词，划选与强度逻辑共用
    protected executeModification(text: string, precedingText: string, followingText: string, strength: number): Promise<string> {
        return new TextSmudger(text, precedingText, followingText, strength).execute();
    }

    onTextSelected(event: ToolTextSelectionEvent): void {
        const text = event.range.toString()

        if (text.length > 1) {
            // 结果写回发请求时标记的原文，等待期间可以点别处或改写其他文字
            event.preventTextSelection = true;
            const precedingText = event.precedingRange.toString();
            const followingText = event.followingRange.toString();
            const strength = useToolSettingsStore.getState().smudgeStrength;
            const job = startJob(event.editor, event.slateRange, this.getMarksClassname());
            if (!job) return;
            runJob(job, this.executeModification(text, precedingText, followingText, strength), this.name);
          }
    }

    static getToolName() : string {
        return "Smudge";
    }
}
