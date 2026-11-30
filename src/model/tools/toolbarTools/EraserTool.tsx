import React from "react";
import { FaEraser } from "react-icons/fa";
import { Editor, Range, Transforms } from "slate";
import { ReactEditor } from "slate-react";
import { RangeUtils } from "../../../view/components/TextSelection";
import { hasRunningJobIn, runJob, startJob } from "../../PendingEdits";
import { useUndoModelStore } from "../../UndoModel";
import { TextEraser } from "../promptTools/TextEraser";
import { ToolTextSelectionEvent, ToolbarTool } from "./ToolbarTool";

// 划过的文字立即删除，随后模型只调整删除处附近的字让整句通顺
// 删除与理顺记为同一步撤销，模型失败时保留删除结果
export class EraserTool extends ToolbarTool {
    constructor() {
        super(EraserTool.getToolName());
    }

    getMarksClassname() : string {
        return "genericSelection" // Marks will use this class
    }

    getIcon() : React.ReactElement {
        return <FaEraser />;
    }

    getIconHotspot(): { x: number; y: number; } {
        return { x: 8, y: 14 };
    }

    static getToolName() : string {
        return "Erase";
    }

    onTextSelected(event: ToolTextSelectionEvent): void {
        const text = event.range.toString();
        if (text.length <= 1) return;

        const editor = event.editor;
        const sentenceRange = RangeUtils.getRangeSnappedToSentence(event.range);
        const sentenceSlateRange = ReactEditor.toSlateRange(editor, sentenceRange, { exactMatch: true, suppressThrow: true });
        if (!sentenceSlateRange) return;

        event.preventTextSelection = true;
        // 这一句正在改写时忽略，避免删除后旧任务找不到原文
        if (hasRunningJobIn(editor, sentenceSlateRange)) return;

        const [sentenceStart, sentenceEnd] = Range.edges(sentenceSlateRange);
        const [eraseStart, eraseEnd] = Range.edges(event.slateRange);
        const startText = Editor.string(editor, { anchor: sentenceStart, focus: eraseStart });
        let endText = Editor.string(editor, { anchor: eraseEnd, focus: sentenceEnd });

        // 删除处两侧都是空格时多删一个，避免英文句子留下连续空格
        let deleteEnd = eraseEnd;
        if (/\s$/.test(startText) && /^\s/.test(endText)) {
            const after = Editor.after(editor, eraseEnd, { unit: 'character' });
            if (after) {
                deleteEnd = after;
                endText = endText.slice(1);
            }
        }

        useUndoModelStore.getState().storeUndoState(EraserTool.getToolName());
        const sentenceRef = Editor.rangeRef(editor, { anchor: sentenceStart, focus: sentenceEnd });
        Transforms.delete(editor, { at: { anchor: eraseStart, focus: deleteEnd } });
        const remainingRange = sentenceRef.unref();

        // 整句都被删掉或只剩标点时无需理顺
        const remaining = startText + endText;
        if (!remainingRange || /^[\p{P}\p{S}\s]*$/u.test(remaining)) return;

        const job = startJob(editor, remainingRange, this.getMarksClassname());
        if (!job) return;
        runJob(job, new TextEraser({ start: startText, end: endText }).execute(), null);
    }
}
