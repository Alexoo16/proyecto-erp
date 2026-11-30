import { LogOut } from "lucide-react";
import { logout } from "@/app/login/actions";
import { AppSidebar } from "@/components/app-sidebar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getPeriodoActual, requireUsuario } from "@/lib/dal";
import { FASE_LABEL, menuPara, ROL_LABEL } from "@/lib/navegacion";

export default async function ErpLayout({ children }: LayoutProps<"/">) {
  const usuario = await requireUsuario();
  const periodo = await getPeriodoActual();

  const pie = (
    <div className="grid gap-3 border-t pt-4">
      <div className="grid gap-0.5">
        <p className="truncate text-sm font-medium">{usuario.nombre}</p>
        <p className="truncate text-xs text-muted-foreground">{ROL_LABEL[usuario.rol]}</p>
      </div>
      <form action={logout}>
        <Button type="submit" variant="outline" size="sm" className="w-full">
          <LogOut /> Cerrar sesión
        </Button>
      </form>
    </div>
  );

  return (
    <div className="flex min-h-svh flex-col md:flex-row">
      <AppSidebar modulos={menuPara(usuario.rol)} pie={pie} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-end gap-2 border-b px-4 py-2.5 md:px-8 print:hidden">
          {periodo ? (
            <>
              <span className="text-sm text-muted-foreground">Periodo {periodo.codigo}</span>
              <Badge variant="secondary">Fase: {FASE_LABEL[periodo.fase]}</Badge>
            </>
          ) : (
            <Badge variant="destructive">Sin periodo vigente</Badge>
          )}
        </header>
        <main className="flex-1 px-4 py-6 md:px-8 print:p-0">{children}</main>
      </div>
    </div>
  );
}
