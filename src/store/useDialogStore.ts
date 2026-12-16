import { create } from 'zustand';

export type DialogTone = 'info' | 'success' | 'warning' | 'danger';

export interface DialogButton {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
}

export interface NalraDialogConfig {
  title: string;
  message?: string;
  tone?: DialogTone;
  buttons?: DialogButton[];
}

interface DialogState {
  current: NalraDialogConfig | null;
  showDialog: (config: NalraDialogConfig) => void;
  hideDialog: () => void;
}

export const useDialogStore = create<DialogState>((set) => ({
  current: null,
  showDialog: (config) => set({ current: config }),
  hideDialog: () => set({ current: null }),
}));

export function showNalraDialog(config: NalraDialogConfig): void {
  useDialogStore.getState().showDialog(config);
}
