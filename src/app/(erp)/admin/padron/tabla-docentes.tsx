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
import type { TipoContrato } from "@/generated/prisma/enums";
import { eliminarDocente, guardarDocente } from "./actions";

export type FilaDocente = {
  idDocente: number;
  codigoDocente: string;
  nombres: string;
  apellidos: string;
  correoInstitucional: string;
  tipoContrato: TipoContrato;
  maxHorasLectivas: number;
  secciones: number;
  horasAsignadas: number;
};

export const CONTRATO: Record<TipoContrato, { label: string; corto: string; horas: number }> = {
  NOMBRADO_TC: { label: "Nombrado, tiempo completo", corto: "Nombrado TC", horas: 20 },
  DE: { label: "Dedicación exclusiva", corto: "Ded. exclusiva", horas: 16 },
  CONTRATADO_TP: { label: "Contratado, tiempo parcial", corto: "Contratado TP", horas: 10 },
};

export function TablaDocentes({ docentes }: { docentes: FilaDocente[] }) {
  const [editando, setEditando] = useState<FilaDocente | "nuevo" | null>(null);
  const actual = editando === "nuevo" ? null : editando;

  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{docentes.length} docentes</p>
        <Button onClick={() => setEditando("nuevo")}><Plus /> Nuevo docente</Button>
      </div>

      <div className="overflow-x-auto rounded-xl ring-1 ring-foreground/10">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Código</TableHead>
              <TableHead>Docente</TableHead>
              <TableHead className="hidden xl:table-cell">Correo</TableHead>
              <TableHead>Contrato</TableHead>
              <TableHead className="text-right">Carga del periodo</TableHead>
              <TableHead className="w-20"><span className="sr-only">Acciones</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {docentes.map((d) => (
              <TableRow key={d.idDocente}>
                <TableCell className="font-mono text-xs">{d.codigoDocente}</TableCell>
                <TableCell className="font-medium">{d.apellidos}, {d.nombres}</TableCell>
                <TableCell className="hidden text-muted-foreground xl:table-cell">{d.correoInstitucional}</TableCell>
                <TableCell><Badge variant="outline" title={CONTRATO[d.tipoContrato].label}>{CONTRATO[d.tipoContrato].corto}</Badge></TableCell>
                <TableCell className="text-right tabular-nums">
                  {d.horasAsignadas} / {d.maxHorasLectivas} h
                  <span className="block text-xs text-muted-foreground">{d.secciones} secciones</span>
                </TableCell>
                <TableCell>
                  <div className="flex justify-end gap-1">
                    <Button variant="ghost" size="icon-sm" aria-label={`Editar ${d.codigoDocente}`} onClick={() => setEditando(d)}>
                      <Pencil />
                    </Button>
                    <Confirmar
                      boton={<Button variant="ghost" size="icon-sm" aria-label={`Eliminar ${d.codigoDocente}`}><Trash2 /></Button>}
                      titulo={`¿Eliminar a ${d.nombres} ${d.apellidos}?`}
                      descripcion="Se borra del padrón y su cuenta queda desactivada. No es posible si ya tiene secciones asignadas."
                      textoConfirmar="Eliminar" destructivo
                      accion={() => eliminarDocente(d.idDocente)}
                    />
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {docentes.length === 0 && (
              <TableRow><TableCell colSpan={6} className="py-8 text-center text-muted-foreground">Sin resultados.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <DialogoFormulario
        abierto={editando !== null}
        onAbiertoChange={(v) => !v && setEditando(null)}
        titulo={actual ? `Editar ${actual.codigoDocente}` : "Nuevo docente"}
        descripcion={actual ? undefined : "Se crea también su cuenta de acceso; la contraseña inicial es su código."}
        accion={guardarDocente}
      >
        <FormDocente actual={actual} />
      </DialogoFormulario>
    </div>
  );
}

function FormDocente({ actual }: { actual: FilaDocente | null }) {
  const [contrato, setContrato] = useState<TipoContrato>(actual?.tipoContrato ?? "NOMBRADO_TC");
  const [horas, setHoras] = useState(String(actual?.maxHorasLectivas ?? CONTRATO.NOMBRADO_TC.horas));

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="idDocente" value={actual?.idDocente ?? ""} />
      <Campo name="codigoDocente" label="Código">
        <Input id="codigoDocente" name="codigoDocente" defaultValue={actual?.codigoDocente} readOnly={!!actual} placeholder="D1021" required />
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
      <Campo name="tipoContrato" label="Modalidad de contrato">
        <NativeSelect
          id="tipoContrato" name="tipoContrato" value={contrato}
          onChange={(e) => {
            const nuevo = e.target.value as TipoContrato;
            setContrato(nuevo);
            setHoras(String(CONTRATO[nuevo].horas));
          }}
        >
          {(Object.keys(CONTRATO) as TipoContrato[]).map((c) => (
            <option key={c} value={c}>{CONTRATO[c].label}</option>
          ))}
        </NativeSelect>
      </Campo>
      <Campo name="maxHorasLectivas" label="Horas lectivas máximas" ayuda="Techo contractual (CU-DOC-02)">
        <Input
          id="maxHorasLectivas" name="maxHorasLectivas" type="number" min={1} max={40}
          value={horas} onChange={(e) => setHoras(e.target.value)} required
        />
      </Campo>
    </div>
  );
}
