import { GraduationCap } from "lucide-react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CUENTAS_DEMO } from "@/lib/demo";
import { ROL_LABEL } from "@/lib/navegacion";
import { loginDemo } from "./actions";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Ingresar" };

export default async function LoginPage() {
  await connection(); // DEMO_LOGIN se lee en cada solicitud, no al compilar
  const demo = process.env.DEMO_LOGIN === "1";

  return (
    <main className="flex min-h-svh items-center justify-center bg-muted/40 px-4 py-10">
      <div className="grid w-full max-w-4xl gap-6 md:grid-cols-2">
        <div className="flex flex-col justify-center gap-4">
          <div className="flex items-center gap-3">
            <div className="flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <GraduationCap className="size-6" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">FISI · UNMSM</p>
              <h1 className="text-xl font-semibold tracking-tight">ERP Académico</h1>
            </div>
          </div>
          <p className="text-balance text-muted-foreground">
            Matrícula, carga docente y distribución de aulas sobre un único modelo de datos.
            Sin colas en rectificación, sin secciones sin profesor, sin listas en los murales.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Iniciar sesión</CardTitle>
            <CardDescription>Usa tu correo institucional.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-6">
            <LoginForm />

            {demo && (
              <div className="grid gap-2">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Acceso rápido de demostración
                </p>
                {CUENTAS_DEMO.map((c) => (
                  <form key={c.correo} action={loginDemo.bind(null, c.correo)}>
                    <Button type="submit" variant="outline" className="h-auto w-full justify-between py-2 text-left">
                      <span className="grid">
                        <span className="font-medium">{ROL_LABEL[c.rol]}</span>
                        <span className="text-xs font-normal text-muted-foreground">{c.detalle}</span>
                      </span>
                    </Button>
                  </form>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
