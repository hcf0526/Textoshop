import React from "react";
import { applyJob, completeJobUnchanged, failJob, startJob } from "../../PendingEdits";
import { MdHealing } from "react-icons/md";
import { TextRepair } from "../promptTools/TextRepair";
import { ToolTextSelectionEvent, ToolbarTool } from "./ToolbarTool";

export class RepairTool extends ToolbarTool {
    constructor() {
        super(RepairTool.getToolName());
    }

    getMarksClassname() : string {
        return "genericSelection" // Marks will use this class
    }

    getIcon() : React.ReactElement {
        return <MdHealing />
    }

    getIconHotspot(): { x: number; y: number; } {
        return { x: 8, y: 8 };
    }

    onTextSelected(event: ToolTextSelectionEvent): void {
        const text = event.range.toString()

        if (text.length > 1) {
            // 结果写回发请求时标记的原文，等待期间可以点别处或改写其他文字
            event.preventTextSelection = true;
            const job = startJob(event.editor, event.slateRange, this.getMarksClassname());
            if (!job) return;
            // 结果与原文相同时提示无需修改，不改动文字也不记撤销
            new TextRepair(text).execute().then((result) => {
                if (result.trim() === text.trim()) completeJobUnchanged(job);
                else applyJob(job, result, RepairTool.getToolName());
            }, (error) => {
                console.error(error);
                failJob(job);
            });
          }
    }

    static getToolName() : string {
        return "Repair / Fix Grammar";
    }


}