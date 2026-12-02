import { Button, CardBody, Divider, Dropdown, DropdownItem, DropdownMenu, DropdownTrigger, Kbd, Tooltip } from "@nextui-org/react";
import { useEffect, useRef, useState } from "react";
import { IoIosUndo, IoMdCheckmark } from "react-icons/io";
import { MdDragIndicator } from "react-icons/md";
import { tools, useModelStore } from "../../model/Model";
import { ToolbarTool } from "../../model/tools/toolbarTools/ToolbarTool";
import { useUndoModelStore } from "../../model/UndoModel";
import { useT } from "../../i18n";
import { Node } from "slate";
import { isMostlyHan } from "../../model/utils/LengthMeasure";
import { SelectionTool } from "../../model/tools/toolbarTools/SelectionTool";
import { FloatingPanel } from "./FloatingPanel";

// 正文是否以汉字为主，选择器返回布尔值，正文变化时只在结果改变后重渲染
// textFields 未变时沿用上次结果，免得每次状态更新都重新分词
let lastTextFields: unknown = null;
let lastMostlyHan = false;
function isMainTextMostlyHan(state: ReturnType<typeof useModelStore.getState>): boolean {
  if (state.textFields === lastTextFields) return lastMostlyHan;
  const mainTextField = state.textFields.find(textField => textField.id === "mainTextField");
  lastTextFields = state.textFields;
  lastMostlyHan = mainTextField ? isMostlyHan(mainTextField.state.map(node => Node.string(node)).join("\n")) : false;
  return lastMostlyHan;
}

function isToolAvailable(tool: ToolbarTool, mainTextMostlyHan: boolean): boolean {
  return !mainTextMostlyHan || tool.supportsMostlyHanText();
}

// 长按多久弹出同组工具列表，与绘图软件的工具组相同
const LONG_PRESS_MS = 400;

// 把同组的某个工具排到组内第一位，按钮随之显示该工具
// 工具可用时同时选中，不可用时只切换按钮显示的工具，正文换成英文后即可使用
function selectVariant(toolName: string, available: boolean) {
  const toolOrder = useModelStore.getState().toolsOrderInToolbar;
  const idx = toolOrder.findIndex((toolNames) => toolNames.includes(toolName));
  const newToolOrder = [...toolOrder];
  newToolOrder[idx] = [toolName, ...newToolOrder[idx].filter((name) => name !== toolName)];
  useModelStore.getState().setToolOrderInToolbar(newToolOrder);
  if (available) useModelStore.getState().setSelectedTool(toolName);
}

