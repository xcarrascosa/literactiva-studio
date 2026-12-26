import { useTheme, ThemeMode } from '@/stores/ThemeProvider';
import { Monitor, Sun, Moon, Sparkles } from 'lucide-react';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const themes: { id: ThemeMode; label: string; icon: React.ReactNode; desc: string }[] = [
  { id: 'dark', label: 'Oscuro', icon: <Moon className="h-4 w-4" />, desc: 'Tema oscuro profesional' },
  { id: 'light', label: 'Claro', icon: <Sun className="h-4 w-4" />, desc: 'Tema claro limpio' },
  { id: 'crt', label: 'CRT Fósforo', icon: <Monitor className="h-4 w-4" />, desc: 'Pantalla retro verde' },
  { id: 'pink', label: 'Cute Pink', icon: <Sparkles className="h-4 w-4" />, desc: 'Rosa pastel adorable' },
];

export function ThemeSwitcher() {
  const { theme, setTheme } = useTheme();
  const current = themes.find(t => t.id === theme) || themes[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button aria-label="Cambiar tema" variant="ghost" size="icon" className="h-8 w-8">
          {current.icon}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        {themes.map(t => (
          <DropdownMenuItem
            key={t.id}
            onClick={() => setTheme(t.id)}
            className={cn("gap-2 text-xs", theme === t.id && "bg-accent")}
          >
            {t.icon}
            <div>
              <div className="font-medium">{t.label}</div>
              <div className="text-muted-foreground text-[10px]">{t.desc}</div>
            </div>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
