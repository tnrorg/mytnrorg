import { GraduationCap, Sprout, HeartHandshake, HeartPulse, Sparkles, FolderKanban, Megaphone } from 'lucide-react';
export const INITIATIVE_ICON = { GraduationCap, Sprout, HeartHandshake, HeartPulse, Sparkles, FolderKanban };
export const iconFor = (name) => INITIATIVE_ICON[name] || Megaphone;
