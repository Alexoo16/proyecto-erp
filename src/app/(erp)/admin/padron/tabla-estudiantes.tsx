"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Confirmar } from "@/components/confirmar";
import { Campo, DialogoFormulario } from "@/components/formulario";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { CondicionAcademica } from "@/generated/prisma/enums";
import { eliminarEstudiante, guardarEstudiante } from "./actions";

export type FilaEstudiante = {
  idEstudiante: number;
  codigoEstudiante: string;
  nombres: string;
  apellidos: string;
  correoInstitucional: string;
  condicionAcademica: CondicionAcademica;
  promedioPonderado: number;
  creditosAprobados: number;
  conHistorial: boolean;
};

const CONDICION: Record<CondicionAcademica, { label: string; variant: "secondary" | "outline" | "destructive" }> = {
  REGULAR: { label: "Regular", variant: "outline" },
  INVICTO: { label: "Invicto", variant: "secondary" },
  OBSERVADO: { label: "Observado", variant: "destructive" },
};

export function TablaEstudiantes({ estudiantes }: { estudiantes: FilaEstudiante[] }) {
  const [editando, setEditando] = useState<FilaEstudiante | "nuevo" | null>(null);
  const actual = editando === "nuevo" ? null : editando;

  return (
    <div className="grid gap-3">
      <div className="flex justify-end">
        <Button onClick={() => setEditando("nuevo")}><Plus /> Nuevo estudiante</Button>
      </div>

      <div className="overflow-x-auto rounded-xl ring-1 ring-foreground/10">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Código</TableHead>
              <TableHead>Estudiante</TableHead>
              <TableHead className="hidden xl:table-cell">Correo</TableHead>
              <TableHead>Condición</TableHead>
              <TableHead className="text-right">Promedio</TableHead>
              <TableHead className="text-right">Créditos aprob.</TableHead>
              <TableHead className="w-20"><span className="sr-only">Acciones</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {estudiantes.map((e) => (
              <TableRow key={e.idEstudiante}>
                <TableCell className="font-mono text-xs">{e.codigoEstudiante}</TableCell>
                <TableCell className="font-medium">{e.apellidos}, {e.nombres}</TableCell>
                <TableCell className="hidden text-muted-foreground xl:table-cell">{e.correoInstitucional}</TableCell>
                <TableCell><Badge variant={CONDICION[e.condicionAcademica].variant}>{CONDICION[e.condicionAcademica].label}</Badge></TableCell>
                <TableCell className="text-right tabular-nums">{e.conHistorial ? e.promedioPonderado.toFixed(2) : "—"}</TableCell>
                <TableCell className="text-right tabular-nums">{e.creditosAprobados}</TableCell>
                <TableCell>
                  <div className="flex justify-end gap-1">
                    <Button variant="ghost" size="icon-sm" aria-label={`Editar ${e.codigoEstudiante}`} onClick={() => setEditando(e)}>
                      <Pencil />
                    </Button>
                    <Confirmar
                      boton={<Button variant="ghost" size="icon-sm" aria-label={`Eliminar ${e.codigoEstudiante}`}><Trash2 /></Button>}
                      titulo={`¿Eliminar a ${e.nombres} ${e.apellidos}?`}
                      descripcion={e.conHistorial
                        ? "Tiene historial académico: el sistema no permitirá eliminarlo para conservar la trazabilidad."
                        : "Se borra del padrón y su cuenta queda desactivada."}
                      textoConfirmar="Eliminar" destructivo
                      accion={() => eliminarEstudiante(e.idEstudiante)}
                    />
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {estudiantes.length === 0 && (
              <TableRow><TableCell colSpan={7} className="py-8 text-center text-muted-foreground">Sin resultados.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <DialogoFormulario
        abierto={editando !== null}
        onAbiertoChange={(v) => !v && setEditando(null)}
        titulo={actual ? `Editar ${actual.codigoEstudiante}` : "Nuevo estudiante"}
        descripcion={actual ? undefined : "Se crea también su cuenta de acceso; la contraseña inicial es su código."}
        accion={guardarEstudiante}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <input type="hidden" name="idEstudiante" value={actual?.idEstudiante ?? ""} />
          <Campo name="codigoEstudiante" label="Código">
            <Input id="codigoEstudiante" name="codigoEstudiante" defaultValue={actual?.codigoEstudiante} readOnly={!!actual} placeholder="27200046" required />
          </Campo>
          <Campo name="correoInstitucional" label="Correo institucional">
            <Input id="correoInstitucional" name="correoInstitucional" type="email" defaultValue={actual?.correoInstitucional} required />
          </Campo>
          <Campo name="nombres" label="Nombres">
            <Input id="nombres" name="nombres" defaultValue={actual?.nombres} required />
          </Campo>
          <Campo name="apellidos" label="Apellidos">
            <Input id="apellidos" name="apellidos" defaultValue={actual?.apellidos} required />
          </Campo>
          <Campo name="condicionAcademica" label="Condición académica" className="sm:col-span-2">
            <NativeSelect id="condicionAcademica" name="condicionAcademica" defaultValue={actual?.condicionAcademica ?? "REGULAR"}>
              <option value="REGULAR">Regular</option>
              <option value="INVICTO">Invicto</option>
              <option value="OBSERVADO">Observado</option>
            </NativeSelect>
          </Campo>
        </div>
      </DialogoFormulario>
    </div>
  );
}
