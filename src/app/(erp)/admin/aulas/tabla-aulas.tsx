"use client";

import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Confirmar } from "@/components/confirmar";
import { Campo, DialogoFormulario } from "@/components/formulario";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { EstadoOperativo, TipoAmbiente } from "@/generated/prisma/enums";
import { eliminarAula, guardarAula } from "./actions";

export type FilaAula = {
  idAula: number;
  pabellon: string;
  numeroAula: string;
  aforoMaximo: number;
  tipoAmbiente: TipoAmbiente;
  estadoOperativo: EstadoOperativo;
  equipamiento: string | null;
  sesiones: number;
};

const TIPO: Record<TipoAmbiente, string> = { TEORIA: "Teoría", LABORATORIO: "Laboratorio" };

export function TablaAulas({ aulas }: { aulas: FilaAula[] }) {
  const [texto, setTexto] = useState("");
  const [pabellon, setPabellon] = useState("");
  const [tipo, setTipo] = useState("");
  const [editando, setEditando] = useState<FilaAula | "nueva" | null>(null);

  const pabellones = useMemo(() => [...new Set(aulas.map((a) => a.pabellon))].sort(), [aulas]);
  const visibles = aulas.filter((a) => {
    const t = texto.trim().toLowerCase();
    return (
      (!t || `${a.numeroAula} ${a.equipamiento ?? ""}`.toLowerCase().includes(t)) &&
      (!pabellon || a.pabellon === pabellon) &&
      (!tipo || a.tipoAmbiente === tipo)
    );
  });

  const actual = editando === "nueva" ? null : editando;

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Buscar aula" placeholder="Buscar por aula o equipamiento" className="pl-8"
            value={texto} onChange={(e) => setTexto(e.target.value)}
          />
        </div>
        <NativeSelect aria-label="Pabellón" value={pabellon} onChange={(e) => setPabellon(e.target.value)} className="w-40">
          <option value="">Todos los pabellones</option>
          {pabellones.map((p) => <option key={p} value={p}>{p}</option>)}
        </NativeSelect>
        <NativeSelect aria-label="Tipo" value={tipo} onChange={(e) => setTipo(e.target.value)} className="w-36">
          <option value="">Todos los tipos</option>
          <option value="TEORIA">Teoría</option>
          <option value="LABORATORIO">Laboratorio</option>
        </NativeSelect>
        <Button onClick={() => setEditando("nueva")}><Plus /> Nueva aula</Button>
      </div>

      <div className="overflow-x-auto rounded-xl ring-1 ring-foreground/10">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Pabellón</TableHead>
              <TableHead>Ambiente</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead className="text-right">Aforo</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="hidden xl:table-cell">Equipamiento</TableHead>
              <TableHead className="text-right">Sesiones</TableHead>
              <TableHead className="w-20"><span className="sr-only">Acciones</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibles.map((a) => (
              <TableRow key={a.idAula}>
                <TableCell>{a.pabellon}</TableCell>
                <TableCell className="font-medium">{a.numeroAula}</TableCell>
                <TableCell>{TIPO[a.tipoAmbiente]}</TableCell>
                <TableCell className="text-right tabular-nums">{a.aforoMaximo}</TableCell>
                <TableCell>
                  {a.estadoOperativo === "HABILITADO"
                    ? <Badge variant="secondary">Habilitado</Badge>
                    : <Badge variant="destructive">Mantenimiento</Badge>}
                </TableCell>
                <TableCell className="hidden max-w-64 truncate text-muted-foreground xl:table-cell">{a.equipamiento}</TableCell>
                <TableCell className="text-right tabular-nums">{a.sesiones}</TableCell>
                <TableCell>
                  <div className="flex justify-end gap-1">
                    <Button variant="ghost" size="icon-sm" aria-label={`Editar ${a.numeroAula}`} onClick={() => setEditando(a)}>
                      <Pencil />
                    </Button>
                    <Confirmar
                      boton={<Button variant="ghost" size="icon-sm" aria-label={`Eliminar ${a.numeroAula}`}><Trash2 /></Button>}
                      titulo={`¿Eliminar ${a.numeroAula} (${a.pabellon})?`}
                      descripcion="Solo se pueden eliminar ambientes que nunca tuvieron clases programadas. Si ya se usó, pásalo a mantenimiento."
                      textoConfirmar="Eliminar" destructivo
                      accion={() => eliminarAula(a.idAula)}
                    />
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {visibles.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                  No hay ambientes con esos filtros.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <DialogoFormulario
        abierto={editando !== null}
        onAbiertoChange={(v) => !v && setEditando(null)}
        titulo={actual ? `Editar ${actual.numeroAula}` : "Nueva aula o laboratorio"}
        descripcion="La combinación pabellón + ambiente debe ser única y el aforo, mayor a cero."
        accion={guardarAula}
      >
        <input type="hidden" name="idAula" value={actual?.idAula ?? ""} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo name="pabellon" label="Pabellón">
            <Input id="pabellon" name="pabellon" list="lista-pabellones" defaultValue={actual?.pabellon} required />
            <datalist id="lista-pabellones">
              {pabellones.map((p) => <option key={p} value={p} />)}
            </datalist>
          </Campo>
          <Campo name="numeroAula" label="Número o nombre">
            <Input id="numeroAula" name="numeroAula" placeholder="Aula 104, Lab Redes" defaultValue={actual?.numeroAula} required />
          </Campo>
          <Campo name="aforoMaximo" label="Aforo máximo" ayuda="Carpetas o estaciones de trabajo">
            <Input id="aforoMaximo" name="aforoMaximo" type="number" min={1} defaultValue={actual?.aforoMaximo} required />
          </Campo>
          <Campo name="tipoAmbiente" label="Tipo de ambiente">
            <NativeSelect id="tipoAmbiente" name="tipoAmbiente" defaultValue={actual?.tipoAmbiente ?? "TEORIA"}>
              <option value="TEORIA">Teoría</option>
              <option value="LABORATORIO">Laboratorio</option>
            </NativeSelect>
          </Campo>
          <Campo name="estadoOperativo" label="Estado operativo" className="sm:col-span-2">
            <NativeSelect id="estadoOperativo" name="estadoOperativo" defaultValue={actual?.estadoOperativo ?? "HABILITADO"}>
              <option value="HABILITADO">Habilitado</option>
              <option value="MANTENIMIENTO">Mantenimiento</option>
            </NativeSelect>
          </Campo>
          <Campo name="equipamiento" label="Equipamiento (opcional)" className="sm:col-span-2">
            <Input id="equipamiento" name="equipamiento" defaultValue={actual?.equipamiento ?? ""} />
          </Campo>
        </div>
      </DialogoFormulario>
    </div>
  );
}
