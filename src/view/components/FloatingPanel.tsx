import { Button, Card, CardHeader, Divider } from "@nextui-org/react";
import { useEffect, useRef, useState } from "react";
import { IoClose } from "react-icons/io5";
import { useT } from "../../i18n";
import { useTopOffset } from "../ChromeModel";
import { DockSide, PANEL_TITLES, PanelId, PanelPos, usePanelStore } from "../PanelModel";

// 可拖动、可调整大小、可关闭的小窗口，参考 PS 的浮动/停靠两种形态
// 停靠：无圆角无阴影、上下紧贴成列，列宽整列共用，拖左右缘改整列宽，拖下缘改本窗口高
// 浮动：单独记宽高，四缘四角都可拖；拖标题栏浮动，拖到左/右边缘松开重新停靠
// 内容放不下时内容区出现 PS 式细滚动条；滚动条内缩 4px 让开边缘把手

const WIDTH = 250;
const MIN_VISIBLE = 60;
const DEFAULT_FLOAT_HEIGHT = 300;
const MIN_WIDTH: Record<DockSide, number> = { left: 48, right: 180 };
const MAX_WIDTH = 560;
const MIN_HEIGHT = 120;
// 边缘停靠判定区宽度
const DOCK_ZONE = 40;

// 浮动窗口在页面中的左边位置，贴右侧的窗口按到右边的距离换算
function leftOf(pos: PanelPos): number {
    return pos.fromRight ? window.innerWidth - pos.x : pos.x;
}

// 鼠标位于左/右边缘停靠区时返回目标侧
function dockZoneAt(clientX: number, dockWidth: Record<DockSide, number>): DockSide | null {
    if (clientX <= dockWidth.left + DOCK_ZONE) return 'left';
    if (clientX >= window.innerWidth - dockWidth.right - DOCK_ZONE) return 'right';
    return null;
}

// 按鼠标高度算插入位置：落在某停靠窗口中线上方即插到它前面，实现拖到固定窗口上/下
function dockIndexAt(side: DockSide, clientY: number, excludeId: PanelId): number {
    const col = document.getElementById('dock-' + side);
    if (!col) return 0;
    let index = 0;
    col.querySelectorAll('[data-panel-id]').forEach((n) => {
        if (n.getAttribute('data-panel-id') === excludeId) return;
        const el = n as HTMLElement;
        // 浮动窗口虽挂在列内但已脱流，不参与插入位置计算
        if (getComputedStyle(el).position === 'fixed') return;
        const r = el.getBoundingClientRect();
        if (clientY > r.top + r.height / 2) index++;
    });
    return index;
}

type ResizeMode = 'e' | 'w' | 'n' | 's' | 'se' | 'sw' | 'ne' | 'nw';

