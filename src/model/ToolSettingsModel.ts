import { create } from 'zustand';
import { persist } from 'zustand/middleware';

// 工具参数，保存在浏览器本地

export const DEFAULT_SMUDGE_STRENGTH = 50;

interface ToolSettingsState {
    smudgeStrength: number
    setSmudgeStrength: (strength: number) => void
}

export const useToolSettingsStore = create<ToolSettingsState>()(persist((set) => ({
    smudgeStrength: DEFAULT_SMUDGE_STRENGTH,
    setSmudgeStrength: (strength) => set({ smudgeStrength: Math.min(100, Math.max(0, Math.round(strength))) }),
}), { name: 'textoshop-tool-settings', version: 1 }));
