import { describe, expect, it, vi } from "vitest";
import { DEFAULT_PUBLIC_SETTINGS, parseArNumber, publicSettingsQuery } from "./data";
import { supabase } from "@/integrations/supabase/client";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: vi.fn(), from: vi.fn() },
}));

describe("configuración pública", () => {
  it("usa únicamente datos públicos si falta la función pública", async () => {
    vi.mocked(supabase.rpc).mockReturnValue({
      returns: () => Promise.resolve({ data: null, error: { code: "PGRST202" } }),
    } as unknown as ReturnType<typeof supabase.rpc>);
    const queryFn = publicSettingsQuery.queryFn;
    if (typeof queryFn !== "function") throw new Error("Falta la consulta pública");
    const result = await queryFn({} as Parameters<typeof queryFn>[0]);
    expect(result).toEqual(DEFAULT_PUBLIC_SETTINGS);
    expect(result).not.toHaveProperty("email");
    expect(supabase.from).not.toHaveBeenCalled();
  });
});

describe("importación de números", () => {
  it("interpreta moneda argentina y decimal con punto", () => {
    expect(parseArNumber("$ 1.234,50")).toBe(1234.5);
    expect(parseArNumber("USD 1234.56")).toBe(1234.56);
  });

  it("distingue celdas vacías de valores inválidos", () => {
    expect(parseArNumber("")).toBeNull();
    expect(Number.isNaN(parseArNumber("sin costo"))).toBe(true);
    expect(parseArNumber("-12,50")).toBe(-12.5);
  });
});