export function ToolbarButton(props: {tool: ToolbarTool, shortcutButton?: string, toolVariants: ToolbarTool[], mainTextMostlyHan?: boolean}) {
  const t = useT();
  const setSelectedTool = useModelStore(state => state.setSelectedTool);
  const selectedToolStr = useModelStore(state => state.selectedTool);
  const selectedTool = tools[selectedToolStr];
  const [menuOpen, setMenuOpen] = useState(false);
  const pressTimer = useRef<number | null>(null);

  const isSelected = selectedTool === props.tool;
  const mainTextMostlyHan = props.mainTextMostlyHan ?? false;
  const isDisabled = !isToolAvailable(props.tool, mainTextMostlyHan);
  const hasVariants = props.toolVariants.length > 1;
  // 组内工具全部不可用时也能打开列表，查看并切换按钮显示的工具
  const canOpenMenu = hasVariants;

  const size = 32;

  const cancelPress = () => {
    if (pressTimer.current !== null) {
      window.clearTimeout(pressTimer.current);
      pressTimer.current = null;
    }
  };
  useEffect(() => cancelPress, []);

  return (<div style={{display: 'flex', flexDirection: 'row', marginBottom: 8}}>
    <div style={{width: 10}} />
      <Tooltip showArrow delay={0} closeDelay={0} isDisabled={menuOpen} placement="right" offset={0} content={
        <div style={{display: 'flex', flexDirection: 'column', gap: 2}}>
          <span>
            {t(props.tool.name)}
            {/* 未实现的占位工具：未完成与工具名同行同字体 */}
            {!props.tool.isImplemented() && <span style={{marginLeft: 8}}>{t('Not implemented yet')}</span>}
            {props.shortcutButton && <Kbd style={{marginLeft: 10}}>{props.shortcutButton}</Kbd>}
          </span>
          {isDisabled && <span style={{fontSize: 12, color: '#a1a1aa'}}>{t('Not available for Chinese text')}</span>}
        </div>
      }>
        {/* 停用的按钮不响应鼠标，外层容器负责触发提示与长按 */}
        <div style={{display: 'flex', position: 'relative'}}
          onPointerDown={(e) => {
            if (e.button !== 0 || !canOpenMenu) return;
            cancelPress();
            pressTimer.current = window.setTimeout(() => { pressTimer.current = null; setMenuOpen(true); }, LONG_PRESS_MS);
          }}
          onPointerUp={cancelPress}
          onPointerLeave={cancelPress}
          onContextMenu={(e) => {
            if (!hasVariants) return;
            e.preventDefault();
            if (canOpenMenu) setMenuOpen(true);
          }}>
        <Button
    isDisabled={isDisabled}
    isIconOnly
    size={"sm"}
    variant={"light"}
    style={{position: 'relative', width: size, height: size, minWidth: size, minHeight: size, fontSize: 18, color: isSelected ? "black" : '#71717B', background: isSelected ? '#D7E7FA' : undefined}}
    onClick={(e) => {
      setSelectedTool(props.tool.name);
    }}>
        {props.tool.getIcon()}
      </Button>
        {/* 右下角的小三角表示该按钮含多个工具 */}
        {hasVariants && <span style={{position: 'absolute', right: 2, bottom: 2, width: 0, height: 0, pointerEvents: 'none',
          borderLeft: '4px solid transparent', borderBottom: `4px solid ${isSelected ? 'black' : '#71717B'}`, opacity: isDisabled ? 0.5 : 1}} />}
        {hasVariants && <Dropdown isOpen={menuOpen} onOpenChange={(open) => { if (!open) setMenuOpen(false); }} placement="right-start">
          <DropdownTrigger>
            <div style={{position: 'absolute', right: 0, top: 0, width: 1, height: 1}} />
          </DropdownTrigger>
          <DropdownMenu variant="flat" aria-label={t(props.tool.name)}
            onAction={(key) => { setMenuOpen(false); selectVariant(String(key), isToolAvailable(tools[String(key)], mainTextMostlyHan)); }}>
            {/* 不可用的工具也能切换为按钮显示的工具，灰色显示并注明原因 */}
            {props.toolVariants.map((tool) => {
              const available = isToolAvailable(tool, mainTextMostlyHan);
              return <DropdownItem textValue={t(tool.name)} key={tool.name}
                description={available ? undefined : t('Not available for Chinese text')}>
                <div style={{display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 5, color: available ? undefined : '#a1a1aa'}}>
                  <div style={{width: 15}}>{props.tool.name === tool.name && <IoMdCheckmark/>}</div>
                  <div style={{width: 15}}>{tool.getIcon()}</div>
                  <span>{t(tool.name)}</span>
                  {/* 未实现的占位工具：未完成与工具名同行同字体，不再单独一行 */}
                  {!tool.isImplemented() && <span>{t('Not implemented yet')}</span>}
                </div>
              </DropdownItem>;
            })}
          </DropdownMenu>
        </Dropdown>}
        </div>
    </Tooltip>
    <div style={{width: 10, height: size, display: 'flex', flexDirection: 'row', alignItems: 'end'}}>
      {props.shortcutButton && <span style={{fontSize: 10, marginLeft: 1, color: isSelected ? "black" : '#71717B'}}>{props.shortcutButton}</span>}
      </div>
  </div>)
}



