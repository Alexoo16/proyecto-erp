"use client";

import { Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Confirmar } from "@/components/confirmar";
import { Campo, DialogoFormulario } from "@/components/formulario";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import type { TipoCurso } from "@/generated/prisma/enums";
import { cn } from "@/lib/utils";
import { eliminarCurso, guardarCurso } from "./actions";

export type CursoMalla = {
  idCurso: number;
  codigoCurso: string;
  nombreCurso: string;
  creditos: number;
  cicloNivel: number;
  tipoCurso: TipoCurso;
  horasTeoria: number;
  horasLab: number;
  requisitos: number[];
  enUso: boolean;
};

export function Malla({ cursos }: { cursos: CursoMalla[] }) {
  const [foco, setFoco] = useState<number | null>(null);
  const [editando, setEditando] = useState<CursoMalla | "nuevo" | null>(null);

  const porId = useMemo(() => new Map(cursos.map((c) => [c.idCurso, c])), [cursos]);
  const ciclos = useMemo(() => [...new Set(cursos.map((c) => c.cicloNivel))].sort((a, b) => a - b), [cursos]);

  const enfocado = foco ? porId.get(foco) : undefined;
  const requisitosFoco = new Set(enfocado?.requisitos ?? []);
  const dependientesFoco = new Set(
    enfocado ? cursos.filter((c) => c.requisitos.includes(enfocado.idCurso)).map((c) => c.idCurso) : [],
  );
  const actual = editando === "nuevo" ? null : editando;

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          <span>Pasa el cursor por un curso:</span>
          <span className="flex items-center gap-1.5"><span className="size-3 rounded-sm bg-amber-500" /> sus prerrequisitos</span>
          <span className="flex items-center gap-1.5"><span className="size-3 rounded-sm bg-sky-500" /> cursos que lo exigen</span>
        </div>
        <Button onClick={() => setEditando("nuevo")}><Plus /> Nuevo curso</Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        {ciclos.map((ciclo) => {
          const delCiclo = cursos.filter((c) => c.cicloNivel === ciclo);
          return (
            <section key={ciclo} className="grid content-start gap-2 rounded-xl bg-muted/50 p-2.5">
              <header className="flex items-baseline justify-between px-1">
                <h2 className="text-sm font-semibold">Ciclo {ciclo}</h2>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {delCiclo.reduce((s, c) => s + c.creditos, 0)} créditos
                </span>
              </header>
              {delCiclo.map((c) => (
                <button
                  key={c.idCurso}
                  type="button"
                  onMouseEnter={() => setFoco(c.idCurso)}
                  onMouseLeave={() => setFoco(null)}
                  onFocus={() => setFoco(c.idCurso)}
                  onBlur={() => setFoco(null)}
                  onClick={() => setEditando(c)}
                  className={cn(
                    "grid gap-1 rounded-lg border bg-card p-2.5 text-left transition-all outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    foco && foco !== c.idCurso && !requisitosFoco.has(c.idCurso) && !dependientesFoco.has(c.idCurso) && "opacity-40",
                    foco === c.idCurso && "border-primary ring-2 ring-primary/30",
                    requisitosFoco.has(c.idCurso) && "border-amber-500 ring-2 ring-amber-500/30",
                    dependientesFoco.has(c.idCurso) && "border-sky-500 ring-2 ring-sky-500/30",
                  )}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-medium">{c.codigoCurso}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">{c.creditos} cr</span>
                  </span>
                  <span className="text-sm leading-snug">{c.nombreCurso}</span>
                  <span className="flex flex-wrap gap-1">
                    {c.tipoCurso === "ELECTIVO" && <Badge variant="secondary">Electivo</Badge>}
                    {c.requisitos.map((r) => (
                      <Badge key={r} variant="outline" className="font-mono text-[10px]">{porId.get(r)?.codigoCurso}</Badge>
                    ))}
                  </span>
                </button>
              ))}
            </section>
          );
        })}
      </div>

      <DialogoFormulario
        abierto={editando !== null}
        onAbiertoChange={(v) => !v && setEditando(null)}
        titulo={actual ? `Editar ${actual.codigoCurso}` : "Nuevo curso"}
        descripcion="Los prerrequisitos no pueden formar ciclos: la base de datos rechaza cualquier dependencia circular (RI-01)."
        accion={guardarCurso}
        ancho="sm:max-w-2xl"
        pie={actual && (
          <Confirmar
            boton={<Button type="button" variant="ghost" className="mr-auto text-destructive"><Trash2 /> Eliminar</Button>}
            titulo={`¿Eliminar ${actual.codigoCurso}?`}
            descripcion={actual.enUso
              ? "Este curso tiene historial académico o secciones. La base de datos impedirá eliminarlo para conservar la trazabilidad."
              : "Se eliminará el curso y sus relaciones de prerrequisito."}
            textoConfirmar="Eliminar" destructivo
            accion={async () => {
              const r = await eliminarCurso(actual.idCurso);
              if (r?.ok) setEditando(null);
              return r;
            }}
          />
        )}
      >
        <input type="hidden" name="idCurso" value={actual?.idCurso ?? ""} />
        <div className="grid gap-4 sm:grid-cols-4">
          <Campo name="codigoCurso" label="Código">
            <Input id="codigoCurso" name="codigoCurso" defaultValue={actual?.codigoCurso} placeholder="SIS701" required />
          </Campo>
          <Campo name="nombreCurso" label="Nombre" className="sm:col-span-3">
            <Input id="nombreCurso" name="nombreCurso" defaultValue={actual?.nombreCurso} required />
          </Campo>
          <Campo name="creditos" label="Créditos">
            <Input id="creditos" name="creditos" type="number" min={1} max={10} defaultValue={actual?.creditos ?? 3} required />
          </Campo>
          <Campo name="cicloNivel" label="Ciclo">
            <Input id="cicloNivel" name="cicloNivel" type="number" min={1} max={10} defaultValue={actual?.cicloNivel ?? 1} required />
          </Campo>
          <Campo name="horasTeoria" label="Horas teoría">
            <Input id="horasTeoria" name="horasTeoria" type="number" min={0} max={10} defaultValue={actual?.horasTeoria ?? 2} required />
          </Campo>
          <Campo name="horasLab" label="Horas laboratorio">
            <Input id="horasLab" name="horasLab" type="number" min={0} max={10} defaultValue={actual?.horasLab ?? 2} required />
          </Campo>
          <Campo name="tipoCurso" label="Tipo" className="sm:col-span-2">
            <NativeSelect id="tipoCurso" name="tipoCurso" defaultValue={actual?.tipoCurso ?? "OBLIGATORIO"}>
              <option value="OBLIGATORIO">Obligatorio</option>
              <option value="ELECTIVO">Electivo</option>
            </NativeSelect>
          </Campo>
        </div>

        <fieldset className="grid gap-2">
          <legend className="mb-1 text-sm font-medium">Prerrequisitos</legend>
          <div className="grid max-h-64 gap-3 overflow-y-auto rounded-lg border p-3 sm:grid-cols-2">
            {ciclos.map((ciclo) => (
              <div key={ciclo} className="grid content-start gap-1">
                <p className="text-xs font-medium text-muted-foreground">Ciclo {ciclo}</p>
                {cursos
                  .filter((c) => c.cicloNivel === ciclo && c.idCurso !== actual?.idCurso)
                  .map((c) => (
                    <label key={c.idCurso} className="flex items-start gap-2 text-sm">
                      <input
                        type="checkbox" name="requisitos" value={c.idCurso}
                        defaultChecked={actual?.requisitos.includes(c.idCurso)}
                        className="mt-0.5 size-4 accent-primary"
                      />
                      <span><span className="font-mono text-xs">{c.codigoCurso}</span> {c.nombreCurso}</span>
                    </label>
                  ))}
              </div>
            ))}
          </div>
        </fieldset>
      </DialogoFormulario>
    </div>
  );
}
