import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ArrowUpRight, MessageCircle, ShieldCheck, Sparkles, Truck } from "lucide-react";
import { useState } from "react";
import { CatalogLayout } from "@/components/catalog/CatalogLayout";
import { HowToBuyDialog } from "@/components/catalog/HowToBuyDialog";
import { Button } from "@/components/ui/button";
import { bannersQuery } from "@/lib/data";
import heroImg from "@/assets/festiva-portada.jpg.asset.json";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Festiva — Golosinas y cotillón" },
      {
        name: "description",
        content:
          "Golosinas, chocolates, gomitas, combos y cotillón para tus fiestas. Pedí por WhatsApp.",
      },
      { property: "og:title", content: "Festiva — Golosinas y cotillón" },
      { property: "og:description", content: "Todo para festejar: golosinas, combos y cotillón." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

function Home() {
  const [howToBuyOpen, setHowToBuyOpen] = useState(false);
  const { data: banners = [] } = useQuery(bannersQuery);
  const activeBanners = banners.filter((b) => b.active);

  return (
    <CatalogLayout>
      <section className="mx-auto grid max-w-4xl items-center gap-8 overflow-hidden rounded-3xl bg-secondary p-6 text-center sm:p-10 md:grid-cols-2 md:text-left">
        <div>
          <h1 className="font-display text-3xl font-extrabold leading-tight sm:text-4xl">
            Festiva — Golosinas, combos y cotillón
          </h1>
          <p className="mt-4 text-muted-foreground">
            Todo para festejar tus cumpleaños y eventos en Resistencia.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3 md:justify-start">
            <Button asChild size="lg">
              <Link to="/catalogo/categorias">
                Ver Categorías <ArrowRight />
              </Link>
            </Button>
            <Button size="lg" variant="outline" onClick={() => setHowToBuyOpen(true)}>
              ¿Cómo comprar?
            </Button>
          </div>
        </div>
        <img
          src={heroImg.url}
          alt="Festiva — golosinas, combos y cotillón"
          width={816}
          height={816}
          className="mx-auto aspect-square w-full max-w-sm rounded-2xl object-cover shadow-lift"
        />
      </section>

      {/* Avisos importantes / Promociones activas */}
      {activeBanners.length > 0 && (
        <section aria-label="Información importante" className="mx-auto mt-8 max-w-4xl space-y-4">
          {activeBanners.map((banner) => (
            <article
              key={banner.id}
              className="relative overflow-hidden rounded-2xl border-2 border-primary/20 bg-gradient-to-r from-primary/5 via-card to-card p-5 shadow-sm sm:p-6"
            >
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                {banner.image_url ? (
                  <div className="w-full shrink-0 sm:w-48 md:w-56">
                    <img
                      src={banner.image_url}
                      alt={banner.title}
                      className="aspect-video w-full rounded-xl object-cover shadow-sm sm:aspect-square"
                    />
                  </div>
                ) : null}
                <div className="min-w-0 flex-1">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                    <Sparkles className="size-3.5" />
                    Información importante
                  </span>
                  <h2 className="mt-2 font-display text-xl font-bold tracking-tight sm:text-2xl">
                    {banner.title}
                  </h2>
                  {banner.subtitle ? (
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground whitespace-pre-line sm:text-base">
                      {banner.subtitle}
                    </p>
                  ) : null}
                  {banner.link ? (
                    <div className="mt-4">
                      <Button asChild size="sm" variant="default">
                        <a
                          href={banner.link}
                          target={banner.link.startsWith("http") ? "_blank" : undefined}
                          rel="noreferrer"
                        >
                          Ver más detalles
                          <ArrowUpRight className="ml-1 size-4" />
                        </a>
                      </Button>
                    </div>
                  ) : null}
                </div>
              </div>
            </article>
          ))}
        </section>
      )}

      <section
        aria-label="Beneficios de comprar en Festiva"
        className="mx-auto mt-8 grid max-w-4xl gap-3 sm:grid-cols-3"
      >
        {[
          { icon: MessageCircle, title: "Pedido por WhatsApp", description: "Sin tarjetas." },
          {
            icon: ShieldCheck,
            title: "Confirmación de stock",
            description: "Revisamos disponibilidad antes de confirmar.",
          },
          {
            icon: Truck,
            title: "Retiro o envío",
            description: "Retiro en Salta 124 o envío a domicilio.",
          },
        ].map((benefit) => (
          <div key={benefit.title} className="flex items-start gap-3 rounded-xl border bg-card p-4">
            <benefit.icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <h2 className="font-medium">{benefit.title}</h2>
              <p className="text-sm text-muted-foreground">{benefit.description}</p>
            </div>
          </div>
        ))}
      </section>
      <HowToBuyDialog open={howToBuyOpen} onOpenChange={setHowToBuyOpen} />
    </CatalogLayout>
  );
}
