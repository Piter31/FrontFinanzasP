"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Plus, Receipt, Trash2, X } from "lucide-react";
import { Card } from "@/components/card";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { CONCEPTOS_FIJOS } from "@/lib/data";
import { formatDate, toISODate } from "@/lib/format";
import { useCurrency } from "@/lib/use-currency";
import { useTransactions } from "@/lib/transactions-context";
import type { Transaction } from "@/lib/types";

const OTRO = "Otro";

const inputClass =
  "w-full rounded-xl border border-zinc-300 bg-transparent px-3 py-2.5 text-sm outline-none transition-colors placeholder:text-zinc-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700 dark:placeholder:text-zinc-500";

/** Mes de una fecha yyyy-mm-dd ("yyyy-mm"). */
const monthOf = (iso: string) => iso.slice(0, 7);

export default function GastosFijosPage() {
  const { transactions, loading, deleteTransaction } = useTransactions();
  const { format } = useCurrency();
  const [modalOpen, setModalOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Transaction | null>(null);

  const mesActual = monthOf(toISODate(new Date()));
  const nombreMes = new Date().toLocaleDateString("es-AR", {
    month: "long",
    year: "numeric",
  });

  const { fijosMes, totalFijos, gastosMes } = useMemo(() => {
    const delMes = transactions.filter(
      (t) => t.tipo === "gasto" && monthOf(t.fecha) === mesActual,
    );
    const fijos = delMes
      .filter((t) => t.fijo)
      .sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0));
    return {
      fijosMes: fijos,
      totalFijos: fijos.reduce((acc, t) => acc + t.monto, 0),
      gastosMes: delMes.reduce((acc, t) => acc + t.monto, 0),
    };
  }, [transactions, mesActual]);

  const porcentaje = gastosMes > 0 ? (totalFijos / gastosMes) * 100 : 0;

  const confirmDelete = () => {
    if (!pendingDelete) return;
    deleteTransaction(pendingDelete.id).catch(() => {
      // los 401 ya redirigen a /login; otros errores se ignoran en la UI
    });
    setPendingDelete(null);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6 lg:p-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Gastos fijos</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Servicios y pagos que se repiten todos los meses. Se suman a tus
            gastos del mes.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-600"
        >
          <Plus className="size-4" />
          Agregar gasto fijo
        </button>
      </header>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card className="p-5">
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Gastos fijos de {nombreMes}
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-rose-500">
            {format(totalFijos)}
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            {fijosMes.length}{" "}
            {fijosMes.length === 1 ? "gasto cargado" : "gastos cargados"}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Peso sobre los gastos del mes
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums">
            {porcentaje.toFixed(0)}%
          </p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
            <div
              className="h-full rounded-full bg-rose-500 transition-all"
              style={{ width: `${Math.min(100, porcentaje)}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
            Gastos del mes: {format(gastosMes)}
          </p>
        </Card>
      </div>

      <Card>
        {loading ? (
          <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {[0, 1, 2].map((i) => (
              <li key={i} className="flex items-center gap-4 px-4 py-3.5 sm:px-5">
                <div className="size-9 animate-pulse rounded-xl bg-zinc-200 dark:bg-zinc-800" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-1/3 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
                  <div className="h-2.5 w-1/4 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
                </div>
              </li>
            ))}
          </ul>
        ) : fijosMes.length === 0 ? (
          <p className="p-10 text-center text-sm text-zinc-500">
            Todavía no cargaste gastos fijos este mes. Agregá luz, agua, gas,
            internet y otros con el botón de arriba.
          </p>
        ) : (
          <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {fijosMes.map((t) => (
              <li key={t.id} className="flex items-center gap-4 px-4 py-3.5 sm:px-5">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-rose-500/10 text-rose-500">
                  <Receipt className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{t.categoria}</p>
                  <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                    {t.descripcion ? `${t.descripcion} · ` : ""}
                    {formatDate(t.fecha)}
                  </p>
                </div>
                <span className="shrink-0 text-sm font-semibold tabular-nums text-rose-500">
                  -{format(t.monto)}
                </span>
                <button
                  type="button"
                  onClick={() => setPendingDelete(t)}
                  aria-label="Eliminar gasto fijo"
                  title="Eliminar"
                  className="grid size-8 shrink-0 place-items-center rounded-lg text-zinc-400 transition-colors hover:bg-rose-500/10 hover:text-rose-500"
                >
                  <Trash2 className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {modalOpen && <FixedExpenseModal onClose={() => setModalOpen(false)} />}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Eliminar gasto fijo"
        message={`¿Eliminar "${
          pendingDelete?.categoria ?? "este gasto"
        }"? Esta acción no se puede deshacer.`}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}

function FixedExpenseModal({ onClose }: { onClose: () => void }) {
  const { addTransaction } = useTransactions();
  const { symbol } = useCurrency();
  const [concepto, setConcepto] = useState("");
  const [otro, setOtro] = useState("");
  const [monto, setMonto] = useState("");
  const [fecha, setFecha] = useState(() => toISODate(new Date()));
  const [descripcion, setDescripcion] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const nombre = (concepto === OTRO ? otro : concepto).trim();
    const valor = Number(monto);
    if (!nombre) return setError("Elegí o escribí un concepto.");
    if (!Number.isFinite(valor) || valor <= 0) {
      return setError("Ingresá un monto válido mayor a 0.");
    }
    if (!fecha) return setError("Seleccioná una fecha.");
    setError("");
    setSaving(true);
    try {
      await addTransaction({
        tipo: "gasto",
        monto: Math.round(valor * 100) / 100,
        categoria: nombre,
        fecha,
        descripcion: descripcion.trim() || undefined,
        fijo: true,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo guardar. Inténtalo de nuevo.",
      );
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Agregar gasto fijo"
        className="relative w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="absolute right-4 top-4 grid size-8 place-items-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
        >
          <X className="size-4" />
        </button>

        <h2 className="text-center text-xl font-semibold">Agregar gasto fijo</h2>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <span className="mb-1.5 block text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Concepto
            </span>
            <div className="flex flex-wrap gap-2">
              {[...CONCEPTOS_FIJOS, OTRO].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setConcepto(c)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                    concepto === c
                      ? "border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                      : "border-zinc-300 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
            {concepto === OTRO && (
              <input
                type="text"
                placeholder="Ej: Gimnasio"
                value={otro}
                onChange={(e) => setOtro(e.target.value)}
                maxLength={60}
                autoFocus
                className={`${inputClass} mt-3`}
              />
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Monto
              </span>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-zinc-400">
                  {symbol}
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={monto}
                  onChange={(e) => setMonto(e.target.value)}
                  className={`${inputClass} pl-10`}
                />
              </div>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Fecha
              </span>
              <input
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                className={inputClass}
              />
            </label>
          </div>

          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Descripción
            </span>
            <input
              type="text"
              placeholder="opcional (ej: factura bimestral)"
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              maxLength={80}
              className={inputClass}
            />
          </label>

          {error && <p className="text-sm text-rose-500">{error}</p>}

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-zinc-300 px-4 py-2.5 text-sm font-medium transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? "Guardando…" : "Guardar gasto fijo"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
