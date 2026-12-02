import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { MENU_BAR_HEIGHT } from './ChromeModel';

// 小窗口的显示状态与位置，保存在浏览器本地，下次打开沿用上次的布局
// pos 为 null 时停靠在侧栏（side 决定左/右），拖动后改为浮动，记录左上角坐标，填满高度的窗口另记高度
// fromRight 为真时 x 表示窗口左边到浏览器右边的距离，浏览器变宽变窄时窗口仍贴着右侧
// 停靠窗口无圆角无阴影、上下紧贴，列宽整列共用；浮动窗口单独记尺寸

export type PanelId = 'tonePicker' | 'smudge' | 'layers' | 'history' | 'toolbar';
export type DockSide = 'left' | 'right';

export const PANEL_IDS: PanelId[] = ['tonePicker', 'smudge', 'layers', 'history', 'toolbar'];

export const PANEL_TITLES: Record<PanelId, string> = {
    tonePicker: 'Tone picker',
    smudge: 'Smudge strength',
    layers: 'Layers',
    history: 'History',
    toolbar: 'Toolbar',
};

export interface PanelPos {
    x: number
    y: number
    height?: number
    fromRight?: boolean
}

// 手动调整后的浮动窗口尺寸，未调整时为 null，沿用默认宽与自适应高
export interface PanelSize {
    w?: number
    h?: number
}

// 拖动停靠预览：拖到某侧边缘时该侧栏在 index 处显示占位框，松手即插入停靠，不持久化
export interface DockPreview {
    id: PanelId
    side: DockSide
    height: number
    index: number
}

const DEFAULT_VISIBLE: Record<PanelId, boolean> = { tonePicker: true, smudge: true, layers: false, history: true, toolbar: true };
// 工具专属的窗口默认浮在工具栏旁边，通用窗口默认停靠右侧，工具栏默认停靠左侧
const DEFAULT_POS: Record<PanelId, PanelPos | null> = { tonePicker: null, smudge: { x: 100, y: MENU_BAR_HEIGHT + 20 }, layers: null, history: null, toolbar: null };
const DEFAULT_SIZE: Record<PanelId, PanelSize | null> = { tonePicker: null, smudge: null, layers: null, history: null, toolbar: null };
const DEFAULT_SIDE: Record<PanelId, DockSide> = { tonePicker: 'right', smudge: 'right', layers: 'right', history: 'right', toolbar: 'left' };
// 每侧停靠列内窗口的上下顺序，拖到固定窗口上/下即插入到对应位置
const DEFAULT_ORDER: Record<DockSide, PanelId[]> = { left: ['toolbar'], right: ['tonePicker', 'smudge', 'layers', 'history'] };
// 停靠列宽整列共用：拖任一停靠窗口的左右缘改变整列宽度
const DEFAULT_DOCK_WIDTH: Record<DockSide, number> = { left: 64, right: 250 };

interface PanelState {
    visible: Record<PanelId, boolean>
    pos: Record<PanelId, PanelPos | null>
    size: Record<PanelId, PanelSize | null>
    side: Record<PanelId, DockSide>
    order: Record<DockSide, PanelId[]>
    dockWidth: Record<DockSide, number>
    preview: DockPreview | null
    setVisible: (id: PanelId, visible: boolean) => void
    setPos: (id: PanelId, pos: PanelPos | null) => void
    setSize: (id: PanelId, size: PanelSize | null) => void
    setSide: (id: PanelId, side: DockSide) => void
    setDockWidth: (side: DockSide, width: number) => void
    setPreview: (preview: DockPreview | null) => void
    dock: (id: PanelId, side: DockSide, index: number) => void
    resetLayout: () => void
}

export const usePanelStore = create<PanelState>()(persist((set) => ({
    visible: DEFAULT_VISIBLE,
    pos: DEFAULT_POS,
    size: DEFAULT_SIZE,
    side: DEFAULT_SIDE,
    order: DEFAULT_ORDER,
    dockWidth: DEFAULT_DOCK_WIDTH,
    preview: null,
    setVisible: (id, visible) => set((s) => ({ visible: { ...s.visible, [id]: visible } })),
    setPos: (id, pos) => set((s) => ({ pos: { ...s.pos, [id]: pos } })),
    setSize: (id, size) => set((s) => ({ size: { ...s.size, [id]: size } })),
    setSide: (id, side) => set((s) => ({ side: { ...s.side, [id]: side } })),
    setDockWidth: (side, width) => set((s) => ({ dockWidth: { ...s.dockWidth, [side]: width } })),
    setPreview: (preview) => set({ preview }),
    // 停靠到某侧列的 index 处：先从两侧顺序中移除，再插入目标列
    dock: (id, side, index) => set((s) => {
        const order: Record<DockSide, PanelId[]> = {
            left: s.order.left.filter((x) => x !== id),
            right: s.order.right.filter((x) => x !== id),
        };
        order[side] = [...order[side].slice(0, index), id, ...order[side].slice(index)];
        return { side: { ...s.side, [id]: side }, pos: { ...s.pos, [id]: null }, order };
    }),
    resetLayout: () => set({ visible: DEFAULT_VISIBLE, pos: DEFAULT_POS, size: DEFAULT_SIZE, side: DEFAULT_SIDE, order: DEFAULT_ORDER, dockWidth: DEFAULT_DOCK_WIDTH }),
}), {
    name: 'textoshop-panels',
    version: 5,
    partialize: (s) => ({ visible: s.visible, pos: s.pos, size: s.size, side: s.side, order: s.order, dockWidth: s.dockWidth }),
    // 旧版本的涂抹窗口停靠在右侧，升级后移到工具栏旁边
    migrate: (saved: any, version) => {
        if (version < 2 && saved?.pos && saved.pos.smudge === null) saved.pos.smudge = DEFAULT_POS.smudge;
        return saved;
    },
    // 新增窗口或字段时补上默认值
    merge: (saved: any, current) => ({
        ...current,
        visible: { ...DEFAULT_VISIBLE, ...(saved?.visible ?? {}) },
        pos: { ...DEFAULT_POS, ...(saved?.pos ?? {}) },
        size: { ...DEFAULT_SIZE, ...(saved?.size ?? {}) },
        side: { ...DEFAULT_SIDE, ...(saved?.side ?? {}) },
        order: { ...DEFAULT_ORDER, ...(saved?.order ?? {}) },
        dockWidth: { ...DEFAULT_DOCK_WIDTH, ...(saved?.dockWidth ?? {}) },
    }),
}));