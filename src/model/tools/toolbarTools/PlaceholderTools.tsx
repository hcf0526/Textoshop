import React from "react";
import { FaBandage, FaRegCommentDots, FaStamp, FaWandMagicSparkles } from "react-icons/fa6";
import { LuHistory } from "react-icons/lu";
import { MdCleaningServices, MdSwitchAccount } from "react-icons/md";
import { ToolbarTool } from "./ToolbarTool";

// 规划中尚未实现的占位工具，分组与顺序见 docs/新建功能.md 第 2.2 节。
// 按钮可点击并选中，悬停提示工具名与「未完成」，选中后画布光标为禁用标志。
// onTextSelected 沿用基类的空实现，划选文字不触发任何请求。
export class PlaceholderTool extends ToolbarTool {
    isImplemented(): boolean {
        return false;
    }

    getIconHotspot(): { x: number; y: number } {
        return { x: 8, y: 8 };
    }
}

// 组 1 选择：魔棒，单击一句选中全文语义相近的句子
export class MagicWandTool extends PlaceholderTool {
    constructor() { super(MagicWandTool.getToolName()); }
    static getToolName(): string { return "Magic Wand"; }
    getIcon(): React.ReactElement { return <FaWandMagicSparkles />; }
}

// 组 2 画笔：风格图章，Alt 取样文风后刷到其他段落
export class StyleStampTool extends PlaceholderTool {
    constructor() { super(StyleStampTool.getToolName()); }
    static getToolName(): string { return "Style Stamp"; }
    getIcon(): React.ReactElement { return <FaStamp />; }
}

// 组 3 吸管：批注，划过文字添加批注卡片
export class CommentTool extends PlaceholderTool {
    constructor() { super(CommentTool.getToolName()); }
    static getToolName(): string { return "Comment"; }
    getIcon(): React.ReactElement { return <FaRegCommentDots />; }
}

// 组 5 修复：冗词清除，删除口头禅与重复用词
export class FillerRemoverTool extends PlaceholderTool {
    constructor() { super(FillerRemoverTool.getToolName()); }
    static getToolName(): string { return "Filler Remover"; }
    getIcon(): React.ReactElement { return <MdCleaningServices />; }
}

// 组 7 生成：补写，依据前后文补过渡句或填充占位符
export class FillTool extends PlaceholderTool {
    constructor() { super(FillTool.getToolName()); }
    static getToolName(): string { return "Fill"; }
    getIcon(): React.ReactElement { return <FaBandage />; }
}

// 组 8 语法：切换人称，中英文均可用，中文正文下语法组的默认工具
export class PersonChangerTool extends PlaceholderTool {
    constructor() { super(PersonChangerTool.getToolName()); }
    static getToolName(): string { return "Change Person"; }
    getIcon(): React.ReactElement { return <MdSwitchAccount />; }
}

// 组 9 历史画笔：把划过的句子恢复到历史某一步，纯本地计算
export class HistoryBrushTool extends PlaceholderTool {
    constructor() { super(HistoryBrushTool.getToolName()); }
    static getToolName(): string { return "History Brush"; }
    getIcon(): React.ReactElement { return <LuHistory />; }
}