export function FloatingPanel(props: {
    id: PanelId, divider?: boolean, fill?: boolean, style?: React.CSSProperties,
    header?: React.ReactNode, compactHeader?: boolean, children: React.ReactNode,
}) {
    const t = useT();
    const visible = usePanelStore((s) => s.visible[props.id]);
    const pos = usePanelStore((s) => s.pos[props.id]);
    const size = usePanelStore((s) => s.size[props.id]);
    const side = usePanelStore((s) => s.side[props.id]);
    const dockWidth = usePanelStore((s) => s.dockWidth);
    const topOffset = useTopOffset();
    const cardRef = useRef<HTMLDivElement>(null);
    const [drag, setDrag] = useState<{ dx: number, dy: number } | null>(null);
    const [resize, setResize] = useState<{ mode: ResizeMode, x: number, y: number, w: number, h: number, left: number, top: number } | null>(null);
    const [, setViewportVersion] = useState(0);

    const docked = pos === null;
    const width = docked ? dockWidth[side] : (size?.w ?? WIDTH);

    // 窗口尺寸变化时重新计算位置，避免浮动窗口落到可见区域外
    useEffect(() => {
        const onResize = () => setViewportVersion((v) => v + 1);
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);

    // 拖动标题栏：浮动跟随鼠标，进入左/右边缘区时在该侧栏显示占位预览
    useEffect(() => {
        if (!drag) return;
        const onMove = (e: MouseEvent) => {
            const store = usePanelStore.getState();
            const current = store.pos[props.id];
            store.setPos(props.id, { ...current, x: e.clientX - drag.dx, y: e.clientY - drag.dy, fromRight: false });
            const zone = dockZoneAt(e.clientX, store.dockWidth);
            store.setPreview(zone ? { id: props.id, side: zone, height: cardRef.current?.offsetHeight ?? 0, index: dockIndexAt(zone, e.clientY, props.id) } : null);
        };
        const onUp = (e: MouseEvent) => {
            setDrag(null);
            const store = usePanelStore.getState();
            store.setPreview(null);
            const zone = dockZoneAt(e.clientX, store.dockWidth);
            if (zone) {
                // 停靠时保持拖动中的宽度：目标列比窗口窄就把整列加宽到能容纳（PS 的做法）
                store.setDockWidth(zone, Math.max(store.dockWidth[zone], width));
                store.dock(props.id, zone, dockIndexAt(zone, e.clientY, props.id));
                return;
            }
            // 松开时按窗口所在的半边记录位置，靠右的窗口记到右边的距离
            const current = store.pos[props.id];
            if (current && current.x + width / 2 > window.innerWidth / 2) {
                store.setPos(props.id, { ...current, x: window.innerWidth - current.x, fromRight: true });
            }
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
        return () => {
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
        };
    }, [drag, width]);

    // 调整大小：停靠时左右缘改整列宽、下缘改本窗口高；浮动时四缘四角改自身宽高
    // 拖左缘/上缘时保持右缘/下缘不动，浮动窗口同步平移坐标
    useEffect(() => {
        if (!resize) return;
        const onMove = (e: MouseEvent) => {
            const dx = e.clientX - resize.x;
            const dy = e.clientY - resize.y;
            const hasE = resize.mode.includes('e');
            const hasW = resize.mode.includes('w');
            const hasN = resize.mode.includes('n');
            const hasS = resize.mode.includes('s');
            let w = resize.w;
            if (hasE) w = resize.w + dx;
            if (hasW) w = resize.w - dx;
            w = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH[side], w));
            let h = resize.h;
            if (hasS) h = resize.h + dy;
            if (hasN) h = resize.h - dy;
            h = Math.min(window.innerHeight - 40, Math.max(MIN_HEIGHT, h));
            const store = usePanelStore.getState();
            if (docked) {
                if (hasE || hasW) store.setDockWidth(side, w);
                if (hasS) store.setSize(props.id, { ...store.size[props.id], h });
                return;
            }
            store.setSize(props.id, { w, h });
            if (hasW || hasN) {
                const left = resize.left + (resize.w - w);
                const top = resize.top + (resize.h - h);
                store.setPos(props.id, { ...store.pos[props.id]!, x: left, y: top, fromRight: false });
            }
        };
        const onUp = () => setResize(null);
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
        return () => {
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
        };
    }, [resize, docked, side]);

    if (!visible) return null;

    const onHeaderMouseDown = (e: React.MouseEvent) => {
        if (e.button !== 0 || !cardRef.current) return;
        if ((e.target as HTMLElement).closest('button')) return;
        e.preventDefault();
        e.stopPropagation();
        const rect = cardRef.current.getBoundingClientRect();
        // 拖出停靠时尽量保持当前宽高：把此刻尺寸记下来供浮动使用
        usePanelStore.getState().setSize(props.id, { w: rect.width, h: rect.height });
        const height = props.fill ? (size?.h ?? pos?.height ?? rect.height) : undefined;
        usePanelStore.getState().setPos(props.id, { x: rect.left, y: rect.top, height, fromRight: false });
        setDrag({ dx: e.clientX - rect.left, dy: e.clientY - rect.top });
    };

    const startResize = (mode: ResizeMode) => (e: React.MouseEvent) => {
        if (e.button !== 0 || !cardRef.current) return;
        e.preventDefault();
        e.stopPropagation();
        const rect = cardRef.current.getBoundingClientRect();
        setResize({ mode, x: e.clientX, y: e.clientY, w: rect.width, h: rect.height, left: rect.left, top: rect.top });
    };

    // 停靠时允许被压缩以塞进整列（列本身不滚动），高度记录值作为基准；浮动时按记录值固定
    let outerStyle: React.CSSProperties = {
        position: 'relative', width, display: 'flex', flexDirection: 'column', ...props.style,
    };
    if (docked) {
        outerStyle = { ...outerStyle, flexShrink: 1, minHeight: 0, flex: props.fill ? '1 1 0' : '0 1 auto', height: size?.h };
    } else if (size?.h && !props.fill) {
        outerStyle = { ...outerStyle, height: size.h, flex: 'none', minHeight: undefined };
    }
    if (pos) {
        const x = Math.min(Math.max(leftOf(pos), MIN_VISIBLE - width), window.innerWidth - MIN_VISIBLE);
        const y = Math.min(Math.max(pos.y, topOffset), window.innerHeight - MIN_VISIBLE);
        outerStyle = {
            ...outerStyle,
            position: 'fixed', left: x, top: y, zIndex: 45, flex: 'none', minHeight: undefined,
            height: size?.h ?? (props.fill ? (pos.height ?? DEFAULT_FLOAT_HEIGHT) : undefined),
        };
    }

    const edge = (mode: ResizeMode, style: React.CSSProperties, cursor: string, z = 46) => (
        <div onMouseDown={startResize(mode)} style={{ position: 'absolute', zIndex: z, cursor, ...style }} />
    );

    return (
        <div ref={cardRef} data-panel-id={props.id} style={outerStyle}>
            <Card classNames={docked ? { base: 'shadow-none' } : undefined} style={{
                width: '100%', height: '100%', minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden',
                // 停靠时融入侧栏：直角、无阴影，组间靠侧栏底色留出间隙（PS 停靠列的做法）
                borderRadius: docked ? 0 : undefined,
                boxShadow: docked ? 'none' : undefined,
                transition: 'border-radius 150ms ease',
            }}>
                <CardHeader onMouseDown={onHeaderMouseDown}
                    style={{
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: drag ? 'grabbing' : 'grab',
                        userSelect: 'none', flexShrink: 0, padding: props.compactHeader ? '2px 8px' : undefined,
                        // 主题自带顶部圆角，停靠时须归零，否则色带圆角与卡片直角混用
                        borderRadius: docked ? 0 : undefined,
                        // 停靠时标题栏是一条略深的色带，与内容区区分；不再加底线，避免深色缝看起来像阴影
                        background: docked ? '#F8F6F7' : undefined,
                    }}>
                    {props.header ?? <span style={{ fontWeight: 600 }}>{t(PANEL_TITLES[props.id])}</span>}
                    <Button isIconOnly size="sm" variant="light" aria-label={t('Close')} onClick={() => usePanelStore.getState().setVisible(props.id, false)}
                        style={{ minWidth: 24, width: 24, height: 24, color: '#71717a' }}>
                        <IoClose />
                    </Button>
                </CardHeader>
                {props.divider && !docked && <Divider />}
                {/* 内容区：放不下时滚动，滚动条为 PS 式细条，见 index.css 的 panel-scroll */}
                <div className="panel-scroll" style={{ flex: 1, minHeight: 0, overflow: 'auto', margin: '0 4px 4px 0' }}>
                    {props.children}
                </div>
            </Card>
            {/* 调整大小把手：贴内边缘的透明热区，无可见标记；上缘与上两角仅浮动时可用 */}
            {edge('e', { top: 0, bottom: 0, right: 0, width: 5 }, 'ew-resize')}
            {edge('w', { top: 0, bottom: 0, left: 0, width: 5 }, 'ew-resize')}
            {edge('s', { left: 0, right: 0, bottom: 0, height: 5 }, 'ns-resize')}
            {edge('se', { right: 0, bottom: 0, width: 12, height: 12 }, 'nwse-resize', 47)}
            {edge('sw', { left: 0, bottom: 0, width: 12, height: 12 }, 'nesw-resize', 47)}
            {!docked && edge('n', { left: 0, right: 0, top: 0, height: 5 }, 'ns-resize')}
            {!docked && edge('ne', { right: 0, top: 0, width: 12, height: 12 }, 'nesw-resize', 47)}
            {!docked && edge('nw', { left: 0, top: 0, width: 12, height: 12 }, 'nwse-resize', 47)}
        </div>
    );
}