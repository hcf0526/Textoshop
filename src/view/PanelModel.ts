import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { MENU_BAR_HEIGHT } from './ChromeModel';

// 小窗口的显示状态与位置，保存在浏览器本地，下次打开沿用上次的布局
// pos 为 null 时停靠在右侧栏，拖动后改为浮动，记录左上角坐标，填满高度的窗口另记高度
// fromRight 为真时 x 表示窗口左边到浏览器右边的距离，浏览器变宽变窄时窗口仍贴着右侧

export type PanelId = 'tonePicker' | 'smudge' | 'layers' | 'history';

export const PANEL_IDS: PanelId[] = ['tonePicker', 'smudge', 'layers', 'history'];

export const PANEL_TITLES: Record<PanelId, string> = {
    tonePicker: 'Tone picker',
    smudge: 'Smudge strength',
    layers: 'Layers',
    history: 'History',
};

export interface PanelPos {
    x: number
    y: number
    height?: number
    fromRight?: boolean
}

const DEFAULT_VISIBLE: Record<PanelId, boolean> = { tonePicker: true, smudge: true, layers: false, history: true };
// 工具专属的窗口默认浮在工具栏旁边，通用窗口默认停靠右侧
const DEFAULT_POS: Record<PanelId, PanelPos | null> = { tonePicker: null, smudge: { x: 100, y: MENU_BAR_HEIGHT + 20 }, layers: null, history: null };

interface PanelState {
    visible: Record<PanelId, boolean>
    pos: Record<PanelId, PanelPos | null>
    setVisible: (id: PanelId, visible: boolean) => void
    setPos: (id: PanelId, pos: PanelPos | null) => void
    resetLayout: () => void
}

export const usePanelStore = create<PanelState>()(persist((set) => ({
    visible: DEFAULT_VISIBLE,
    pos: DEFAULT_POS,
    setVisible: (id, visible) => set((s) => ({ visible: { ...s.visible, [id]: visible } })),
    setPos: (id, pos) => set((s) => ({ pos: { ...s.pos, [id]: pos } })),
    resetLayout: () => set({ visible: DEFAULT_VISIBLE, pos: DEFAULT_POS }),
}), {
    name: 'textoshop-panels',
    version: 2,
    partialize: (s) => ({ visible: s.visible, pos: s.pos }),
    // 旧版本的涂抹窗口停靠在右侧，升级后移到工具栏旁边
    migrate: (saved: any, version) => {
        if (version < 2 && saved?.pos && saved.pos.smudge === null) saved.pos.smudge = DEFAULT_POS.smudge;
        return saved;
    },
    // 新增窗口时补上默认值
    merge: (saved: any, current) => ({
        ...current,
        visible: { ...DEFAULT_VISIBLE, ...(saved?.visible ?? {}) },
        pos: { ...DEFAULT_POS, ...(saved?.pos ?? {}) },
    }),
}));
