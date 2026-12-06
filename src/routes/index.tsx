import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ArrowUpRight, MessageCircle, ShieldCheck, Sparkles, Truck } from "lucide-react";
import { useEffect, useState } from "react";
import { CatalogLayout } from "@/components/catalog/CatalogLayout";
import { Button } from "@/components/ui/button";
import {
  type CarouselApi,
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import { bannersQuery } from "@/lib/data";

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
  const [api, setApi] = useState<CarouselApi>();
  const [current, setCurrent] = useState(0);
  const [count, setCount] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const { data: banners = [] } = useQuery(bannersQuery);
  const activeBanners = banners.filter((b) => b.active);

  // Sincronizar contador de slides e índice actual
  useEffect(() => {
    if (!api) return;

    setCount(api.scrollSnapList().length);
    setCurrent(api.selectedScrollSnap());

    const onSelect = () => {
      setCurrent(api.selectedScrollSnap());
    };

    api.on("select", onSelect);
    api.on("reInit", onSelect);

    return () => {
      api.off("select", onSelect);
    };
  }, [api]);

  // Deslizamiento automático cada 3 segundos (pausa con hover o toque)
  useEffect(() => {
    if (!api || activeBanners.length <= 1 || isPaused) return;

    const timer = setInterval(() => {
      api.scrollNext();
    }, 3000);

    return () => clearInterval(timer);
  }, [api, activeBanners.length, isPaused]);

  return (
    <CatalogLayout>
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Banners y avisos principales arriba de todo */}
        {activeBanners.length > 0 && (
          <section aria-label="Información importante" className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                <Sparkles className="size-3.5" />
                Información importante
              </span>
              {activeBanners.length > 1 && (
                <span className="text-xs text-muted-foreground">
                  {current + 1} de {activeBanners.length}
                </span>
              )}
            </div>

            <div
              className="relative"
              onMouseEnter={() => setIsPaused(true)}
              onMouseLeave={() => setIsPaused(false)}
              onTouchStart={() => setIsPaused(true)}
              onTouchEnd={() => setIsPaused(false)}
            >
              <Carousel
                setApi={setApi}
                opts={{
                  align: "start",
                  loop: activeBanners.length > 1,
                }}
                className="w-full"
              >
                <CarouselContent className="-ml-3">
                  {activeBanners.map((banner) => {
                    const ContentWrapper = banner.link ? "a" : "div";
                    const wrapperProps = banner.link
                      ? {
                          href: banner.link,
                          target: banner.link.startsWith("http") ? "_blank" : undefined,
                          rel: "noreferrer",
                          className: "group block transition-transform hover:scale-[1.005]",
                        }
                      : { className: "block" };

                    return (
                      <CarouselItem key={banner.id} className="basis-full pl-3">
                        <article className="overflow-hidden rounded-2xl border bg-card p-2 shadow-sm transition hover:shadow-md">
                          <ContentWrapper {...wrapperProps}>
                            {banner.image_url ? (
                              <div className="relative aspect-[3/2] w-full overflow-hidden rounded-xl bg-muted">
                                <img
                                  src={banner.image_url}
                                  alt={banner.title}
                                  loading="lazy"
                                  className="h-full w-full object-contain bg-background"
                                />
                              </div>
                            ) : null}

                            {(banner.title || banner.subtitle) && (
                              <div className="p-3">
                                {banner.title ? (
                                  <h3 className="font-display text-base font-bold tracking-tight text-foreground group-hover:text-primary sm:text-lg">
                                    {banner.title}
                                  </h3>
                                ) : null}
                                {banner.subtitle ? (
                                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground whitespace-pre-line sm:text-sm">
                                    {banner.subtitle}
                                  </p>
                                ) : null}
                                {banner.link ? (
                                  <div className="mt-2 inline-flex items-center text-xs font-medium text-primary sm:text-sm">
                                    Ver más <ArrowUpRight className="ml-0.5 size-3" />
                                  </div>
                                ) : null}
                              </div>
                            )}
                          </ContentWrapper>
                        </article>
                      </CarouselItem>
                    );
                  })}
                </CarouselContent>

                {activeBanners.length > 1 && (
                  <>
                    <CarouselPrevious className="left-2 bg-background/80 shadow-md backdrop-blur-xs sm:-left-4" />
                    <CarouselNext className="right-2 bg-background/80 shadow-md backdrop-blur-xs sm:-right-4" />
                  </>
                )}
              </Carousel>

              {/* Indicadores de posición de banners */}
              {activeBanners.length > 1 && count > 0 && (
                <div className="flex justify-center gap-1.5 pt-3">
                  {Array.from({ length: count }).map((_, index) => (
                    <button
                      key={index}
                      type="button"
                      onClick={() => api?.scrollTo(index)}
                      aria-label={`Ir al aviso ${index + 1}`}
                      className={`h-2 rounded-full transition-all ${
                        current === index
                          ? "w-6 bg-primary"
                          : "w-2 bg-muted-foreground/30 hover:bg-muted-foreground/60"
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* Acceso directo al catálogo de categorías */}
        <section className="flex flex-col items-center justify-between gap-4 rounded-2xl border bg-secondary/50 p-6 text-center sm:flex-row sm:text-left">
          <div>
            <h2 className="font-display text-xl font-bold">Catálogo de productos</h2>
            <p className="text-sm text-muted-foreground">
              Explorá golosinas, chocolates, combos y cotillón para tu fiesta.
            </p>
          </div>
          <Button asChild size="lg" className="shrink-0">
            <Link to="/catalogo/categorias">
              Ver Categorías <ArrowRight className="ml-1 size-4" />
            </Link>
          </Button>
        </section>

        {/* Beneficios de comprar en Festiva */}
        <section
          aria-label="Beneficios de comprar en Festiva"
          className="grid gap-3 sm:grid-cols-3"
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
                <h3 className="font-medium text-sm">{benefit.title}</h3>
                <p className="text-xs text-muted-foreground">{benefit.description}</p>
              </div>
            </div>
          ))}
        </section>
      </div>
    </CatalogLayout>
  );
}
