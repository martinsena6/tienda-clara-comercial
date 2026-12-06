import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  Banknote,
  Calendar,
  CheckCircle2,
  CreditCard,
  Download,
  History,
  Minus,
  Percent,
  Plus,
  QrCode,
  ReceiptText,
  Search,
  ShoppingCart,
  Tag,
  Trash2,
} from "lucide-react";
import * as XLSX from "xlsx";
import { toast } from "sonner";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  createCounterSale,
  errorMessage,
  normalizeName,
  usePanelOrders,
  usePanelProducts,
} from "@/lib/data";
import { formatDate, formatPrice } from "@/lib/format";

type PaymentMethod = "efectivo" | "transferencia" | "debito" | "credito";

interface CartItem {
  product_id: string;
  name: string;
  price: number;
  stock: number;
  quantity: number;
  discount_percent: number;
}

function roundTo50(value: number): number {
  return Math.round(value / 50) * 50;
}

export const Route = createFileRoute("/_authenticated/admin/mostrador")({
  head: () => ({
    meta: [
      { title: "Venta Presencial — Festiva" },
      { name: "description", content: "Registro ágil de ventas en el local con descuentos e historial." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: VentaPresencialSimple,
});

function VentaPresencialSimple() {
  const queryClient = useQueryClient();
  const { data: products } = usePanelProducts();
  const { data: orders } = usePanelOrders();

  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("efectivo");
  const [globalDiscountPercent, setGlobalDiscountPercent] = useState<number>(0);
  const [allowNegative, setAllowNegative] = useState(false);
  const [busy, setBusy] = useState(false);
  const [lastSale, setLastSale] = useState<{ number: number; total: number } | null>(null);

  // Mes actual en formato YYYY-MM
  const currentMonthKey = useMemo(() => new Date().toISOString().slice(0, 7), []);
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthKey);

  // Lista de productos activos ordenados alfabéticamente (A-Z)
  const sortedProducts = useMemo(() => {
    return (products ?? [])
      .filter((p) => p.active)
      .sort((a, b) => a.name.localeCompare(b.name, "es", { sensitivity: "base" }));
  }, [products]);

  // Filtrado por buscador
  const filteredProducts = useMemo(() => {
    const q = normalizeName(search);
    if (!q) return sortedProducts.slice(0, 25);
    return sortedProducts.filter((p) => normalizeName(p.name).includes(q)).slice(0, 30);
  }, [search, sortedProducts]);

  // Precios calculados del ticket actual
  const { subtotalListPrice, finalTotal, totalSavings, hasAnyDiscount } = useMemo(() => {
    let listSum = 0;
    let withItemDescSum = 0;

    for (const item of cart) {
      listSum += item.price * item.quantity;
      const unitWithDesc =
        item.discount_percent > 0
          ? roundTo50(item.price * (1 - item.discount_percent / 100))
          : item.price;
      withItemDescSum += unitWithDesc * item.quantity;
    }

    const totalAfterGlobal =
      globalDiscountPercent > 0
        ? roundTo50(withItemDescSum * (1 - globalDiscountPercent / 100))
        : withItemDescSum;

    const anyDesc = cart.some((i) => i.discount_percent > 0) || globalDiscountPercent > 0;

    return {
      subtotalListPrice: listSum,
      finalTotal: totalAfterGlobal,
      totalSavings: Math.max(0, listSum - totalAfterGlobal),
      hasAnyDiscount: anyDesc,
    };
  }, [cart, globalDiscountPercent]);

  // Todas las ventas presenciales registradas (excluye las online de WhatsApp)
  const presencialOrders = useMemo(() => {
    return (orders ?? []).filter((o) => o.channel !== "whatsapp");
  }, [orders]);

  // Lista de meses disponibles en las ventas presenciales
  const availableMonths = useMemo(() => {
    const monthsSet = new Set<string>();
    monthsSet.add(currentMonthKey);
    presencialOrders.forEach((o) => {
      if (o.created_at) {
        monthsSet.add(o.created_at.slice(0, 7));
      }
    });
    return Array.from(monthsSet).sort().reverse();
  }, [presencialOrders, currentMonthKey]);

  // Ventas presenciales filtradas según el mes seleccionado
  const filteredPresencialOrders = useMemo(() => {
    if (selectedMonth === "todos") return presencialOrders;
    return presencialOrders.filter((o) => o.created_at && o.created_at.startsWith(selectedMonth));
  }, [presencialOrders, selectedMonth]);

  // Métricas del mes seleccionado
  const monthStats = useMemo(() => {
    const count = filteredPresencialOrders.length;
    const total = filteredPresencialOrders.reduce((acc, o) => acc + (o.total || 0), 0);
    const avg = count > 0 ? Math.round(total / count) : 0;
    return { count, total, avg };
  }, [filteredPresencialOrders]);

  // Agregar producto al ticket
  const addItem = (product: {
    id: string;
    name: string;
    price: number;
    stock_disponible: number;
  }) => {
    setCart((curr) => {
      const idx = curr.findIndex((i) => i.product_id === product.id);
      if (idx >= 0) {
        return curr.map((it, i) => (i === idx ? { ...it, quantity: it.quantity + 1 } : it));
      }
      return [
        ...curr,
        {
          product_id: product.id,
          name: product.name,
          price: product.price,
          stock: product.stock_disponible,
          quantity: 1,
          discount_percent: 0,
        },
      ];
    });
    setLastSale(null);
  };

  const updateQuantity = (productId: string, delta: number) => {
    setCart((curr) =>
      curr
        .map((it) => (it.product_id === productId ? { ...it, quantity: it.quantity + delta } : it))
        .filter((it) => it.quantity > 0)
    );
  };

  const updateItemDiscount = (productId: string, discount: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(discount)));
    setCart((curr) =>
      curr.map((it) => (it.product_id === productId ? { ...it, discount_percent: clamped } : it))
    );
  };

  const removeItem = (productId: string) => {
    setCart((curr) => curr.filter((it) => it.product_id !== productId));
  };

  // Registrar venta
  const handleCheckout = async () => {
    if (cart.length === 0) {
      toast.error("Seleccioná al menos un producto");
      return;
    }

    const items = cart.map((it) => {
      const unitAfterItemDesc =
        it.discount_percent > 0
          ? roundTo50(it.price * (1 - item.discount_percent / 100))
          : it.price;
      const unitEffective =
        globalDiscountPercent > 0
          ? roundTo50(unitAfterItemDesc * (1 - globalDiscountPercent / 100))
          : unitAfterItemDesc;

      return {
        product_id: it.product_id,
        quantity: it.quantity,
        unit_price: unitEffective,
      };
    });

    const methodLabel =
      paymentMethod === "efectivo"
        ? "Efectivo"
        : paymentMethod === "transferencia"
        ? "Transferencia / QR"
        : paymentMethod === "debito"
        ? "Débito"
        : "Crédito";

    // Detalle de descuentos para el historial y reporte
    const descParts: string[] = [];
    const itemsConDesc = cart.filter((i) => i.discount_percent > 0);
    if (itemsConDesc.length > 0) {
      descParts.push(`${itemsConDesc.length} prod. con desc.`);
    }
    if (globalDiscountPercent > 0) {
      descParts.push(`Desc. general ${globalDiscountPercent}%`);
    }
    const descNote = descParts.length > 0 ? ` [Desc: ${descParts.join(" + ")}]` : "";

    setBusy(true);
    try {
      const res = await createCounterSale(
        items,
        `[Pago: ${methodLabel}]${descNote}`,
        allowNegative
      );

      // Sincronizar stock y métricas al instante
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["orders"] }),
        queryClient.invalidateQueries({ queryKey: ["staff-orders"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-products"] }),
        queryClient.invalidateQueries({ queryKey: ["staff-products"] }),
        queryClient.invalidateQueries({ queryKey: ["public-products"] }),
      ]);

      setLastSale({ number: res.number, total: res.total });
      setCart([]);
      setGlobalDiscountPercent(0);
      setSearch("");
      toast.success(`¡Venta #${res.number} cobrada exitosamente!`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  // Exportar ventas presenciales a Excel (del mes seleccionado o todas)
  const exportToExcel = () => {
    if (filteredPresencialOrders.length === 0) {
      toast.error("No hay ventas en este período para exportar");
      return;
    }

    const rows = filteredPresencialOrders.map((o) => {
      const productosDetalle = (o.items ?? [])
        .map((it) => `${it.quantity}x ${it.name} ($${it.unit_price})`)
        .join(" | ");

      return {
        "N° Ticket": `#${o.number}`,
        Fecha: formatDate(o.created_at),
        Tipo: "Venta Presencial (Mostrador)",
        Productos: productosDetalle || "-",
        "Medio de Pago / Descuento": o.notes || "-",
        "Total Cobrado ($)": o.total,
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Ventas Presenciales");
    const periodoSlug = selectedMonth === "todos" ? "historico" : selectedMonth;
    XLSX.writeFile(workbook, `festiva-ventas-presenciales-${periodoSlug}.xlsx`);
    toast.success("Planilla de ventas descargada con éxito");
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* CABECERA */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <PageHeader
          title="Venta Presencial"
          description="Elegí productos, aplicá descuentos a criterio y registrá la venta en segundos."
        />
        <Button
          variant="outline"
          size="sm"
          onClick={exportToExcel}
          className="self-start sm:self-auto gap-2"
        >
          <Download className="h-4 w-4" />
          Descargar Excel ({selectedMonth === "todos" ? "Todo" : selectedMonth})
        </Button>
      </div>

      {/* CARTEL DE VENTA EXITOSA */}
      {lastSale && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-300 bg-emerald-50 p-4 dark:border-emerald-800 dark:bg-emerald-950/40">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-6 w-6 text-emerald-600" />
            <div>
              <p className="font-bold text-emerald-900 dark:text-emerald-200">
                ¡Venta #{lastSale.number} cobrada!
              </p>
              <p className="text-xs text-emerald-800 dark:text-emerald-300">
                Total: {formatPrice(lastSale.total)} · Stock descontado
              </p>
            </div>
          </div>
          <Button size="sm" variant="ghost" onClick={() => setLastSale(null)}>
            Cerrar
          </Button>
        </div>
      )}

      {/* TICKET ACTUAL */}
      {cart.length > 0 && (
        <div className="rounded-xl border border-primary/30 bg-card p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b pb-3">
            <h2 className="font-bold text-base flex items-center gap-2">
              <ShoppingCart className="h-5 w-5 text-primary" />
              Ticket a Cobrar ({cart.length} {cart.length === 1 ? "artículo" : "artículos"})
            </h2>
            <Button
              variant="ghost"
              size="sm"
              className="text-xs text-muted-foreground hover:text-destructive h-7"
              onClick={() => {
                setCart([]);
                setGlobalDiscountPercent(0);
              }}
            >
              Vaciar
            </Button>
          </div>

          {/* LISTA DE ITEMS DEL TICKET CON DESCUENTO INDIVIDUAL */}
          <div className="divide-y max-h-72 overflow-y-auto pr-1">
            {cart.map((item) => {
              const unitFinal =
                item.discount_percent > 0
                  ? roundTo50(item.price * (1 - item.discount_percent / 100))
                  : item.price;
              const subtotalItem = unitFinal * item.quantity;

              return (
                <div
                  key={item.product_id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-sm truncate">{item.name}</p>
                      {item.discount_percent > 0 && (
                        <span className="inline-flex items-center rounded-md bg-emerald-100 px-1.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                          -{item.discount_percent}% desc.
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                      {item.discount_percent > 0 ? (
                        <>
                          <span className="line-through text-muted-foreground/70">
                            {formatPrice(item.price)}
                          </span>
                          <span className="font-bold text-emerald-600 dark:text-emerald-400">
                            {formatPrice(unitFinal)}
                          </span>
                        </>
                      ) : (
                        <span>{formatPrice(item.price)}</span>
                      )}
                      <span>c/u · Subtotal:</span>
                      <span className="font-bold text-foreground">{formatPrice(subtotalItem)}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap justify-between sm:justify-end">
                    {/* Control de % de descuento individual */}
                    <div className="flex items-center gap-1 bg-muted/60 px-2 py-1 rounded-lg border text-xs">
                      <Percent className="h-3 w-3 text-muted-foreground" />
                      <span className="text-[11px] text-muted-foreground font-medium">Desc:</span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={5}
                        value={item.discount_percent === 0 ? "" : item.discount_percent}
                        placeholder="0"
                        onChange={(e) =>
                          updateItemDiscount(
                            item.product_id,
                            Number(e.target.value) || 0
                          )
                        }
                        className="w-12 h-6 rounded bg-background border px-1 text-center font-bold text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                      />
                      <span className="font-bold text-muted-foreground">%</span>
                    </div>

                    {/* Botones de Cantidad y Borrar */}
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => updateQuantity(item.product_id, -1)}
                      >
                        <Minus className="h-3 w-3" />
                      </Button>
                      <span className="w-7 text-center text-sm font-bold">{item.quantity}</span>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => updateQuantity(item.product_id, 1)}
                      >
                        <Plus className="h-3 w-3" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive ml-0.5"
                        onClick={() => removeItem(item.product_id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* DESCUENTO GLOBAL A LA VENTA */}
          <div className="space-y-2 pt-2 border-t">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Tag className="h-3.5 w-3.5 text-primary" />
                Descuento extra a toda la venta (a criterio)
              </label>
              {globalDiscountPercent > 0 && (
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  -{globalDiscountPercent}% extra aplicado
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {[0, 5, 10, 15, 20].map((pct) => (
                <Button
                  key={pct}
                  type="button"
                  variant={globalDiscountPercent === pct ? "default" : "outline"}
                  size="sm"
                  className="h-7 text-xs font-medium px-2.5"
                  onClick={() => setGlobalDiscountPercent(pct)}
                >
                  {pct === 0 ? "Sin desc." : `${pct}%`}
                </Button>
              ))}
              <div className="flex items-center gap-1 ml-auto">
                <span className="text-xs text-muted-foreground">Otro %:</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  value={globalDiscountPercent === 0 ? "" : globalDiscountPercent}
                  placeholder="0"
                  onChange={(e) =>
                    setGlobalDiscountPercent(
                      Math.max(0, Math.min(100, Number(e.target.value) || 0))
                    )
                  }
                  className="w-12 h-7 rounded bg-background border px-1.5 text-center font-bold text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                />
                <span className="text-xs font-bold text-muted-foreground">%</span>
              </div>
            </div>
          </div>

          {/* FORMA DE PAGO */}
          <div className="space-y-2 pt-2 border-t">
            <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Forma de Pago
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <Button
                type="button"
                variant={paymentMethod === "efectivo" ? "default" : "outline"}
                size="sm"
                className="gap-1.5 text-xs font-medium"
                onClick={() => setPaymentMethod("efectivo")}
              >
                <Banknote className="h-4 w-4" /> Efectivo
              </Button>
              <Button
                type="button"
                variant={paymentMethod === "transferencia" ? "default" : "outline"}
                size="sm"
                className="gap-1.5 text-xs font-medium"
                onClick={() => setPaymentMethod("transferencia")}
              >
                <QrCode className="h-4 w-4" /> Transf. / QR
              </Button>
              <Button
                type="button"
                variant={paymentMethod === "debito" ? "default" : "outline"}
                size="sm"
                className="gap-1.5 text-xs font-medium"
                onClick={() => setPaymentMethod("debito")}
              >
                <CreditCard className="h-4 w-4" /> Débito
              </Button>
              <Button
                type="button"
                variant={paymentMethod === "credito" ? "default" : "outline"}
                size="sm"
                className="gap-1.5 text-xs font-medium"
                onClick={() => setPaymentMethod("credito")}
              >
                <CreditCard className="h-4 w-4" /> Crédito
              </Button>
            </div>
          </div>

          {/* RESUMEN Y BOTÓN COBRAR */}
          <div className="pt-3 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <Switch checked={allowNegative} onCheckedChange={setAllowNegative} />
              Permitir stock negativo
            </label>

            <div className="flex items-center justify-between sm:justify-end gap-4">
              <div className="text-right">
                {hasAnyDiscount && (
                  <div className="text-xs text-muted-foreground">
                    <span>Lista: {formatPrice(subtotalListPrice)}</span>
                    <span className="ml-1.5 font-semibold text-emerald-600 dark:text-emerald-400">
                      (Ahorro: -{formatPrice(totalSavings)})
                    </span>
                  </div>
                )}
                <span className="text-xs text-muted-foreground block">Total a Cobrar</span>
                <span className="text-2xl font-black text-primary">{formatPrice(finalTotal)}</span>
              </div>
              <Button
                size="lg"
                className="font-bold text-base px-6 py-6 shadow-sm"
                disabled={busy}
                onClick={handleCheckout}
              >
                {busy ? "Cobrando…" : `Cobrar ${formatPrice(finalTotal)}`}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* BUSCADOR Y LISTA ALFABÉTICA DE PRODUCTOS */}
      <div className="rounded-xl border bg-card p-5 space-y-4">
        <div>
          <h2 className="font-semibold text-base mb-1">Buscar y Seleccionar Producto</h2>
          <p className="text-xs text-muted-foreground">
            Escribí el nombre del producto o seleccionalo de la lista ordenada alfabéticamente (A-Z).
          </p>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar golosina o artículo por nombre…"
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button
              type="button"
              className="absolute right-3 top-2.5 text-xs text-muted-foreground hover:text-foreground"
              onClick={() => setSearch("")}
            >
              Limpiar
            </button>
          )}
        </div>

        {/* LISTADO DE PRODUCTOS */}
        <div className="divide-y border rounded-lg max-h-[380px] overflow-y-auto">
          {filteredProducts.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">
              No se encontraron productos con ese nombre.
            </p>
          ) : (
            filteredProducts.map((p) => {
              const inCart = cart.find((it) => it.product_id === p.id);
              return (
                <div
                  key={p.id}
                  className="p-3 flex items-center justify-between gap-3 hover:bg-muted/40 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-sm truncate">{p.name}</p>
                    <p className="text-xs text-muted-foreground">
                      Stock:{" "}
                      <span
                        className={
                          p.stock_disponible <= 5
                            ? "font-bold text-destructive"
                            : "font-medium"
                        }
                      >
                        {p.stock_disponible} un.
                      </span>{" "}
                      · Precio:{" "}
                      <span className="font-semibold text-primary">{formatPrice(p.price)}</span>
                    </p>
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    variant={inCart ? "secondary" : "outline"}
                    className="gap-1.5 shrink-0"
                    onClick={() => addItem(p)}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {inCart ? `Agregado (${inCart.quantity})` : "Agregar"}
                  </Button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* REGISTRO HISTÓRICO DE VENTAS EN MOSTRADOR (MES A MES) */}
      <div className="rounded-xl border bg-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-3">
          <div>
            <h2 className="font-semibold text-base flex items-center gap-2">
              <History className="h-5 w-5 text-primary" />
              Registro de Ventas en Mostrador
            </h2>
            <p className="text-xs text-muted-foreground">
              Quedan guardadas acá permanentemente para tu control diario y descarga mensual en Excel.
            </p>
          </div>

          {/* Selector de Mes */}
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <Calendar className="h-4 w-4 text-muted-foreground" />
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="text-xs font-semibold bg-background border rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary"
            >
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {m === currentMonthKey ? `Mes actual (${m})` : m}
                </option>
              ))}
              <option value="todos">Todos los meses (Histórico completo)</option>
            </select>
          </div>
        </div>

        {/* Tarjetas de Resumen del Período */}
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-lg border bg-muted/30 p-3">
            <span className="text-[11px] font-medium text-muted-foreground block">
              Facturado en {selectedMonth === "todos" ? "Histórico" : selectedMonth}
            </span>
            <span className="text-base sm:text-lg font-black text-primary">
              {formatPrice(monthStats.total)}
            </span>
          </div>
          <div className="rounded-lg border bg-muted/30 p-3">
            <span className="text-[11px] font-medium text-muted-foreground block">
              Ventas Realizadas
            </span>
            <span className="text-base sm:text-lg font-black text-foreground">
              {monthStats.count} {monthStats.count === 1 ? "venta" : "ventas"}
            </span>
          </div>
          <div className="rounded-lg border bg-muted/30 p-3">
            <span className="text-[11px] font-medium text-muted-foreground block">
              Ticket Promedio
            </span>
            <span className="text-base sm:text-lg font-black text-foreground">
              {formatPrice(monthStats.avg)}
            </span>
          </div>
        </div>

        {/* Lista de Ventas del Período */}
        <div className="divide-y border rounded-lg max-h-[420px] overflow-y-auto">
          {filteredPresencialOrders.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground space-y-1">
              <ReceiptText className="h-8 w-8 mx-auto text-muted-foreground/50 mb-2" />
              <p className="font-medium">No hay ventas registradas en este período.</p>
              <p className="text-xs text-muted-foreground/80">
                Las ventas que cobres arriba aparecerán aquí de forma automática.
              </p>
            </div>
          ) : (
            filteredPresencialOrders.map((o) => (
              <div
                key={o.id}
                className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-muted/30 transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-primary">#{o.number}</span>
                    <span className="text-xs text-muted-foreground">
                      {formatDate(o.created_at)}
                    </span>
                    {o.notes && (
                      <span className="inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                        {o.notes}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                    {(o.items ?? []).map((it) => `${it.quantity}x ${it.name}`).join(" · ")}
                  </p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <span className="font-black text-base text-foreground">
                    {formatPrice(o.total)}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
