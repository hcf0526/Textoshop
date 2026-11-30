import { Button, Card, CardHeader, Divider } from "@nextui-org/react";
import { useEffect, useRef, useState } from "react";
import { IoClose } from "react-icons/io5";
import { useT } from "../../i18n";
import { useTopOffset } from "../ChromeModel";
import { PANEL_TITLES, PanelId, PanelPos, usePanelStore } from "../PanelModel";

// 可拖动、可关闭的小窗口
// 拖动标题栏后改为浮动，拖回右侧栏松开后重新停靠，关闭后可在菜单栏的窗口菜单重新打开
// fill 表示停靠时填满右侧栏剩余高度，浮动时保留拖动前的高度

const WIDTH = 250;
const MIN_VISIBLE = 60;
const DEFAULT_FLOAT_HEIGHT = 300;
// 右侧栏的外边距，与界面中右侧栏的样式一致
const DOCK_MARGIN = 20;

// 鼠标位于右侧栏范围内时松开即停靠
function isInDockZone(clientX: number): boolean {
    return clientX >= window.innerWidth - WIDTH - DOCK_MARGIN * 2;
}

// 浮动窗口在页面中的左边位置，贴右侧的窗口按到右边的距离换算
function leftOf(pos: PanelPos): number {
    return pos.fromRight ? window.innerWidth - pos.x : pos.x;
}

export function FloatingPanel(props: { id: PanelId, divider?: boolean, fill?: boolean, style?: React.CSSProperties, children: React.ReactNode }) {
    const t = useT();
    const visible = usePanelStore((s) => s.visible[props.id]);
    const pos = usePanelStore((s) => s.pos[props.id]);
    const topOffset = useTopOffset();
    const cardRef = useRef<HTMLDivElement>(null);
    const [drag, setDrag] = useState<{ dx: number, dy: number } | null>(null);
    // 拖到右侧栏上方时记下窗口高度，用于在停靠位置显示同样大小的占位框
    const [dockSlotHeight, setDockSlotHeight] = useState<number | null>(null);
    const overDock = dockSlotHeight !== null;
    const [, setViewportVersion] = useState(0);

    // 窗口尺寸变化时重新计算位置，避免浮动窗口落到可见区域外
    useEffect(() => {
        const onResize = () => setViewportVersion((v) => v + 1);
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);

    useEffect(() => {
        if (!drag) return;
        const onMove = (e: MouseEvent) => {
            const current = usePanelStore.getState().pos[props.id];
            usePanelStore.getState().setPos(props.id, { ...current, x: e.clientX - drag.dx, y: e.clientY - drag.dy, fromRight: false });
            setDockSlotHeight(isInDockZone(e.clientX) ? (cardRef.current?.offsetHeight ?? 0) : null);
        };
        const onUp = (e: MouseEvent) => {
            setDrag(null);
            setDockSlotHeight(null);
            const store = usePanelStore.getState();
            if (isInDockZone(e.clientX)) {
                store.setPos(props.id, null);
                return;
            }
            // 松开时按窗口所在的半边记录位置，靠右的窗口记到右边的距离
            const current = store.pos[props.id];
            if (current && current.x + WIDTH / 2 > window.innerWidth / 2) {
                store.setPos(props.id, { ...current, x: window.innerWidth - current.x, fromRight: true });
            }
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
        return () => {
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
        };
    }, [drag]);

    if (!visible) return null;

    const onHeaderMouseDown = (e: React.MouseEvent) => {
        if (e.button !== 0 || !cardRef.current) return;
        if ((e.target as HTMLElement).closest('button')) return;
        e.preventDefault();
        e.stopPropagation();
        const rect = cardRef.current.getBoundingClientRect();
        const height = props.fill ? (pos?.height ?? rect.height) : undefined;
        usePanelStore.getState().setPos(props.id, { x: rect.left, y: rect.top, height, fromRight: false });
        setDrag({ dx: e.clientX - rect.left, dy: e.clientY - rect.top });
    };

    let floatingStyle: React.CSSProperties = {};
    if (pos) {
        const x = Math.min(Math.max(leftOf(pos), MIN_VISIBLE - WIDTH), window.innerWidth - MIN_VISIBLE);
        const y = Math.min(Math.max(pos.y, topOffset), window.innerHeight - MIN_VISIBLE);
        floatingStyle = {
            position: 'fixed', left: x, top: y, zIndex: 45, flex: 'none', minHeight: undefined,
            height: props.fill ? (pos.height ?? DEFAULT_FLOAT_HEIGHT) : undefined,
            boxShadow: overDock ? '0 0 0 2px #006FEE' : undefined,
        };
    }

    return <>
        {/* 拖到右侧栏上方时，在松开后将停靠的位置显示占位框，填满高度的窗口占满剩余空间 */}
        {overDock && <div style={{
            width: WIDTH, flexShrink: 0, ...(props.fill ? props.style : { height: dockSlotHeight }), pointerEvents: 'none',
            borderRadius: 14, border: '2px dashed #006FEE', background: 'rgba(0, 111, 238, 0.08)',
        }} />}
        <Card ref={cardRef} style={{ width: WIDTH, flexShrink: props.fill ? undefined : 0, ...props.style, ...floatingStyle }}>
            <CardHeader onMouseDown={onHeaderMouseDown}
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: drag ? 'grabbing' : 'grab', userSelect: 'none' }}>
                <span style={{ fontWeight: 600 }}>{t(PANEL_TITLES[props.id])}</span>
                <Button isIconOnly size="sm" variant="light" aria-label={t('Close')} onClick={() => usePanelStore.getState().setVisible(props.id, false)}
                    style={{ minWidth: 24, width: 24, height: 24, color: '#71717a' }}>
                    <IoClose />
                </Button>
            </CardHeader>
            {props.divider && <Divider />}
            {props.children}
        </Card>
    </>;
}
