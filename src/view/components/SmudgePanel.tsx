import { CardBody, Slider } from "@nextui-org/react";
import { useT } from "../../i18n";
import { useModelStore } from "../../model/Model";
import { AbstractorTool, ConcretizerTool } from "../../model/tools/toolbarTools/AbstractorTool";
import { SmudgeTool } from "../../model/tools/toolbarTools/SmudgeTool";
import { useToolSettingsStore } from "../../model/ToolSettingsModel";
import { FloatingPanel } from "./FloatingPanel";

// 涂抹组共用强度滑块：涂抹、模糊、锐化选中任一时显示，0 为微调用词，100 为整体重写
const SMUDGE_GROUP_TOOLS = [SmudgeTool.getToolName(), AbstractorTool.getToolName(), ConcretizerTool.getToolName()];

export function SmudgePanel() {
    const t = useT();
    const isSmudgeSelected = useModelStore((s) => SMUDGE_GROUP_TOOLS.includes(s.selectedTool));
    const strength = useToolSettingsStore((s) => s.smudgeStrength);
    const setStrength = useToolSettingsStore((s) => s.setSmudgeStrength);

    if (!isSmudgeSelected) return null;

    return <FloatingPanel id="smudge" divider>
        <CardBody style={{ overflow: 'visible' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <Slider aria-label={t('Smudge strength')} size="sm" minValue={0} maxValue={100} step={1} value={strength}
                    onChange={(v) => setStrength(Array.isArray(v) ? v[0] : v)} />
                <span style={{ width: 28, textAlign: 'right', fontSize: 14, fontVariantNumeric: 'tabular-nums' }}>{strength}</span>
            </div>
        </CardBody>
    </FloatingPanel>;
}
