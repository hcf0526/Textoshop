import { CardBody, Slider } from "@nextui-org/react";
import { useT } from "../../i18n";
import { useModelStore } from "../../model/Model";
import { SmudgeTool } from "../../model/tools/toolbarTools/SmudgeTool";
import { useToolSettingsStore } from "../../model/ToolSettingsModel";
import { FloatingPanel } from "./FloatingPanel";

// 涂抹强度，选中涂抹工具时显示，0 为微调用词，100 为整体重写
export function SmudgePanel() {
    const t = useT();
    const isSmudgeSelected = useModelStore((s) => s.selectedTool === SmudgeTool.getToolName());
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
