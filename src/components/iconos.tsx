import {
  ArrowLeftRight, BookOpenCheck, Building2, CalendarClock, CalendarRange, ChartColumnIncreasing,
  ClipboardList, Clock, House, LayoutGrid, Monitor, Network, ScrollText, UserCheck, Users,
  type LucideIcon,
} from "lucide-react";
import type { Icono } from "@/lib/navegacion";

export const ICONOS: Record<Icono, LucideIcon> = {
  inicio: House,
  matricula: BookOpenCheck,
  rectificacion: ArrowLeftRight,
  horario: CalendarRange,
  disponibilidad: Clock,
  carga: ClipboardList,
  asignacion: UserCheck,
  demanda: ChartColumnIncreasing,
  programacion: LayoutGrid,
  cartelera: Monitor,
  curricula: Network,
  aulas: Building2,
  padron: Users,
  periodo: CalendarClock,
  auditoria: ScrollText,
};