export function Toolbar() {
  const t = useT();
  const setSelectedTool = useModelStore(state => state.setSelectedTool);
  const undoStack = useUndoModelStore(state => state.undoStack);
  const redoStack = useUndoModelStore(state => state.redoStack);
  const toolsOrderInToolbar = useModelStore(state => state.toolsOrderInToolbar);
  const selectedToolName = useModelStore(state => state.selectedTool);
  const mainTextMostlyHan = useModelStore(isMainTextMostlyHan);

  const toolKeyShortcuts : string[] = [];


  const toolButtons = toolsOrderInToolbar.map((toolNames, idx) => {
    const tool = tools[toolNames[0]];
    toolKeyShortcuts.push(tool.name);
    // 同组工具按注册顺序列出，组内当前工具变化时列表顺序保持不变
    const toolVariants = Object.keys(tools).filter((toolName) => toolNames.includes(toolName)).map((toolName) => tools[toolName]);

    return <ToolbarButton key={tool.name} tool={tool} shortcutButton={`${idx+1}`} toolVariants={toolVariants} mainTextMostlyHan={mainTextMostlyHan}/>
  });

  // 正文转为中文时，当前工具若已停用则换回选择工具
  useEffect(() => {
    const selectedTool = tools[selectedToolName];
    if (selectedTool && !isToolAvailable(selectedTool, mainTextMostlyHan)) {
      setSelectedTool(SelectionTool.getToolName());
    }
  }, [mainTextMostlyHan, selectedToolName]);


  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const activeElement = document.activeElement;
      // If we are currently in an input field, we don't want to trigger the shortcuts
      if (activeElement && (activeElement.tagName === 'INPUT' || activeElement.tagName === 'TEXTAREA' || activeElement.getAttribute('contenteditable'))) return;

      // If no modifier keys are pressed
      if (!e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
        // If the key pressed is a number
        if (e.key >= '1' && e.key <= toolKeyShortcuts.length.toString()[0]) {
          const idx = parseInt(e.key) - 1;
          // 快捷键同样跳过停用的工具
          if (idx < toolKeyShortcuts.length && isToolAvailable(tools[toolKeyShortcuts[idx]], isMainTextMostlyHan(useModelStore.getState()))) {
            setSelectedTool(toolKeyShortcuts[idx]);
          }
        }
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    }
  }, []);

  // 工具栏本身也是一个可停靠/浮动的小窗口：默认停靠左侧，顶部拖动标志拖出即浮动
  return (
    <FloatingPanel id="toolbar" fill compactHeader style={{ flex: '1 1 0', minHeight: 150 }}
      header={<MdDragIndicator style={{ color: '#a1a1aa', fontSize: 18, margin: '0 auto' }} />}>
      <CardBody style={{ padding: '10px 0 15px', display: 'flex', flexDirection: 'column', alignItems: 'center', overflow: 'visible' }}>
          {toolButtons}
          <Divider style={{marginBottom: 5}} />
          <Tooltip showArrow delay={0} closeDelay={0} content={t("Undo")} placement="right" offset={0}>
            <Button isDisabled={undoStack.length === 0} style={{color: '#71717a', fontSize: 16}} isIconOnly size={"sm"} variant={"light"} onClick={() => useUndoModelStore.getState().undo()}><IoIosUndo/></Button>
          </Tooltip>
          <Tooltip showArrow delay={0} closeDelay={0} content={t("Redo")} placement="right" offset={0}>
            <Button isDisabled={redoStack.length === 0} style={{color: '#71717a', fontSize: 16}} isIconOnly size={"sm"} variant={"light"} onClick={() => useUndoModelStore.getState().redo()}><IoIosUndo style={{transform: 'scaleX(-1)'}}/></Button>
          </Tooltip>
      </CardBody>
    </FloatingPanel>
  )
}
