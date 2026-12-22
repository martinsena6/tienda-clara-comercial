import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, MapPin, MessageCircle, ShieldCheck, Sparkles, Truck } from "lucide-react";
import { useEffect, useState } from "react";
import { CatalogLayout, useSettings } from "@/components/catalog/CatalogLayout";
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
  const settings = useSettings();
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

  // Deslizamiento automático cada 2 segundos (pausa con hover o toque)
  useEffect(() => {
    if (!api || activeBanners.length <= 1 || isPaused) return;

    const timer = setInterval(() => {
      api.scrollNext();
    }, 2000);

    return () => clearInterval(timer);
  }, [api, activeBanners.length, isPaused]);

  return (
    <CatalogLayout>
      <div className="mx-auto max-w-4xl space-y-6">
        <section
          aria-label="Festiva e información importante"
          className="grid items-center gap-4 rounded-2xl border border-primary/15 bg-[#fff0e3] p-4 shadow-soft sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] sm:gap-6 sm:p-5"
        >
          <img
            src="/festiva-logo.jpg"
            alt="Festiva — Todo para festejar"
            width={637}
            height={348}
            className="mx-auto block h-auto w-full max-w-72 rounded-xl object-contain sm:max-w-none"
          />

          {activeBanners.length > 0 && (
            <div
              className="min-w-0 flex-1"
              onMouseEnter={() => setIsPaused(true)}
              onMouseLeave={() => setIsPaused(false)}
              onTouchStart={() => setIsPaused(true)}
              onTouchEnd={() => setIsPaused(false)}
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary sm:text-sm">
                  <Sparkles className="size-3.5" />
                  Información importante
                </span>
                {activeBanners.length > 1 && (
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {current + 1} de {activeBanners.length}
                  </span>
                )}
              </div>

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
                          className:
                            "group block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        }
                      : { className: "block" };

                    return (
                      <CarouselItem key={banner.id} className="basis-full pl-3">
                        <ContentWrapper {...wrapperProps}>
                          {banner.image_url ? (
                            <div className="mb-2 aspect-[16/7] w-full max-w-md overflow-hidden rounded-lg border border-primary/15 bg-[#fff0e3]">
                              <img
                                src={banner.image_url}
                                alt={banner.title || "Información importante de Festiva"}
                                loading="lazy"
                                className="size-full object-contain"
                              />
                            </div>
                          ) : null}
                          {banner.title ? (
                            <h2 className="font-display text-sm font-semibold text-primary sm:text-base">
                              {banner.title}
                            </h2>
                          ) : null}
                          {banner.subtitle ? (
                            <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-primary/80 sm:text-sm">
                              {banner.subtitle}
                            </p>
                          ) : null}
                          {banner.link ? (
                            <span className="mt-1 inline-flex items-center text-xs font-medium text-primary sm:text-sm">
                              Ver más <ArrowUpRight className="ml-0.5 size-3" />
                            </span>
                          ) : null}
                        </ContentWrapper>
                      </CarouselItem>
                    );
                  })}
                </CarouselContent>

                {activeBanners.length > 1 && count > 0 && (
                  <div className="flex items-center justify-center gap-2 pt-2">
                    <CarouselPrevious
                      aria-label="Aviso anterior"
                      className="static size-7 shrink-0 translate-y-0 bg-card"
                    />
                    <div className="flex items-center">
                      {Array.from({ length: count }).map((_, index) => (
                        <Button
                          key={index}
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => api?.scrollTo(index)}
                          aria-label={`Ir al aviso ${index + 1}`}
                          aria-pressed={current === index}
                          className="size-7 rounded-full"
                        >
                          <span
                            aria-hidden="true"
                            className={`h-1.5 rounded-full transition-all motion-reduce:transition-none ${
                              current === index ? "w-5 bg-primary" : "w-1.5 bg-muted-foreground/40"
                            }`}
                          />
                        </Button>
                      ))}
                    </div>
                    <CarouselNext
                      aria-label="Aviso siguiente"
                      className="static size-7 shrink-0 translate-y-0 bg-card"
                    />
                  </div>
                )}
              </Carousel>
            </div>
          )}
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
              description: `Retiro en ${settings.address} o envío a domicilio.`,
            },
          ].map((benefit) => (
            <div
              key={benefit.title}
              className="flex items-start gap-3 rounded-xl border bg-card p-3.5 shadow-xs"
            >
              <benefit.icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <h3 className="text-sm font-medium leading-snug">{benefit.title}</h3>
                <p className="text-xs text-muted-foreground">{benefit.description}</p>
              </div>
            </div>
          ))}
        </section>
        <div className="flex justify-center">
          <Button asChild variant="outline">
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(settings.address)}`}
              target="_blank"
              rel="noreferrer"
            >
              <MapPin aria-hidden="true" />
              Cómo llegar al local
            </a>
          </Button>
        </div>
      </div>
    </CatalogLayout>
  );
}
